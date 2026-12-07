# TendKeep private shared workspace

The device-only site and this signed-in queue are different workspaces. This
backend serves both on one approved HTTPS origin, as an explicit allowlist; no
checkout browsing, model OCR output, customer identity fields, public signup,
shared passphrases or bearer links. A staff-only endpoint accepts an optional
photo only after an eligible record is saved and a staff member confirms storage.
Existing local and sample records are never copied. A local operator can
explicitly stage text for review; adding the record still requires an authorised
sign-in and a separate save.

### Categories and legacy restricted records

Shared records support optional category filters and category-aware search:
phone, clothing, wallet, charger, eyewear (sunglasses or glasses), keys, bags,
electronics and other. Do not enter identity documents in TendKeep. Follow your
organization’s separate procedures for them. Existing records keep an empty category;
the migration adds a column without altering titles or dates.

Existing restricted records from earlier versions remain generic, without
destructive migration or early purge. They cannot accept titles, notes, due dates
or photos, or be relabelled as unrestricted. New records and conversions to the
restricted ID category are rejected in the API, independent of the UI.

Explicit local draft staging uses the same-tab sessionStorage key
`tendkeep.team-draft` with `{workflow, location, summary, next_action?, category?}`.
Workflow values are `Lost property`, `Maintenance` and `Loan`. Category values
are `phone`, `clothing`, `wallet`, `charger`, `eyewear`, `keys`, `bags`,
`electronics`, `other` or empty. Staging never saves automatically.

Every account belongs to an administrator-provisioned team. People on the same
team can view and update records under that team's policy; the system records
the creator, optional assigned staff member and dated revisions. Other teams
can't use a record ID or link to retrieve the record. An ordinary link of the
form `/team/?record=<opaque ID>` opens the sign-in screen first; only authorised
members of that record's team see the record after signing in. The system gives
no title or metadata before sign-in or to the wrong team. Copy feature uses the
browser clipboard when available.

Records stop displaying **89 days from creation (UTC)**, not from the last
edit. The installation must prune at least hourly to remove expired records and
their linked audit entries before the 90-day limit. This is a fixed system
retention boundary, not a sector-specific retention or compliance guarantee.
Do not enter customer records: use physical locations and operational details
only, no name, financial data, room-to-identity mapping, ID document or contact
details. Hospital or clinical records, customer profiles and non-photo
attachments are not supported. Photos are not transmitted to external OCR,
analytics or image services.
Short free-text fields cannot automatically
detect every sensitive detail; operator training and approved access remain
necessary.

### Filtered shared reports

Choose the status or category filters and search first, then download CSV,
Excel (.xlsx), XML, PDF, Word (.docx) or JSON, or use the browser print view.
Exports recheck the signed-in team's current rows before producing a file.
They contain workflow, category, status and due date only, not free-text
descriptions, locations, account names, case IDs, raw OCR or images. The screen
shows in-scope, overdue and due-today counts (due uses the operator's local
calendar date); closed cases are not counted as due. When the team has over
500 records, filter and report scope is limited to the latest 500 records
available on the board. Downloaded files are not tracked or deleted by the
server; distribute and delete them per approved policy.


### Staff-only photos
Only upload a photo with authorization using a saved, open, non-restricted
record. The form demands a separate staff confirmation. No automatic import
from local photos, no public image links, no external image processing, no
report embedding and no original filename, image type or metadata retained.
One replacement photo per record. Same-team signed-in staff can open a photo
explicitly from an authorized record, not from an unauthenticated URL. The
server verifies JPEG/PNG content, bounds file size and decoded pixels, and
re-encodes pixels as a small JPEG without ancillary metadata. Images are
transferred to and stored on the approved managed team server only, as a
SQLite BLOB. Revisions, origin, CSRF and staff confirmation are checked when uploading. Its expiry
is that of the parent record, not the upload date; pruning deletes the BLOB
with the record. Browser previews use temporary URLs that are revoked when
closed or signed out. A staff operator may still capture/retain an authorized
photo with device tools outside this application; set policy accordingly.

## Test locally

The test starts a temporary loopback HTTP server, provisions synthetic desk,
evening and outsider credentials, and removes its temporary database on exit.

