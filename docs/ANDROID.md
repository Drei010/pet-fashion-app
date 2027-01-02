# M6 · Android release

FurBihis uses package `com.dreihidalgo.furbihis`. The first Play build is version 0.1.0, code 1. Check that the package is available before the first upload. Keep the package fixed and increase `expo.android.versionCode` for each new upload.

## Local build record

| Check | Result |
| --- | --- |
| Unsigned bundle | `build/FurBihis-0.1.0-1-unsigned.aab` · 65,530,993 bytes · minimum API 24 · target API 36 |
| Package | bundletool validated the bundle. The JDK reported it unsigned. All 12 rig hashes matched the source files and the generic iOS build. The embedded JS included the privacy policy and coat shader. |
| Native code | ARM64, ARMv7, x86 and x86-64. The bundle requests 16 KB alignment. All 64-bit library LOAD segments passed the alignment check. |
| Automated checks | TypeScript, 28 Node tests and 103 Playwright checks passed. Chromium, WebKit and Firefox each ranked the original Shih Tzu tuning portrait and two crops first, then reopened the dressed pet. |
| Permissions | No internet or broad storage permission. Backup disabled. The manifest requests vibration and the app's private receiver permission. |
| Listing draft | `build/FurBihis-Play-listing.zip` contains the listing, static privacy page, icon, feature graphic and four 1080 × 1920 browser previews. Keep the listing separate from the AAB. |
| Open checks | No upload signing, publication, physical-device results or independent recognition pilot. The generic iOS build was compiled without launching a simulator. |

## Build an unsigned bundle

Use JDK 17, the Android SDK and the project's existing Node dependencies. The local release task uses the Gradle cache in offline mode. A fresh machine needs the dependencies and native toolchain documented in the [setup instructions](../README.md) first.

```sh
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
export NODE_ENV=production
npm run typecheck
npm run test:models
npx playwright test
npm run release:android
```

Before the first build or after editing native configuration, run `npx expo prebuild --platform android --no-install` in a checkout with no hand-edited native files. This command can recreate the ignored Android project. Keep the checked-in app config and native module as the source of truth.

The [Gradle task](../tools/android-release.gradle) clears the generated development signer only for this invocation. It validates the AAB with the Android Gradle plugin's bundletool and checks the application ID, version, [target SDK](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en), permissions, backup setting, debug flag, embedded JS and all 12 rigs. It checks [16 KB packaging and native library alignment](https://developer.android.com/guide/practices/page-sizes). The task copies the checked file into `build/` and reports its SHA-256. The local APK workflow uses a development key. Keep it separate from Play builds.

## Sign and test

The developer controls the upload key. Keep it outside the repository, back it up securely and use the password prompts. The following [Android signing commands](https://developer.android.com/build/building-cmdline) assume you have set the path and alias in your shell.

```sh
jarsigner -keystore "$UPLOAD_KEYSTORE" -signedjar build/FurBihis-0.1.0-1-signed.aab build/FurBihis-0.1.0-1-unsigned.aab "$UPLOAD_ALIAS"
jarsigner -verify -verbose -certs build/FurBihis-0.1.0-1-signed.aab
keytool -printcert -jarfile build/FurBihis-0.1.0-1-signed.aab
```

Confirm the certificate fingerprint matches your upload certificate. Configure [Play App Signing](https://developer.android.com/studio/publish/app-signing) and start with an internal test release. A Play-signed install cannot replace an APK signed by another key in place. Use a separate test device or profile to protect existing saves. For an upgrade check use successive releases with the same signing identity and an increasing version code. Never clear a real user's library to run a test.

## Store listing

- Review the [listing copy](play/listing.md), [icon](play/icon.png) and [feature graphic](play/feature.png). Capture the actual Android UI on a phone and compare it with the four browser drafts under `build/play-previews/`. Follow the [preview asset requirements](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en).
- Set the developer support email under App support. Review and host the [privacy policy](play/privacy.html) on a public, stable, read-only URL and enter that URL in Play Console. The same text appears offline under **My pets → Privacy policy**. Keep [the app text](../src/privacy.json) and HTML synchronized. See the [user data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en).
- Complete [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en), content rating, target audience, ads and app access declarations based on the final build and its SDKs. Review camera handoff and document picker behavior. The Android release blocks internet access and broad storage permissions. The app has no login, ads or analytics. It stores recipes and cached coats locally. Imported originals remain under the user's control.
- If this is a personal account created after November 13, 2023, [Google requires a closed test](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) with at least 12 continuously opted-in testers for 14 days before applying for production access. Confirm the account's requirements in Play Console.

## M6 evidence still required

Run the [device acceptance plan](../PLAN.md#verification-and-performance) on a physical mid-range Android phone and iPhone. Record device, OS, GPU, version, signing identity fingerprint, cold start time, installed size, peak memory, 30 crop and wardrobe timings, network observations and screenshots. Exercise offline first launch, cancel, denied access, damaged caches, low storage, app restart, an upgrade from earlier saves and motion with four pieces. After a ten-minute warm-up, tap the FPS badge and start the 60-second test. Record the lowest one-second FPS and p95 frame time, then compare with a native frame trace. Confirm manual creation still works when suggestions or 3D are unavailable.

For the recognition pilot, preselect acceptable catalog IDs before showing results. Keep real cases outside Git. Use anonymous case IDs without photos or names. Exclude tuning examples, including the Shih Tzu used to adjust portraits.

```sh
npm run pilot -- --catalog
npm run pilot -- /path/to/local-cases.json
```

Use a JSON array of observations like this example.

```json
[
  {"id":"d01","family":"Dog","acceptable":["poodle","maltese"],"suggestions":["pug","beagle","poodle"],"automatic":true,"chosen":"poodle","edits":["paint"]}
]
```

The families are Dog, Cat, Collars and Dresses. An empty acceptable list flags unsupported inputs. An empty suggestion list records an abstention. Use null for no choice and an empty list for no edits. Valid edit types are shape and paint. The scorer reports each family's hit rate, abstentions, incorrect automatic previews, edits and manual changes. It exits 1 for a shortfall or incomplete data and 2 for malformed input. Each family needs at least 20 supported cases with 80% or better top-three agreement. Inspect unsupported cases separately.
