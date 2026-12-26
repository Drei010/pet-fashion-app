# FurBihis · M2 · Local pets and wardrobe

Make a dog or cat, change its appearance and dress it entirely on the device. No account, camera permission, API key, cloud credit or first-run download is needed. The [plan](PLAN.md) puts photo and video input in M3.

| Create a pet | Try on a look | Compare fits |
| --- | --- | --- |
| <img src="docs/android-m2-editor.png" width="220" alt="Luna in the coat editor"> | <img src="docs/android-m2-wardrobe.png" width="220" alt="Luna sitting in the bee outfit"> | <img src="docs/android-m2-mochi-fit.png" width="220" alt="Mochi in a crown at 110 percent"> |

## What to test on each phone

1. Follow the release installation instructions below. For a first-launch test use a device with no existing FurBihis data. Turn on airplane mode and explicitly turn off Wi-Fi before opening the app. No Metro server is required.
2. Open **My pets → New pet**. Enter a name, choose Dog or Cat, and compare Compact, Standard and Tall. Choose Classic, Solid, Spots or Tabby. Select a coat color and a markings color where applicable. **Save** adds the pet. **Cancel** discards the draft. Use **My pets → Edit** to make changes or delete a pet.
3. Tap **Accessories**. Wear a hat, glasses, a collar and an outfit together. Choose another item to replace the current piece. Tap it again or select **None** to take it off. **Clear all** removes clothing and retains fits.
4. Open **Adjust fit**. Move, rotate and scale the piece. Changes save immediately. Drag to orbit and pinch to zoom. Switch between Idle, Walk and Sit. Tapping the pet or **Play** should trigger a jump and return to the selected motion.
5. Select the same crown on two pets. Set it to 95% on one and 110% on the other. Force-quit, relaunch offline, switch pets and check both fits. Change a body shape and return to the original shape to check its saved fit.
6. Test deletion with a throwaway pet. Cancel once, then confirm and restart. Deleting the last pet should leave an empty library with a **New pet** button.
7. Walk with all four slots equipped, then tap the FPS badge and start a 60-second test. Rotate, zoom and play at intervals. Staying in the foreground keeps the measurement running. Record the device, OS, renderer, average, lowest one-second FPS and p95 frame time. A dressed scene has six draws including the shadow. Check for clipping at different angles and during motion. The goal is sustained 30 FPS or better on real mid-range devices.

## Offline storage and models

