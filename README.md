# TendKeep
[![TendKeep field guide: three records, three next actions](tendkeep-overview.svg)](https://austugal.github.io/tendkeep/#tour)

[Explore the interactive handover →](https://austugal.github.io/tendkeep/#tour) · [How the artwork was made](design/README.md)

**Found items. Open repairs. Borrowed gear. Taken care of.** The shared-desk log for found items, unfinished repairs and borrowed gear. Designed for one staff workstation at a stable URL. No cloud account required. Open `index.html` in desktop Chrome/Edge (or serve this folder over HTTP for a consistent browser origin). Select **Try a sample handover**. Search `black charger braided`, open the likely match, and use the explicit verification step to record a return.

## Real situations
- **Hotel lost and found:** find a charger by the description a customer gives, see its cabinet bin, and record a verified return.
- **Housekeeping and engineering:** report a damaged hinge, give the next shift the exact location and responsible team, then record how it was resolved.
- **Equipment rental and events:** leave a presentation kit on the queue while an adapter is missing. Staff check the physical kit; the app does not infer inventory completeness.
- **Venues, gyms and campuses:** use the same lost property record for headphones, keys or other items and a designated secure storage location.
- **Office IT and property services:** follow up a borrowed kit using a work reference, or carry a pending repair into the next shift.

## Why this, not another AI wrapper
[OPERA Cloud Track It](https://docs.oracle.com/en/industries/hospitality/opera-cloud/26.4/ocsuh/t_track_it_requests_mobile_app.htm) already covers lost property. [hotelkit](https://hotelkit.net/solutions/cleaning-workflows/) already links repairs and housekeeping. [vFound](https://vfound.io/hotel-lost-and-found-software) already does AI photo autofill and customer workflows. If your existing system works, use it. Our hypothesis is that a small team still using a binder or chat can start with one shared-desk queue, see who owns the next action, and extract a handover without moving onto a full suite. [NotLost's vendor-reported Hyatt case](https://notlost.com/wp-content/uploads/Hyatt-Regency-London-NotLost-Case-Study.pdf) illustrates transcription and handover friction, not independent evidence that this pilot improves outcomes. [Marriott](https://support.marriott.com/s/article/lost-something-at-hotel) and [Dusit](https://www.dusit.com/lost-and-found-policy/) illustrate description and ownership checks.

## Technology, privacy and limits
Reuses FrameReview's browser vision approach: pinned TensorFlow.js and COCO-SSD with compatible hosted model weights. Scripts use integrity checks. Only clicking **Suggest object tag** fetches the AI dependencies. The item photo is read through a browser object URL, processed locally, and discarded without storing or exporting it. Generic suggestions are optional and intentionally do not infer brand, condition, ownership, or whether a charger/cable is present. Specific details and status changes come from staff. Manual capture is available without the model. Search uses normalized keywords and shows overlap, not an AI ownership prediction.

Records and local history are stored in the browser, on the same origin and profile; they are neither cross-device nor authoritative, and can be lost when data is cleared. No PMS integration, no support for secure multi-user access, no SSO, no uploads, no automatic customer contact, no automatic returns, disposal or dispatch. The app does not set retention periods. Restricted records should use generic descriptions, with no photograph, ID number or card details. Do not write real customer information in any field. Histories are editable through browser storage and are not an audit of record. This version is for synthetic or approved pilot data only. Keep tool/policy ownership and statutory retention separate.

The versioned JSON handover contains active records only: reference, workflow, title, status, location, responsible team, next action, due time, and whether it is demo data. It is a staff-reviewed snapshot, not a backup or identity verification. Review text before sharing; field content is not automatically anonymized. Photos, extended search tags and local event history are excluded. There is no handover-file import or sync. The separate backup restore tool can add records without overwriting existing ones.

## Pilot decision
Give two staff teams ten matched scenarios each, use the existing log as the comparison, and record capture time, retrieval time, false matches and unowned follow-ups. Aim for 30% faster retrieval, no incorrect verified releases, and no lost follow-up; verify with approved materials before claiming savings. Before multi-device use, add tenant access controls, retention settings, activity audit, backup and recovery, and a real staff pilot. Do not build an OPERA integration simply because the product can export JSON.

## Run the checks
Install Python Playwright, install Chromium with Playwright, then run `python prep_test_assets.py /tmp/deskrelay-test` and `FR_TEST_ASSETS=/tmp/deskrelay-test FR_TEST_PHOTO=/tmp/deskrelay-test/coffee.png python test_smoke.py`. The assets and sample are fetched at test time and not bundled. The browser test mirrors the known upstream files and checks storage, claim/release, export and AI failure fallback. No real customer data is used.

## Deploy
See the [deployment and recovery runbook](DEPLOY.md). The single-desk release is separate from any future multi-device version.

## Public demo, privacy and license
[Open TendKeep](https://austugal.github.io/tendkeep/). Use the language switch for English, Español or Português (Portugal), then choose **Try a sample handover**. The public demo is for fictional data only and retains data only in the browser tab session. For an operational workstation, self-host on an access-limited dedicated HTTPS origin. [Privacy and support](https://austugal.github.io/tendkeep/privacy.html).

The app shell is available offline after a successful first load if the browser retains its cache. Photo suggestions require internet to acquire upstream assets. The two JavaScript dependencies have subresource integrity checks; the externally hosted model weights do not. If vendor isolation is required, use manual intake or serve a vetted model copy yourself. This repository’s code and graphics are MIT-licensed. Third-party code and model assets retain their upstream terms; they are not redistributed here.

[Microsoft Store preparation](STORE.md) is a deployment checklist, not a listing or certification.
