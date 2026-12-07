#!/usr/bin/env bash
# Runs only synthetic data on an ephemeral CI runner. Accepts no credentials.
set -euo pipefail
tmp="$(mktemp -d)"
prefix="tendkeep-ci-$$"
image="$prefix:local"
gateway="caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0"
cleanup(){
  docker rm -f "$prefix-app" "$prefix-proxy" >/dev/null 2>&1 || true
  docker network rm "$prefix" >/dev/null 2>&1 || true
  docker volume rm "$prefix" >/dev/null 2>&1 || true
  rm -rf "$tmp"
}
trap cleanup EXIT
TENDKEEP_DOMAIN=tendkeep.invalid docker compose -f deployment/compose.yaml config --quiet
docker build --file deployment/Dockerfile --tag "$image" .
docker network create "$prefix" >/dev/null
docker volume create "$prefix" >/dev/null
cat > "$tmp/Caddyfile" <<'CADDY'
localhost {
    tls internal
    reverse_proxy app:8080
}
CADDY
docker run --detach --name "$prefix-app" --network "$prefix" --network-alias app \
  --read-only --tmpfs /tmp:mode=1777,size=32m --cap-drop ALL \
  --security-opt no-new-privileges \
  -e TENDKEEP_DB=/var/lib/tendkeep/workspace.sqlite -e TENDKEEP_ORIGIN=https://localhost:9443 \
  -v "$prefix:/var/lib/tendkeep" "$image" >/dev/null
docker run --detach --name "$prefix-proxy" --network "$prefix" -p 127.0.0.1:9443:443 \
  -v "$tmp/Caddyfile:/etc/caddy/Caddyfile:ro" "$gateway" >/dev/null
for i in $(seq 1 30); do
  if docker cp "$prefix-proxy:/data/caddy/pki/authorities/local/root.crt" "$tmp/root.crt" 2>/dev/null &&
     curl --silent --fail --cacert "$tmp/root.crt" --max-time 2 https://localhost:9443/ -o "$tmp/root"; then break; fi
  sleep 1
done
grep -q 'tendkeep-shared' "$tmp/root"
if [[ "$(curl --silent --cacert "$tmp/root.crt" --output /dev/null --write-out '%{http_code}' https://localhost:9443/team/api/records)" != 401 ]]; then exit 1; fi
docker exec "$prefix-app" python -c \
  'import os; from server import add_user; add_user(os.environ["TENDKEEP_DB"],"staff-ci","test-team","Only fictional test credentials")'
export TK_TEST_CA="$tmp/root.crt"
export TK_CONTAINER_NAME="$prefix-app"
python - <<'PY'
import json
import os
import ssl
import subprocess
import time
from urllib.request import Request, urlopen

origin="https://localhost:9443"
context=ssl.create_default_context(cafile=os.environ["TK_TEST_CA"])
def api(path, body=None, cookie="", csrf=""):
    headers={"Origin":origin}
    if cookie:headers["Cookie"]=cookie
    if csrf:headers["X-CSRF-Token"]=csrf
    if body is not None:headers["Content-Type"]="application/json"
    req=Request(origin+"/team/api/"+path,data=None if body is None else json.dumps(body).encode(),headers=headers)
    with urlopen(req,context=context,timeout=4) as r:
        return json.load(r),r.headers
session,headers=api("login",{"username":"staff-ci","password":"Only fictional test credentials"})
cookie=headers["Set-Cookie"]
assert all(x in cookie for x in ("Secure","HttpOnly","SameSite=Strict")),cookie
token=cookie.split(";",1)[0]
record,_=api("records",{"workflow":"Lost property","title":"Fictional package test","location":"Test shelf","next_action":"Check volume"},token,session["csrf"])
record_id=record["record"]["id"]
subprocess.run(["docker","restart",os.environ["TK_CONTAINER_NAME"]],capture_output=True,check=True)
for attempt in range(20):
    try:
        stored,_=api("records/"+record_id,cookie=token)
        assert stored["record"]["title"]=="Fictional package test"
        break
    except OSError:
        if attempt==19:raise
        time.sleep(1)
print("PASS: verified HTTPS trust, secure sign-in, and shared record persistence across container restart.")
PY