```sh
cd team
python -m pip install -r requirements.txt
python test_team.py                          # HTTP integration
TEAM_BROWSER=default python test_team.py     # also run real Chromium e2e
# For the latter, install Playwright + Chromium; TEAM_BROWSER may be a binary path.
```

The tests cover independent browser contexts, cross-team isolation, unauthenticated
links and post-login resolution, privileges, CSRF, conflict, expiration, purge,
sign-out and session revocation. No actual hotel data is used. The basic WSGI
development server is loopback-only, not an external deployment option.

## Approved deployment

Select a private HTTPS hostname, network boundary and operator. Use an owned
persistent volume for SQLite, one app instance (multiple workers on one process
host are fine), and a maintained WSGI server installed from your approved pinned
package set (for example Gunicorn). No GitHub Pages backend, network filesystems,
public sign-in URLs on a shared static site, or publicly exposed WSGI listener.
The app validates exact mutation origin; configure the final HTTPS origin, not
an internal address. For a container, mount a durable volume for the database
and run the WSGI process and the scheduler as a non-root service account UID
that owns it. Keep the database, WAL and SHM files outside all served paths.

From the repo root, after staging the approved local OCR assets if that mode is
used:

```sh
umask 077
python -m pip install -r team/requirements.txt
export TENDKEEP_DB=/var/lib/tendkeep/workspace.sqlite
export TENDKEEP_ORIGIN=https://tendkeep.example-hotel.test
python team/server.py --db "$TENDKEEP_DB" add-user reception-am --team demo-hotel
python team/server.py --db "$TENDKEEP_DB" add-user receptions-pm --team demo-hotel
gunicorn --chdir team --bind 127.0.0.1:8765 --workers 2 --timeout 20 'server:from_env()'
```

Use the proxy example as a starting point or equivalent managed termination.
Set proxy + service configuration to reject unexpected hosts; do not log query
strings, cookies, headers or request bodies. Restrict ingress to approved staff
networks or VPN where practical. The app does not trust forwarded identity or IP
headers; the reverse proxy peer shares the coarse sign-in rate limit. Configure
additional proxy rate limits if shared peer lockouts are a concern. Bound
process memory and enable Pillow security-advisory monitoring; approved photo
decoding runs within the WSGI worker. SQLite WAL,
data retention and durable file permissions must be audited by the host owner.

Schedule hourly as the service user, passing the same explicit database path;
send failures, delayed schedules and busy-WAL retry failures to the designated
operator. Run after service restoration before letting anyone access the queue:

```sh
python /opt/tendkeep/team/server.py --db /var/lib/tendkeep/workspace.sqlite prune
```

Default: **do not take database, VM or disk snapshots** containing this queue
unless the retention owner implements bounded backups. A snapshot of a
near-expiry record can outlive that record's deadline, even when the snapshot
itself is retained for less than 90 days. If backups are approved, use a
separate documented lifecycle that expires every copy by the individual
record's 90-day deadline: for example effective live retention of at most
**82 days** plus at most **7 days** encrypted backup retention, leaving a day
for job lag. This requires shortening `RETENTION_DAYS` and retesting before
enablement. Never restore into public storage; prune first and track disposal of
the source snapshots. No backups, cloud sync, staff invite links, SSO or
multi-instance HA are configured by this repository.

## Accounts and operations

Only a host administrator can create accounts. Use a unique passphrase ≥14
characters, supplied through the interactive hidden prompt; do not put a
credential in Git, an environment variable or command line. The administrator
should use a secure channel to provision the person and should disable accounts
offboarding. Resetting a passphrase or enabling/disabling an account revokes
all sessions for that identity. Auth cookies are Secure, HttpOnly and SameSite
Strict, with a 12-hour maximum; store only their digest in SQLite. Signing out
revokes the server session. Unsafe requests require both exact Origin and a
per-session CSRF value. Closed records are read-only; returning or disposing of
an item requires staff confirmation. A stale revision yields HTTP 409, and the
editor requires review and an explicit reload instead of overwriting.

```sh
python team/server.py --db "$TENDKEEP_DB" password reception-am
python team/server.py --db "$TENDKEEP_DB" disable receptions-pm
```

After HTTPS provisioning, verify secure cookies, redirecting signed-out users to sign-in,
same-team and wrong-team links, sharing between separate devices, no network
media egress, retention schedule and the approved backup lifecycle. Never
treat the loopback tests as evidence that an external host is deployed or ready.