- Six original, immutable GLBs share a +Y up, +Z forward rig, a coat atlas and four clips. The local template key combines species and shape. The compact dog uses the original `mochi.glb` filename. The catalog contains three choices each for Hats, Glasses, Collars and Outfits. Three.js renders these authored models and animates the skeleton.
- The head, eyes and neck anchors carry rigid pieces. Each body has fitted garment geometry weighted to its back anchor. Each pet retains a separate fit per template revision and item. Position is stored in centimeters, rotation in degrees converted to a quaternion for playback, and scale in percent. Extreme changes can intentionally push a mesh through the body. **Reset fit** restores the authored transform.
- Native builds save a versioned library snapshot in [SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/) and private RGBA textures in the app’s documents directory using [FileSystem](https://docs.expo.dev/versions/latest/sdk/filesystem/). Identical recipes share a file. A new texture is written to a temporary file, verified byte for byte and moved into place before the single SQLite write. Startup removes abandoned files and restores missing or damaged coats. Deleting the last reference removes a coat. An unreadable database is never silently replaced. The web test harness uses localStorage and generates textures from the same settings.

## M2 verification

- The Android 15 emulator ran with airplane mode enabled and Wi-Fi disabled. The [pet list](docs/android-m2-list.png), [cold restart](docs/android-m2-restart.png), [Luna’s crown](docs/android-m2-luna-fit.png) and [Mochi’s crown](docs/android-m2-mochi-fit.png) show independent local state.
- Before the transition fix, a [60-second Android emulator test](docs/android-m2-performance.png) with four pieces equipped averaged 58 FPS. The lowest one-second reading was 41 FPS and p95 frame time was 21.1 ms.
- On the iPhone 17 simulator, [Kratos](docs/ios-m2-preview.png) kept the same coat and beanie while opening **Accessories** and closing it with **Done**. Frame inspection showed no stretching and the saved SQLite snapshot matched before and after. The menu moves over a fixed-size GL surface. On short displays the preview scales uniformly to fit. Test both directions with **Walk** selected and the view rotated.
- Physical Android and iPhone acceptance, airplane mode on iPhone and sustained hardware frame rate remain open. Simulator results measure the render loop on this Mac.
- Playwright checks all six GLBs, local controls, the editor, fits, removal, restarts and failure states. The storage tests use Node SQLite and a simulated filesystem to exercise interrupted writes, stale files, low space and rollback.

## Earlier M1 measurements

Each 60-second sample used Mochi walking in the hat. The meter tracks the render loop. These figures do not establish the rate of frames displayed on a physical phone.

| Test environment | Average FPS | Lowest one-second FPS | p95 frame time |
| --- | ---: | ---: | ---: |
| [Android 15, API 35, Apple M4 graphics translation](docs/android-performance.png) | 59 | 47 | 20.4 ms |
| [iPhone 17 simulator, iOS 27.0, Apple Software Renderer](docs/ios-performance.png) | 10 | 9 | 110.8 ms |

The iOS simulator ran below 30 FPS. Software renderers use a smaller 3D surface and wait for queued draws to finish. This keeps the model visible when CPU rendering falls behind. The app leaves text and controls at full resolution.

- **Android** passed a clean offline launch, [walking with the hat off](docs/android-walk.png), rotation, reset, [tap reaction](docs/android-play.png), [resume](docs/android-resume.png), and force-quit followed by an offline restart. A [prior run](docs/android-interrupted.png) had a long pause and a zero-FPS interval. A [repeat](docs/android-performance-previous.png) and the final build both stayed above 30 FPS on this emulator.
- **iOS Simulator** showed the textured dog after a clean install and two more cold launches. [Walk and hat removal](docs/ios-walk.png) and [resuming the same scene](docs/ios-resume.png) were also checked.
- **Automated** checks passed TypeScript and 17 Playwright tests. The suite includes GLB structure, timing calculations, Chromium, WebKit, Firefox, blocked and delayed model loads, offline controls, zoom and reset. A Chromium test dispatches two simultaneous touches. Verify the physical pinch gesture on both phones.
- **Dependencies** had 17 findings during setup in npm's dependency audit, including 13 high and 4 moderate. They include indirect dependencies of Expo tooling and React Native SVG. No forced dependency downgrades were applied. Review these before distribution.

## Android

The local APK targets ARM64 phones and declares Android API 24 as its minimum. It is a release-mode build using the generated development signing key for device testing. Its signature verified and its manifest omits Android's internet permission. Transfer the APK over USB and open it on the phone, or use USB debugging with an authorized computer.

The APK is a local build artifact. For a fresh checkout, follow the build steps below. If you already have `build/FurBihis-M2-motion-arm64.apk`, run these commands from the project root on macOS to install it without launching it. Replace SERIAL with the physical device ID shown by the first command.

```sh
"$HOME/Library/Android/sdk/platform-tools/adb" devices
"$HOME/Library/Android/sdk/platform-tools/adb" -s SERIAL install -r build/FurBihis-M2-motion-arm64.apk
```

To rebuild, use JDK 17 and the Android SDK. The paths below match this Mac. For a fresh checkout run `npm ci` first.

```sh
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
npx expo prebuild --platform android --no-install
(cd android && NODE_ENV=production ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a)
adb -s SERIAL install -r android/app/build/outputs/apk/release/app-release.apk
```

For an ordinary connected run, `npm run android` builds, installs and launches on the selected device. The [ADB](https://developer.android.com/tools/adb) installation above gives control over the first launch.

## iPhone

Use an iPhone with iOS 16.4 or later. If updating an existing M1 checkout, run `npm ci` and `(cd ios && pod install)` to link SQLite and Crypto.

Xcode must [sign a device build](https://developer.apple.com/documentation/xcode/running-your-app-in-simulator-or-on-a-device) before installation. Connect the unlocked iPhone by USB, trust the Mac, and enable Developer Mode on the phone. Initial provisioning can need internet access.

1. Open `ios/FurBihis.xcworkspace` in Xcode. If the folder does not exist, run `npm ci` and `npx expo prebuild --platform ios`.
2. In the FurBihis target's **Signing & Capabilities**, choose your own Team and automatic signing. A Personal Team can be used for local testing. If necessary, choose a unique bundle identifier. Select the physical iPhone as the destination.
3. In **Product → Scheme → Edit Scheme → Run**, select **Release**. Use **Product → Build**. Install the built FurBihis.app for iphoneos via **Window → Devices and Simulators** on the selected phone. Complete any developer trust prompt before the offline check.
4. Turn on airplane mode, ensure Wi-Fi is off, then open the installed app from the Home Screen. For subsequent builds with signing configured, `npm run ios` selects a device and launches the release build.

## Development and verification

Free developer tools and packages require an initial download. No backend or API key is required. Use Node 24, npm, Python 3, Xcode and CocoaPods on macOS. Expo prebuild can replace the generated native folders, including local signing changes. Preserve the Expo build properties in app.json so Android's shrinker keeps GLView and the methods called by native GL code. The Metro override keeps the native Three.js loaders and renderer on one module instance.

```sh
npm ci
npx playwright install
npm run typecheck
npx playwright test
```

Playwright serves the exported web preview on loopback. It checks local asset structure and frame calculations, exercises the controls, and captures success and failure states in `test-screenshots/`. Browser results do not measure native GPU performance. For interactive browser development, run `npm run web`. Use the mouse wheel to zoom.

The packaged GLBs need no authoring tools at runtime. To regenerate all six rigs and the catalog thumbnails locally using Blender 5.2, run the following from the project root.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python tools/mochi.py
```

Nunito is bundled under the [SIL Open Font License](assets/Nunito-OFL.txt).
