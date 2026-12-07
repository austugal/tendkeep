# TendKeep on Android

The browser-installable version is available from the TendKeep URL via Chrome’s **Install** or **Add to Home screen**, when offered. It is not a distributable APK. An approved team deployment has a separate HTTPS origin.

To build a signed APK with an authorized Android SDK and owner-controlled signing key, follow the [Trusted Web Activity quick start](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start/) and [Bubblewrap CLI](https://github.com/googleChromeLabs/bubblewrap/blob/main/packages/cli/README.md). In a clean packaging folder with Node 18 or later, substitute the approved host and manifest path:

```sh
npx --yes --package=@bubblewrap/cli@1.28.1 bubblewrap init --manifest=https://HOST/PATH/manifest.webmanifest
npx --yes --package=@bubblewrap/cli@1.28.1 bubblewrap build
apksigner verify --verbose --print-certs app-release-signed.apk
```

Choose the approved Android application ID and keep the keystore and passphrases outside Git. Publish [Digital Asset Links](https://developer.android.com/training/app-links/configure-assetlinks) at `https://HOST/.well-known/assetlinks.json`, with the exact app signing certificate SHA-256 and package identity. A GitHub Pages project subdirectory cannot provide that root association by itself. For Play App Signing, use the app signing certificate fingerprint, not just the upload certificate. Don't change a root hostname entry without the operator's approval.

Install the signed APK on an authorized test device with `adb install -r app-release-signed.apk`. Check verified domain association, camera permission and denial, gallery selection, downloads, sign-in, protected links and update behaviour. A signed APK or AAB does not imply store approval. No APK, signing credential or store listing is supplied by this repository.
