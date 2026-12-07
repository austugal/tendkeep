# Deploy the private team workspace

Use this on an **approved Linux host** with Docker Compose, dedicated persistent
storage, and DNS control of a dedicated HTTPS hostname. This is not a GitHub
Pages deployment. Use one app instance and keep the SQLite volume on local disk.
Do not start this service with real customer data.

1. Review the [privacy, account and retention checklist](../team/README.md).
   Confirm the host, firewall, record retention and backup settings. The records
   volume contains both records and approved photos. Do not configure unmanaged
   snapshots or backups. The certificate volumes are separate from records.
2. Point a DNS name you control at the host. Permit TCP 80/443 at the Caddy
   gateway for certificate issuance and HTTPS. Do not expose port 8080.
3. From the repository root, set an approved hostname and start the services:

```sh
export TENDKEEP_DOMAIN=desk.example.org
docker compose -f deployment/compose.yaml config --quiet
docker compose -f deployment/compose.yaml up --build -d
docker compose -f deployment/compose.yaml ps
```

Replace the example hostname. Caddy obtains a certificate for that hostname;
do not give staff a URL until certificate validation passes. If your operator
uses an existing approved TLS proxy or private CA, apply the
[separate WSGI deployment instructions](../team/README.md#approved-deployment)
rather than publishing a second gateway.

4. Provision individual accounts using a hidden interactive password prompt:

```sh
docker compose -f deployment/compose.yaml exec app \
  python team/server.py --db /var/lib/tendkeep/workspace.sqlite add-user reception-am --team reception
docker compose -f deployment/compose.yaml exec app \
  python team/server.py --db /var/lib/tendkeep/workspace.sqlite add-user reception-pm --team reception
```

5. On the approved HTTPS hostname, test with fictional data in two separately
   signed-in browsers. Verify protected links, wrong-team denial, log-out, one
   photo attachment, and the camera flow on a physical phone. Confirm that the
   hourly retention service is running, logs successful checks, and alerts the
   operator if it stops or repeatedly fails.

The team service runs as a non-root account. Gunicorn is private to the Compose
network. If using a PaaS with built-in TLS, use the same image, single instance,
approved persistent disk and independent hourly prune job. A temporary volume
or ephemeral preview does not qualify as a private production workspace.
Never run `docker compose down -v` as part of a routine restart or update: it
removes the records volume. Snapshots copied outside the service must expire
according to the retention policy; the built-in purge cannot delete those.
