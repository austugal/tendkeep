"""Private TendKeep team queue. Python 3.11+; no runtime dependencies."""
import argparse
import contextlib
import datetime as dt
import getpass
import hashlib
import hmac
import io
import json
import os
from pathlib import Path
import re
import secrets
import sqlite3
import time
from urllib.parse import parse_qs, urlsplit
import uuid
import warnings
from wsgiref.simple_server import make_server

from PIL import Image, ImageOps, UnidentifiedImageError

HERE = Path(__file__).resolve().parent
KDF_ROUNDS = 600_000
SESSION_TTL = 12 * 60 * 60
MAX_BODY = 8192
MAX_PHOTO_BYTES = 1024 * 1024
MAX_PHOTO_PIXELS = 16_000_000
MAX_PHOTO_EDGE = 4096
MAX_STORED_EDGE = 1200
Image.MAX_IMAGE_PIXELS = MAX_PHOTO_PIXELS
PHOTO_TYPES = {"image/jpeg": "JPEG", "image/png": "PNG"}
LOGIN_WINDOW = 600
RETENTION_DAYS = 89
COOKIE = "__Host-tendkeep_session"
SLUG = re.compile(r"[a-z0-9][a-z0-9._-]{1,39}\Z")
RECORD_ID = re.compile(r"[a-f0-9]{32}\Z")
FLOW = {
    "Lost property": ("Found", "Claim pending", "Returned", "Disposed"),
    "Maintenance": ("Open", "Assigned", "Resolved"),
    "Loan": ("Out", "Exception", "Returned"),
}
CLOSED = {"Returned", "Disposed", "Resolved"}
EDGES = {
    "Found": {"Claim pending", "Returned", "Disposed"},
    "Claim pending": {"Found", "Returned", "Disposed"},
    "Open": {"Assigned", "Resolved"},
    "Assigned": {"Open", "Resolved"},
    "Out": {"Exception", "Returned"},
    "Exception": {"Out", "Returned"},
}
CATEGORIES = {"", "phone", "clothing", "wallet", "id", "charger", "eyewear", "keys", "bags", "electronics", "other"}
ID_TITLE = "Restricted identity document"
ID_ACTION = "Follow the restricted-item procedure."
EDITABLE = {"title", "location", "next_action", "due", "assignee", "state", "category"}
DUMMY_SALT = secrets.token_bytes(16)


class APIError(Exception):
    def __init__(self, status, message, **extra):
        self.status, self.body = status, {"error": message, **extra}


def hash_password(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, KDF_ROUNDS)


def new_password(password):
    if not isinstance(password, str) or not 14 <= len(password) <= 128:
        raise ValueError("Use a unique passphrase of 14–128 characters.")
    salt = secrets.token_bytes(16)
    return salt, hash_password(password, salt)


def linesafe(val, field, limit, required=False):
    if not isinstance(val, str):
        raise APIError(422, f"{field} must be text.")
    val = val.strip()
    if len(val) > limit or (required and not val) or any(ord(x) < 32 for x in val):
        raise APIError(422, f"{field} must be one line and {'1' if required else '0'}–{limit} characters.")
    return val


def json_body(env):
    if env.get("CONTENT_TYPE", "").split(";", 1)[0].strip().lower() != "application/json":
        raise APIError(415, "Use application/json.")
    try:
        n = int(env.get("CONTENT_LENGTH", ""))
        if not 0 < n <= MAX_BODY:
            raise APIError(413, "Request too large or empty.")
        data = json.loads(env["wsgi.input"].read(n).decode("utf-8"))
    except (ValueError, UnicodeError, RecursionError):
        raise APIError(400, "Invalid JSON request.") from None
    if not isinstance(data, dict):
        raise APIError(400, "Expected a JSON object.")
    return data


def keys(data, allowed):
    if set(data) - allowed:
        raise APIError(422, "Unsupported input fields.")


def clock_iso(offset_days=0):
    return (dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=offset_days)).isoformat(timespec="seconds")


def now_iso():
    return clock_iso()


def cutoff_iso():
    return clock_iso(-RETENTION_DAYS)


def digest(token):
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def cookie_set(value="", ttl=SESSION_TTL):
    return f"{COOKIE}={value}; Path=/; Max-Age={ttl}; Secure; HttpOnly; SameSite=Strict"


