# Beat the Detour · Private beta 1

Version 1.0.0 (build 1). Both platforms keep `com.sarang.beatthedetour`. The supplied icon is a house and a depot joined by a cream route on teal. The Android adaptive icon uses the same design. The release packages include the JavaScript bundle and maps.

## Install

The files are in `dist/private-beta-1/` on the build Mac. Keep a private backup of this ignored directory. Run `shasum -a 256 -c SHA256SUMS` there before sharing.

- **Android phones** — Only share `Beat-the-Detour-1.0.0-beta.apk`. Transfer privately to a phone, open it in Files and tap Install. If prompted, allow installation from that file manager for this install and turn the permission back off afterward. Open Beat the Detour from the launcher. An existing install with a different signature cannot be updated with this APK. Avoid uninstalling an existing game that has progress to keep.
- **iPhone hardware** — No signed IPA is available. The unsigned archive is a build record for the developer. It cannot be installed by testers. The Mac had no valid signing identity or provisioning profile. Choose the Apple Developer team that owns the identifier, supply an Apple Distribution signing identity with its private key and an ad hoc profile covering the intended devices, or authorize Xcode to manage signing for that team. Register the intended device IDs before ad hoc export. Re-archive the Release scheme with signing turned on in Xcode, and export for registered devices. Keep uploads and invitations separate. No EAS project was linked.
- **Apple silicon iOS Simulator** — Unzip `Beat-the-Detour-1.0.0-simulator.zip`. Boot one iPhone in Simulator, then run these commands from the folder containing the extracted app.

```sh
xcrun simctl install booted BeattheDetour.app
xcrun simctl launch booted com.sarang.beatthedetour
```

## Signing and rebuild notes for the developer

The Android APK uses a dedicated local beta certificate. Keep the private folder `~/Library/Application Support/BeatTheDetour/Beta-1/` out of the repository and out of tester downloads. Back up the signing material securely. Use the same key for updates to this beta, with a higher version code. The project signing settings are unchanged. Do not send an APK signed with the Expo template debug key. No signing decision for a public release has been made.

Build from a clean copy of the source and lockfile. Run `npm ci`, `npm run typecheck`, `npm test`, `npm run validate` and `npx expo prebuild --no-install`. Use JDK 17, Android SDK 36, NDK 27.1.12297006 and CMake 3.22.1. This Mac used a temporary JDK and SDK directory. After setting JAVA_HOME and ANDROID_HOME, run the following from the generated project root.

```sh
(cd android && NODE_ENV=production ./gradlew :app:assembleRelease)
keydir="$HOME/Library/Application Support/BeatTheDetour/Beta-1"
tools="$ANDROID_HOME/build-tools/36.0.0"
"$tools/apksigner" sign --ks "$keydir/beta.p12" --ks-key-alias detour-beta \
  --ks-pass "file:$keydir/passphrase" --v4-signing-enabled false \
  --out beta.apk android/app/build/outputs/apk/release/app-release.apk
"$tools/apksigner" verify --print-certs beta.apk
```

For Xcode, run `(cd ios && pod install)` and open `ios/BeattheDetour.xcworkspace`. The Expo config plugin adds the scene lifecycle required by iOS 27 and brings outdated pod deployment targets up to iOS 15.1. It expects the SDK 54 AppDelegate template. Review it on Expo upgrades. The existing internal EAS beta profile remains available if cloud builds are approved later.

## Verification

- Android emulator, signed APK, airplane mode with no active network. Fresh tutorial, disabled locked levels, resume after force-stop at two streets, Level 1 in 12, best-route playback, Level 2 in six, Daily Detour in 16 and 18.
- iPhone 17 simulator, local Release app. Fresh tutorial, locked-level checks, resume after termination at two streets, Level 1 in 12, best-route replay, Level 2 in six, Level 3 unlocked and Daily Detour in 16 and 18. No network isolation on the Mac.
- No physical device has been tested. Check offline cold launch, text scaling, icon masking and an in-place update on real devices. Expo Go and standalone installs have separate saves.

Use [the observer script](PLAYTEST.md) for manual feedback. No links, invitations or store submissions were sent.
