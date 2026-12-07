# Microsoft Store preparation
TendKeep is a PWA. The hosted app provides a linked manifest with a standalone display, scoped start URL, and 192- and 512-pixel PNG icons, including a maskable icon. The installed browser app can work offline after its first successful load for manual capture, searching and handover export; optional model acquisition is online.

## Suggested listing
- **Title:** TendKeep (subject to Partner Center reservation).
- **Short description:** A local handover desk for lost property, repairs, and equipment loans.
- **Description:** Give the next shift a clear record of what was found, what still needs repair, and what should come back. Find records by description, assign the next action, and review returns before closing them. English, Spanish and Portuguese (Portugal).
- [Privacy](https://austugal.github.io/tendkeep/privacy.html) · [Support](https://github.com/austugal/tendkeep/issues). Store listing should describe single-device scope clearly and use real desktop screenshots at 1366×768 or larger. Do not include real records or customer details.

The public demo is deliberately session-only. An operational Store build needs a dedicated persistent host and a Windows close/reopen test; don't package the demo as though it persisted records after closing.

## Packaging and validation
1. Reserve the actual product in Partner Center and use its Package ID, Publisher ID and display name. Do not copy another app’s identity.
2. Follow [Microsoft's PWA publishing guide](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/microsoft-store) and supply the stable hosted URL and exact identifiers to PWABuilder.
3. Validate Windows install, launch, keyboard operation, locale switching, offline recharge after a first launch, data clearing, restore, and uninstall on an actual Windows machine. An ordinary browser smoke test is not a Windows package test.
4. Provide a real screenshot and certification notes: try the sample handover; search for the charger; open and confirm a return; go offline and create a manual record. No credentials are required.
5. For a submission awaiting owner review, select manual publication, not Partner Center’s default automatic publication after certification. Nothing is reserved, packaged, submitted, certified, or published to the Store by these files.