@contextlib.contextmanager
def db_connect(path):
    con = sqlite3.connect(path, timeout=5)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys=ON")
    con.execute("PRAGMA secure_delete=ON")
    try:
        yield con
    finally:
        con.close()


def init_db(path):
    with db_connect(path) as con:
        con.execute("PRAGMA journal_mode=WAL")
        con.executescript("""
        CREATE TABLE IF NOT EXISTS users (
          username TEXT PRIMARY KEY, team TEXT NOT NULL, salt BLOB NOT NULL,
          password BLOB NOT NULL, enabled INTEGER NOT NULL CHECK(enabled IN (0,1))
        );
        CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY, username TEXT NOT NULL REFERENCES users(username),
          csrf TEXT NOT NULL, expires INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS sessions_user ON sessions(username);
        CREATE TABLE IF NOT EXISTS login_attempts (
          subject TEXT NOT NULL, bucket INTEGER NOT NULL, count INTEGER NOT NULL,
          PRIMARY KEY(subject,bucket)
        );
        CREATE TABLE IF NOT EXISTS records (
          id TEXT PRIMARY KEY, team TEXT NOT NULL, workflow TEXT NOT NULL, title TEXT NOT NULL,
          location TEXT NOT NULL, next_action TEXT NOT NULL, due TEXT NOT NULL,
          owner TEXT NOT NULL REFERENCES users(username), assignee TEXT REFERENCES users(username),
          state TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>0), updated_at TEXT NOT NULL,
          updated_by TEXT NOT NULL REFERENCES users(username), created_at TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS records_team_updated ON records(team, updated_at DESC);
        CREATE TABLE IF NOT EXISTS photos (
          record_id TEXT PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE,
          jpeg BLOB NOT NULL CHECK(length(jpeg) <= 1048576), created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS audit (
          id INTEGER PRIMARY KEY, team TEXT NOT NULL, record_id TEXT NOT NULL REFERENCES records(id),
          actor TEXT NOT NULL REFERENCES users(username), revision INTEGER NOT NULL,
          event TEXT NOT NULL, at TEXT NOT NULL
        );
        """)
        with con:
            con.execute("BEGIN IMMEDIATE")
            fields = {row["name"] for row in con.execute("PRAGMA table_info(records)")}
            if "created_at" not in fields:
                con.execute("ALTER TABLE records ADD COLUMN created_at TEXT NOT NULL DEFAULT '1970-01-01T00:00:00+00:00'")
                con.execute("""UPDATE records SET created_at=COALESCE(
                    (SELECT MIN(a.at) FROM audit a WHERE a.record_id=records.id AND a.event='create'),
                    '1970-01-01T00:00:00+00:00')""")
            if "category" not in fields:
                con.execute("ALTER TABLE records ADD COLUMN category TEXT NOT NULL DEFAULT ''")
            con.execute("CREATE INDEX IF NOT EXISTS records_expiry ON records(created_at)")


