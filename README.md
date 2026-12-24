# FurBihis · Milestone 1

An offline 3D viewer for Mochi, an original Welsh Corgi. The bundle contains a rigged dog, a removable flower hat, a coat atlas, three skeletal clips, and local Nunito fonts. There are no accounts, cloud calls, camera permissions or paid services. Photo processing, the wardrobe and saving are later milestones. The controls reset on a new launch.

| Android emulator | iOS Simulator |
| --- | --- |
| <img src="docs/android-idle.png" width="235" alt="Mochi wearing the flower hat on Android in airplane mode"> | <img src="docs/ios-idle.png" width="235" alt="Mochi wearing the flower hat in the iOS Simulator"> |

**Physical verification is pending.** Neither phone was connected. Both virtual devices ran standalone Release builds without Metro. The Android emulator had airplane mode on and Wi-Fi off before the first launch. The iOS Simulator used a bundled app, but it cannot verify a physical iPhone's airplane mode.

## Verification results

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

## What to test

1. Install the release build. Turn on airplane mode and explicitly disable Wi-Fi and cellular data before first launch. Disconnect the USB cable after installation and stop any Metro server.
2. Open FurBihis. Check that Mochi is orange and cream with a white facial stripe, that the tail moves, and that the flower hat stays on the head.
3. Select Walk. Check the legs and feet from the side. Toggle Hat off and on. Drag in either direction to look around, pinch to zoom, then use the round reset arrow.
4. Tap the scene or Play. Mochi should jump once and return to the selected Idle or Walk motion.
5. Switch to another app for ten seconds, return, then force-quit and reopen. Confirm the model and texture still load offline.
6. With Walk and Hat on, allow a few seconds for warm-up. Tap the FPS badge and choose **Start 60-second test**. Rotate, zoom and play at intervals. Keep FurBihis in the foreground. Backgrounding cancels the sample. The summary opens automatically.
7. Record the device model, OS, build, graphics renderer, draw calls, triangles, average FPS, lowest one-second FPS, and p95 frame time. With the hat on, the scene should report 3 draws and 23,446 triangles. Check for a visible dog throughout and record any missing textures or alignment issues. The FPS meter measures the 3D render loop. A pass needs a dressed pet sustaining at least 30 FPS on mid-range hardware. Verify displayed frames with a device profiler when the meter and screen disagree.

## Android

The local APK targets ARM64 phones and declares Android API 24 as its minimum. It is a release-mode build using the generated development signing key for device testing. Its signature verified and its manifest omits Android's internet permission. Transfer the APK over USB and open it on the phone, or use USB debugging with an authorized computer.

The APK is a local build artifact. For a fresh checkout, follow the build steps below. If you already have `build/FurBihis-M1-arm64.apk`, run these commands from the project root on macOS to install it without launching it. Replace SERIAL with the physical device ID shown by the first command.

```sh
"$HOME/Library/Android/sdk/platform-tools/adb" devices
"$HOME/Library/Android/sdk/platform-tools/adb" -s SERIAL install -r build/FurBihis-M1-arm64.apk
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

The arm64 iPhone Release target compiled successfully with signing disabled. It declares iOS 16.4 as its minimum. The iPhone and Android bundles contain identical copies of Mochi's GLB.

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

The packaged GLB needs no authoring tools at runtime. To regenerate it locally using Blender 5.2, run the following from the project root.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python tools/mochi.py
```

Nunito is bundled under the [SIL Open Font License](assets/Nunito-OFL.txt).