def prune(path):
    with db_connect(path) as con:
        boundary = cutoff_iso()
        with con:
            con.execute("BEGIN IMMEDIATE")
            con.execute("DELETE FROM audit WHERE record_id IN (SELECT id FROM records WHERE created_at<=?)", (boundary,))
            removed = con.execute("DELETE FROM records WHERE created_at<=?", (boundary,)).rowcount
            con.execute("DELETE FROM sessions WHERE expires<=?", (int(time.time()),))
            con.execute("DELETE FROM login_attempts WHERE bucket < ?", (int(time.time()) // LOGIN_WINDOW - 1,))
        # Service reads are short-lived. Surface a busy WAL so the job can retry and alert.
        busy, _, _ = con.execute("PRAGMA wal_checkpoint(TRUNCATE)").fetchone()
        if busy:
            raise RuntimeError("Expiry committed, but WAL checkpoint is busy; rerun prune.")
        return removed


def add_user(path, username, team, password):
    if not SLUG.fullmatch(username) or not SLUG.fullmatch(team):
        raise ValueError("Username and team must be 2–40 lowercase letters, digits or ._-")
    salt, hashed = new_password(password)
    with db_connect(path) as con, con:
        con.execute("INSERT INTO users VALUES (?,?,?,?,1)", (username, team, salt, hashed))


def admin_account(path, username, action, password=None):
    with db_connect(path) as con, con:
        if action == "password":
            salt, hashed = new_password(password)
            result = con.execute("UPDATE users SET salt=?,password=? WHERE username=?", (salt, hashed, username))
        else:
            result = con.execute("UPDATE users SET enabled=? WHERE username=?", (int(action == "enable"), username))
        if not result.rowcount:
            raise ValueError("No matching account.")
        con.execute("DELETE FROM sessions WHERE username=?", (username,))


def session_token(env):
    for chunk in env.get("HTTP_COOKIE", "").split(";"):
        name, _, value = chunk.strip().partition("=")
        if name == COOKIE and re.fullmatch(r"[A-Za-z0-9_-]{43}", value):
            return value
    return None


def session(con, env):
    token = session_token(env)
    if token:
        row = con.execute("""
            SELECT u.username,u.team,s.csrf FROM sessions s JOIN users u ON u.username=s.username
            WHERE s.token=? AND s.expires>? AND u.enabled=1
            """, (digest(token), time.time())).fetchone()
        if row:
            return dict(row)
    raise APIError(401, "Please sign in.")


def public_user(user):
    return {"username": user["username"], "team": user["team"]}


def login(con, env):
    data = json_body(env)
    keys(data, {"username", "password"})
    username = data.get("username", "")
    pw = data.get("password")
    if not isinstance(username, str) or not SLUG.fullmatch(username) or not isinstance(pw, str) or len(pw) > 128:
        raise APIError(401, "Invalid username or password.")
    bucket = int(time.time()) // LOGIN_WINDOW
    # Reserve attempts atomically in a short SQLite transaction before KDF work.
    with con:
        con.execute("BEGIN IMMEDIATE")
        con.execute("DELETE FROM login_attempts WHERE bucket < ?", (bucket - 1,))
        for key, limit in (("user:" + username, 10), ("peer:" + env.get("REMOTE_ADDR", "local"), 70)):
            count = con.execute("SELECT COALESCE(SUM(count),0) FROM login_attempts WHERE subject=?", (key,)).fetchone()[0]
            if count >= limit:
                raise APIError(429, "Too many sign-in attempts. Try again later.")
            con.execute("""INSERT INTO login_attempts VALUES (?,?,1)
                        ON CONFLICT(subject,bucket) DO UPDATE SET count=count+1""", (key, bucket))
    row = con.execute("SELECT * FROM users WHERE username=?", (username,)).fetchone()
    candidate = hash_password(pw, row["salt"] if row else DUMMY_SALT)
    if not hmac.compare_digest(candidate, row["password"] if row else b"\0" * 32) or not row or not row["enabled"]:
        raise APIError(401, "Invalid username or password.")
    token, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    previous = session_token(env)
    with con:
        con.execute("BEGIN IMMEDIATE")
        current = con.execute("SELECT password,enabled FROM users WHERE username=?", (username,)).fetchone()
        if not current or not current["enabled"] or not hmac.compare_digest(candidate, current["password"]):
            raise APIError(401, "Invalid username or password.")
        con.execute("DELETE FROM sessions WHERE expires<=?", (int(time.time()),))
        if previous:
            con.execute("DELETE FROM sessions WHERE token=?", (digest(previous),))
        con.execute("INSERT INTO sessions VALUES (?,?,?,?)", (digest(token), username, csrf, int(time.time()) + SESSION_TTL))
    return {"user": public_user(row), "csrf": csrf}, cookie_set(token)


def date_field(value):
    value = linesafe(value, "due", 10)
    if value:
        try:
            if dt.date.fromisoformat(value).isoformat() != value:
                raise ValueError()
        except ValueError:
            raise APIError(422, "Use YYYY-MM-DD for due date.") from None
    return value


def category_field(value):
    if not isinstance(value, str) or value not in CATEGORIES:
        raise APIError(422, "Choose a supported category.")
    return value


def assignee(con, team, val):
    val = linesafe(val, "assignee", 40)
    if val and not con.execute("SELECT 1 FROM users WHERE team=? AND username=? AND enabled=1", (team, val)).fetchone():
        raise APIError(422, "Choose an active member of this team.")
    return val or None


def visible(row):
    rec = dict(row)
    rec.pop("team", None)
    rec["assignee"] = rec["assignee"] or ""
    rec["expires_at"] = (dt.datetime.fromisoformat(rec["created_at"]) +
                         dt.timedelta(days=RETENTION_DAYS)).isoformat(timespec="seconds")
    return rec


def audit(con, user, record, event):
    con.execute("INSERT INTO audit (team,record_id,actor,revision,event,at) VALUES (?,?,?,?,?,?)",
                (user["team"], record["id"], user["username"], record["revision"], event, record["updated_at"]))


def create_record(con, user, data, env):
    keys(data, EDITABLE - {"state"} | {"workflow"})
    workflow = data.get("workflow")
    if not isinstance(workflow, str) or workflow not in FLOW:
        raise APIError(422, "Choose a supported workflow.")
    record_id = uuid.uuid4().hex
    category = category_field(data.get("category", ""))
    if category == "id":
        raise APIError(422, "Identity documents are not accepted in TendKeep. Follow local procedures outside the app.")
    title = linesafe(data.get("title"), "title", 120, True)
    action = linesafe(data.get("next_action", ""), "next_action", 180)
    with con:
        con.execute("BEGIN IMMEDIATE")
        if session(con, env) != user:
            raise APIError(401, "Please sign in.")
        timestamp = now_iso()
        con.execute("""INSERT INTO records (id, team, workflow, title, location, next_action, due, owner,
                    assignee, state, revision, updated_at, updated_by, created_at, category) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", (
            record_id, user["team"], workflow, title,
            linesafe(data.get("location"), "location", 80, True),
            action, date_field(data.get("due", "")),
            user["username"], assignee(con, user["team"], data.get("assignee", "")), FLOW[workflow][0], 1,
            timestamp, user["username"], timestamp, category))
        record = con.execute("SELECT * FROM records WHERE id=?", (record_id,)).fetchone()
        audit(con, user, record, "create")
    return visible(record)


def update_record(con, user, record_id, data, env):
    keys(data, EDITABLE | {"revision", "confirmed"})
    expected = data.get("revision")
    if type(expected) != int or expected < 1:
        raise APIError(422, "Supply the record revision.")
    with con:
        con.execute("BEGIN IMMEDIATE")
        current_user = session(con, env)
        if current_user != user:
            raise APIError(401, "Please sign in.")
        row = con.execute("SELECT * FROM records WHERE team=? AND id=? AND created_at>?", (user["team"], record_id, cutoff_iso())).fetchone()
        if not row:
            raise APIError(404, "Record not found.")
        if row["revision"] != expected:
            raise APIError(409, "Someone changed this record. Review the current version before trying again.", record=visible(row))
        if row["state"] in CLOSED:
            raise APIError(422, "This record is closed.")
        vals = dict(row)
        category = category_field(data.get("category", row["category"]))
        if row["category"] != "id" and category == "id":
            raise APIError(422, "Identity documents are not accepted in TendKeep. Follow local procedures outside the app.")
        if row["category"] == "id" and category != "id":
            raise APIError(422, "Restricted identity records stay in the restricted category.")
        vals["category"] = category
        if "location" in data:
            vals["location"] = linesafe(data["location"], "location", 80, True)
        if category == "id":
            vals["title"], vals["next_action"] = ID_TITLE, ID_ACTION
        else:
            for field, limit in (("title", 120), ("next_action", 180)):
                if field in data:
                    vals[field] = linesafe(data[field], field, limit, field != "next_action")
        if category == "id":
            vals["due"] = ""
        elif "due" in data:
            vals["due"] = date_field(data["due"])
        if "assignee" in data:
            vals["assignee"] = assignee(con, user["team"], data["assignee"])
        state = data.get("state", row["state"])
        if not isinstance(state, str) or (state != row["state"] and state not in EDGES.get(row["state"], set())):
            raise APIError(422, "That status change is not allowed.")
        if state in CLOSED and data.get("confirmed") is not True:
            raise APIError(422, "Staff confirmation is required to close this record.")
        if state == "Assigned" and not vals["assignee"]:
            raise APIError(422, "Select a team member for assigned maintenance.")
        vals["state"] = state
        if all(vals[k] == row[k] for k in EDITABLE):
            return visible(row)
        vals.update(updated_at=now_iso(), updated_by=user["username"], previous=expected)
        updated = con.execute("""UPDATE records SET title=:title,location=:location,next_action=:next_action,
             due=:due,assignee=:assignee,state=:state,category=:category,revision=revision+1,updated_at=:updated_at,
             updated_by=:updated_by WHERE team=:team AND id=:id AND revision=:previous""", vals)
        if updated.rowcount != 1:
            raise APIError(409, "Someone changed this record. Refresh before trying again.")
        record = con.execute("SELECT * FROM records WHERE id=?", (record_id,)).fetchone()
        audit(con, user, record, "close" if state in CLOSED else "update")
    return visible(record)


def photo_row(con, user, record_id):
    return con.execute("SELECT * FROM records WHERE team=? AND id=? AND created_at>?",
                       (user["team"], record_id, cutoff_iso())).fetchone()


def read_photo(con, user, record_id):
    photo = con.execute("""
        SELECT p.jpeg FROM photos p JOIN records r ON r.id=p.record_id
        WHERE r.team=? AND r.id=? AND r.created_at>? AND r.category<>'id'
        """, (user["team"], record_id, cutoff_iso())).fetchone()
    if not photo:
        raise APIError(404, "Photo unavailable for this account or record.")
    return bytes(photo["jpeg"])


def photo_preconditions(con, user, record_id, revision, remove):
    record = photo_row(con, user, record_id)
    if not record:
        raise APIError(404, "Record unavailable for this account.")
    if record["category"] == "id":
        raise APIError(422, "Restricted identity records cannot have photos.")
    if not remove and record["state"] in CLOSED:
        raise APIError(422, "Photos can only be attached to a saved open record.")
    if record["revision"] != revision:
        raise APIError(409, "Someone changed this record. Review the current version before trying again.", record=visible(record))
    return record


def photo_payload(env):
    mime = env.get("CONTENT_TYPE", "").strip().lower()
    if mime not in PHOTO_TYPES:
        raise APIError(415, "Choose a JPEG or PNG photo.")
    try:
        n = int(env.get("CONTENT_LENGTH", ""))
    except ValueError:
        raise APIError(413, "A nonempty photo under 1 MiB is required.") from None
    if not 0 < n <= MAX_PHOTO_BYTES:
        raise APIError(413, "A nonempty photo under 1 MiB is required.")
    raw = env["wsgi.input"].read(n)
    if len(raw) != n:
        raise APIError(400, "Incomplete photo upload.")
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(raw), formats=[PHOTO_TYPES[mime]]) as source:
                w,h = source.size
                if (w<1 or h<1 or w*h>MAX_PHOTO_PIXELS or max(w,h)>MAX_PHOTO_EDGE or
                    getattr(source, "is_animated", False)):
                    raise APIError(422, "Use a single image of up to 4096 pixels per side and 16 megapixels.")
                oriented = ImageOps.exif_transpose(source)
                oriented.thumbnail((MAX_STORED_EDGE, MAX_STORED_EDGE), Image.Resampling.LANCZOS)
                rgba = oriented.convert("RGBA")
                clean = Image.new("RGB", rgba.size, "#ffffff")
                clean.paste(rgba, mask=rgba.getchannel("A"))
                output = io.BytesIO()
                clean.save(output, "JPEG", quality=86, exif=b"", icc_profile=None)
    except (OSError, ValueError, SyntaxError, UnidentifiedImageError, Image.DecompressionBombError,
            Image.DecompressionBombWarning):
        raise APIError(422, "Could not safely read this JPEG or PNG.") from None
    result = output.getvalue()
    if len(result) > MAX_PHOTO_BYTES:
        raise APIError(413, "The processed photo is too large.")
    return result


def change_photo(con, user, record_id, env, remove=False):
    revision_header = env.get("HTTP_IF_MATCH", "")
    if not re.fullmatch(r'"[1-9][0-9]{0,15}"', revision_header):
        raise APIError(422, "Supply the record revision in If-Match.")
    revision = int(revision_header[1:-1])
    photo_preconditions(con, user, record_id, revision, remove)
    if not remove and env.get("HTTP_X_TENDKEEP_PHOTO_CONFIRMED") != "true":
        raise APIError(422, "Explicit staff confirmation is required to store a photo.")
    sanitized = None if remove else photo_payload(env)
    with con:
        con.execute("BEGIN IMMEDIATE")
        if session(con, env) != user:
            raise APIError(401, "Please sign in.")
        record = photo_preconditions(con, user, record_id, revision, remove)
        if remove:
            result = con.execute("DELETE FROM photos WHERE record_id=?", (record_id,))
            if not result.rowcount:
                return visible(record)
        else:
            con.execute("""INSERT INTO photos (record_id,jpeg,created_at) VALUES (?,?,?)
                        ON CONFLICT(record_id) DO UPDATE SET jpeg=excluded.jpeg,created_at=excluded.created_at""",
                        (record_id, sanitized, now_iso()))
        result = con.execute("""UPDATE records SET revision=revision+1,updated_at=?,updated_by=?
                            WHERE team=? AND id=? AND revision=?""",
                             (now_iso(),user["username"],user["team"],record_id,revision))
        if result.rowcount != 1:
            raise APIError(409, "Someone changed this record. Refresh before trying again.")
        record = con.execute("SELECT * FROM records WHERE team=? AND id=?",(user["team"],record_id)).fetchone()
        audit(con, user, record, "delete_photo" if remove else "save_photo")
        return visible(record)


STATIC = {"/team/": ("index.html", "text/html; charset=utf-8"),
          "/team/board.js": ("board.js", "text/javascript; charset=utf-8"),
          "/team/board.css": ("board.css", "text/css; charset=utf-8")}
ROOT_STATIC = {"/": ("index.html", "text/html; charset=utf-8"),
               "/index.html": ("index.html", "text/html; charset=utf-8"),
               "/privacy.html": ("privacy.html", "text/html; charset=utf-8"),
               "/style.css": ("style.css", "text/css; charset=utf-8"),
               "/locale.js": ("locale.js", "text/javascript; charset=utf-8"),
               "/sectors.js": ("sectors.js", "text/javascript; charset=utf-8"),
               "/app.js": ("app.js", "text/javascript; charset=utf-8"),
               "/reports.js": ("reports.js", "text/javascript; charset=utf-8"),
               "/camera.js": ("camera.js", "text/javascript; charset=utf-8"),
               "/catalog.js": ("catalog.js", "text/javascript; charset=utf-8"),
               "/vendor/ocr/tesseract.min.js": ("vendor/ocr/tesseract.min.js", "text/javascript; charset=utf-8"),
               "/vendor/ocr/worker.min.js": ("vendor/ocr/worker.min.js", "text/javascript; charset=utf-8"),
               "/vendor/ocr/tesseract-core-lstm.wasm.js": ("vendor/ocr/tesseract-core-lstm.wasm.js", "text/javascript; charset=utf-8"),
               "/vendor/ocr/eng.traineddata.gz": ("vendor/ocr/eng.traineddata.gz", "application/gzip"),
               "/vendor/ocr/NOTICE.txt": ("vendor/ocr/NOTICE.txt", "text/plain; charset=utf-8"),
               "/vendor/ocr/tesseract-LICENSE.md": ("vendor/ocr/tesseract-LICENSE.md", "text/plain; charset=utf-8"),
               "/vendor/ocr/tesseract-core-LICENSE.txt": ("vendor/ocr/tesseract-core-LICENSE.txt", "text/plain; charset=utf-8"),
               "/vendor/ocr/tesseract.min.js.LICENSE.txt": ("vendor/ocr/tesseract.min.js.LICENSE.txt", "text/plain; charset=utf-8"),
               "/vendor/ocr/worker.min.js.LICENSE.txt": ("vendor/ocr/worker.min.js.LICENSE.txt", "text/plain; charset=utf-8"),
               "/sw.js": ("sw.js", "text/javascript; charset=utf-8"),
               "/manifest.webmanifest": ("manifest.webmanifest", "application/manifest+json"),
               "/icon-192.png": ("icon-192.png", "image/png"),
               "/icon-512.png": ("icon-512.png", "image/png"),
               "/tendkeep-overview.svg": ("tendkeep-overview.svg", "image/svg+xml"),
               "/tendkeep-overview-pt.svg": ("tendkeep-overview-pt.svg", "image/svg+xml"),
               "/tendkeep-overview-es.svg": ("tendkeep-overview-es.svg", "image/svg+xml")}
ROOT_CSP = ("default-src 'none'; script-src 'self' 'unsafe-eval' https://cdn.jsdelivr.net; "
            "style-src 'self'; connect-src 'self' https://storage.googleapis.com; img-src 'self' blob: data:; "
            "worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'")
LIMIT = 500
CSP = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' blob:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
STATUS = {200: "OK", 201: "Created", 308: "Permanent Redirect", 400: "Bad Request", 401: "Unauthorized",
          403: "Forbidden", 404: "Not Found", 409: "Conflict", 413: "Payload Too Large",
          415: "Unsupported Media Type", 422: "Unprocessable Content", 429: "Too Many Requests", 503: "Service Unavailable"}


def create_app(path, origin):
    parts = urlsplit(origin)
    if (parts.scheme not in {"https", "http"} or not parts.hostname or parts.path or parts.query or parts.fragment
            or parts.username or parts.password or
            (parts.scheme == "http" and parts.hostname not in {"localhost", "127.0.0.1"})):
        raise ValueError("Provide the exact HTTPS origin, or an HTTP loopback origin for development.")
    init_db(path)

    def serve(env, start_response):
        method, route = env.get("REQUEST_METHOD", ""), env.get("PATH_INFO", "")
        code, cookies, redirect, mime = 200, [], [], "application/json; charset=utf-8"
        try:
            if route == "/team" and method == "GET":
                # Preserve only the validated record ID, not arbitrary redirect or query data.
                query = env.get("QUERY_STRING", "")
                linked = parse_qs(query, max_num_fields=4).get("record", [""])[0] if len(query) <= 128 and query.count("&") < 4 else ""
                target = "/team/?record=" + linked if RECORD_ID.fullmatch(linked) else "/team/"
                code, payload, redirect = 308, b"", [("Location", target)]
            elif route in STATIC and method == "GET":
                filename, mime = STATIC[route]
                payload = (HERE / filename).read_bytes()
            elif route in ROOT_STATIC and method == "GET":
                filename, mime = ROOT_STATIC[route]
                static_file = HERE.parent / filename
                if not static_file.is_file():
                    raise APIError(404, "Not found.")
                payload = static_file.read_bytes()
                if filename == "index.html":
                    payload = payload.replace(b"</head>", b'<meta name="tendkeep-shared" content="enabled"></head>', 1)
            elif route.startswith("/team/api/"):
                if method not in {"GET", "POST", "PATCH", "PUT", "DELETE"}:
                    raise APIError(404, "Not found.")
                if method != "GET" and env.get("HTTP_ORIGIN") != origin:
                    raise APIError(403, "Same-origin requests only.")
                with db_connect(path) as con:
                    if method == "POST" and route == "/team/api/login":
                        result, cookie = login(con, env)
                        cookies.append(("Set-Cookie", cookie))
                    else:
                        user = session(con, env)
                        if method != "GET" and not hmac.compare_digest(
                                str(env.get("HTTP_X_CSRF_TOKEN", "")).encode(), user["csrf"].encode()):
                            raise APIError(403, "Security token missing or invalid.")
                        if method == "POST" and route == "/team/api/logout":
                            with con:
                                con.execute("DELETE FROM sessions WHERE token=?", (digest(session_token(env)),))
                            cookies.append(("Set-Cookie", cookie_set(ttl=0)))
                            result = {"signed_out": True}
                        elif method == "GET" and route == "/team/api/session":
                            result = {"user": public_user(user), "csrf": user["csrf"]}
                        elif route == "/team/api/records" and method == "GET":
                            rows = con.execute("SELECT * FROM records WHERE team=? AND created_at>? ORDER BY updated_at DESC,id LIMIT ?",
                                               (user["team"], cutoff_iso(), LIMIT + 1)).fetchall()
                            members = con.execute("SELECT username FROM users WHERE team=? AND enabled=1 ORDER BY username",
                                                  (user["team"],)).fetchall()
                            result = {"records": [visible(row) for row in rows[:LIMIT]],
                                      "members": [m["username"] for m in members], "truncated": len(rows) > LIMIT}
                        elif route == "/team/api/records" and method == "POST":
                            data = json_body(env)
                            result, code = {"record": create_record(con, user, data, env)}, 201
                        elif re.fullmatch(r"/team/api/records/[a-f0-9]{32}/photo", route):
                            record_id = route.split("/")[-2]
                            if method == "GET":
                                result = read_photo(con, user, record_id)
                                mime = "image/jpeg"
                            elif method in {"PUT", "DELETE"}:
                                result = {"record": change_photo(con, user, record_id, env, method == "DELETE")}
                            else:
                                raise APIError(404, "Not found.")
                        elif route.startswith("/team/api/records/") and RECORD_ID.fullmatch(route.rsplit("/", 1)[1]):
                            record_id = route.rsplit("/", 1)[1]
                            if method == "PATCH":
                                result = {"record": update_record(con, user, record_id, json_body(env), env)}
                            elif method == "GET":
                                row = con.execute("SELECT * FROM records WHERE team=? AND id=? AND created_at>?",
                                                  (user["team"], record_id, cutoff_iso())).fetchone()
                                if not row:
                                    raise APIError(404, "Record unavailable for this account.")
                                result = {"record": visible(row)}
                            else:
                                raise APIError(404, "Not found.")
                        else:
                            raise APIError(404, "Not found.")
                payload = result if mime == "image/jpeg" else json.dumps(result, ensure_ascii=False).encode("utf-8")
            else:
                raise APIError(404, "Not found.")
        except APIError as err:
            code, payload, mime = err.status, json.dumps(err.body).encode("utf-8"), "application/json; charset=utf-8"
        except sqlite3.Error:
            code, payload = 503, b'{"error":"Queue unavailable. Retry without assuming a save succeeded."}'
        headers = [("Content-Type", mime), ("Content-Length", str(len(payload))), ("Cache-Control", "no-store"),
                   ("Content-Security-Policy", ROOT_CSP if route in ROOT_STATIC else CSP),
                   ("X-Content-Type-Options", "nosniff"), ("Referrer-Policy", "no-referrer"),
                   ("Permissions-Policy", "camera=(self), microphone=(), geolocation=()" if route in ROOT_STATIC
                    else "camera=(), microphone=(), geolocation=()")]
        start_response(f"{code} {STATUS[code]}", headers + cookies + redirect)
        return [payload]
    return serve


def from_env():
    os.umask(0o077)
    return create_app(os.environ["TENDKEEP_DB"], os.environ["TENDKEEP_ORIGIN"])


def main():
    os.umask(0o077)
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--db", required=True)
    s = p.add_subparsers(dest="command", required=True)
    a = s.add_parser("add-user")
    a.add_argument("username")
    a.add_argument("--team", required=True)
    for action in ("password", "disable", "enable"):
        a = s.add_parser(action)
        a.add_argument("username")
    s.add_parser("prune")
    a = s.add_parser("dev")
    a.add_argument("--port", type=int, default=8765)
    args = p.parse_args()
    init_db(args.db)
    def prompt():
        first = getpass.getpass("Unique passphrase (14+ characters): ")
        if first != getpass.getpass("Confirm passphrase: "):
            raise ValueError("Passphrases do not match.")
        return first
    try:
        if args.command == "add-user":
            add_user(args.db, args.username, args.team, prompt())
        elif args.command == "prune":
            print(f"Removed {prune(args.db)} expired record(s).")
        elif args.command == "dev":
            app = create_app(args.db, f"http://127.0.0.1:{args.port}")
            print(f"Development only: http://127.0.0.1:{args.port}/team/", flush=True)
            with make_server("127.0.0.1", args.port, app) as http:
                http.serve_forever()
        else:
            admin_account(args.db, args.username, args.command, prompt() if args.command == "password" else None)
    except (ValueError, sqlite3.IntegrityError) as err:
        p.error(str(err))


if __name__ == "__main__":
    main()
