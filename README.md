# FurBihis · Offline 3D pets and outfits

Make a 3D dog or cat from a photo, short video, several views or manual choices. Photos guide a bundled rig's shape and colors. Three.js renders and animates the result. Creation and dressing work locally without an account, backend, API key or paid credits. See the [milestones and device checks](PLAN.md#milestones-and-acceptance).

## M6 · Android release preparation

The [Android release guide](docs/ANDROID.md) covers the unsigned Play bundle, upload signing, privacy, listing assets and device acceptance. The first release uses `com.dreihidalgo.furbihis` and version 0.1.0 (1). The developer retains control of signing and publication. An unsigned bundle cannot be installed directly.

[My pets → Privacy policy](docs/play/privacy-preview.png) works offline, including from an empty library. Android backup is disabled. Saves validate item references, fit ranges and shape controls before writing. After a failed write, FurBihis rechecks the last committed snapshot before reclaiming unused files.

## Detailed pet models

| British Shorthair · Classic with Snow markings | Mochi · Daisy hat |
| --- | --- |
| <img src="docs/detailed-cat.png" width="260" alt="Gray and white cat with amber eyes and fine whiskers"> | <img src="docs/detailed-dog.png" width="260" alt="Orange and cream dog wearing a red hat"> |

All 12 rigs and [120 breed designs](docs/BREEDS.md) use smoother contours and rounded paws. The viewer adds [28,000 tapered fibers](src/scene/fur.ts) to the active pet unless the design is hairless. They follow the skeleton and use the same draw call and coat colors as the skin. Existing pets, motions and saved outfit adjustments keep their IDs.

The British Shorthair above used 58,772 triangles in Chromium, including the shadow, across two draw calls. [Cat collars](docs/detailed-bow.png) sit below the jaw and follow the depth of the chest. Phone performance with these meshes is unmeasured. Screenshots and device results in the milestone sections below show earlier versions.

## Accessories from photos

Open a saved pet and tap **Accessories → From photo**. Choose **Collars**, **Dresses**, **Outfits**, **Hats** or **Glasses**. The Outfits tab starts with Dresses. Use Outfits in the photo screen for other garments and harnesses.

| Compare shapes | Adjust a bow dress | Reopen a saved outfit |
| --- | --- | --- |
| <img src="docs/m5-matches.png" width="220" alt="Three suggestions for a flat pink dress with a gold belt"> | <img src="docs/m5-dress.png" width="220" alt="Side view of the edited skirt and bow during Play"> | <img src="docs/m5-reload.png" width="220" alt="Three custom pieces worn together after a restart"> |

1. **Camera** or **Import** takes a single front view. Use a plain contrasting surface. Close collars with the hardware facing you, lay garments neckline up and photograph hats and glasses head-on. Tap opposite corners to crop, then rotate or retake as needed. Add a **Side or back** view to help compare shapes or **Detail** for a close-up of trim or hardware.
2. Choose one of up to three suggestions. **All designs** works with uncertain photos or no camera. Use **Style** to compare alternatives on the pet. The catalog tiles show the original models. A color strip distinguishes personal copies.
3. Name the item. **Shape** edits the selected mesh, including strap spacing, the skirt, trim or lens shape where applicable. **Colors** offers three material regions and solid, striped or dotted patterns. **Fit** moves, rotates, scales or resets this pet’s attachment. Drag to orbit and check Idle, Walk, Sit and Play. The preview uses virtual proportions. It cannot determine a physical size or simulate cloth.
4. **Save** adds the item to that category and equips it. **Cancel** restores the previous selection and fits. Make another copy through From photo. Reuse saved pieces on other pets through Accessories or Try on. With a saved item equipped, **Edit item** updates the shared design. Confirming **Delete item** removes the piece and its fits from all pets. Tapping a selected piece or **Clear all** only takes clothing off the active pet.

The [matcher](src/create/itemMatch.ts) compares visible edges, proportions and openings in a 64 × 64 grid against [556 bundled projections](assets/wardrobe/item-views.png) of 112 procedural designs. It uses colors and repeated marks as secondary signals. The original 12 embedded pieces remain available unchanged in the wardrobe. Unsupported objects such as shoes, toys and leashes need new attachment designs. An unrelated silhouette can still resemble a supported item. Always check the suggestion.

A version 2 library holds [bounded recipes](src/items.ts) with a stable ID per item. A version 1 library upgrades in memory and is published on the next successful save. The same SQLite row holds the pets and recipes. Each pet stores its own fits by template revision, species, body, breed and item ID. Imported photos, masks and suggested designs are discarded after review. A failed save keeps the prior snapshot and leaves the draft open for retry.

### M5 verification

Run `npm run items:index` after changing the base meshes or measurements. `npm run test:items` checks the generated index, variant meshes, animated anchors and disposal. `npx playwright test tests/items.spec.ts tests/storage.spec.ts` covers import, crop, rotation, fallback, editing, independent fits, shared removal, migration, save failure and reload. The screenshots above use synthetic targets in Chromium at 393 × 852.

| Synthetic test | Collars | Dresses | Other outfits | Hats | Glasses |
| --- | ---: | ---: | ---: | ---: | ---: |
| Canonical front view ranked first | 36/36 | 12/12 | 24/24 | 24/24 | 16/16 |
| Changed angle, no mask, in first three | 29/36 | 10/12 | 22/24 | 21/24 | 16/16 |
| No suggestion at changed angle | 2 | 0 | 1 | 3 | 0 |

TypeScript and all 90 Playwright tests passed. After adding a second view and a saved dress to the browser scenario, all 23 focused item and storage checks passed across the logic suite, Chromium, WebKit and Firefox. A [Shih Tzu preset](docs/m5-shih-tzu.png) also reopened in Chromium with a custom bell collar and bow dress. Both used synthetic accessory images and manual style choices. The compact Shih Tzu uses a lower, wider collar position so the band and bell clear the chin. Four additional portrait checks passed across the logic suite and the three browsers.

The 24 Node checks include 336 custom meshes across 12 rigs. All 4,032 combinations kept the correct anchor and stayed above the ground at seven sampled poses per motion. The largest tested custom piece had 3,080 triangles. These checks cannot detect every intersection with fur or other clothes. The original 112 procedural designs retained their M4 vertices, indices, normals and colors.

On the development Mac with Node 24.15, matching one synthetic front grid per family took 0.55–2.71 ms at p95 across 200 runs per family after 20 warmups. This excludes capture, decoding, loading the index and rendering. These controlled projections reuse the source designs. The [real-photo pilot and physical device checks](PLAN.md#verification-and-performance) are still open. The local Android ARM64 APK and unsigned ARM64 iOS Simulator release build each bundle 12 rigs. The APK passed signature verification and has no internet permission.

## Offline shape suggestions

Go to **My pets → New pet → Quick Create**. Import one standing photo or choose a video frame. Confirm the angle and species, then tap **Preview pet**. For a portrait, select **Face only** and crop around both ears and the face. For a side view with obscured legs, choose **Legs hidden**. Both options ask you to select a body.

| Confirm the view | Compare the three shapes | Choose a body for a portrait |
| --- | --- | --- |
| <img src="docs/m4-profile.png" width="220" alt="Synthetic left-side photo with a dark patch"> | <img src="docs/m4-suggestions.png" width="220" alt="The first of three cat designs wearing the sampled coat and left patch"> | <img src="docs/m4-portrait.png" width="220" alt="Tall body selected for a face-only photo"> |

These Chromium screenshots use a synthetic image. A new pet starts with the closest shape when the image passes the quality checks. Tap another card to compare it with the same coat, patches and form edits. **All designs** opens search and **Mixed / custom**. An unclear image can leave the choice to you. If the outline is missing or ambiguous, crop, retake or pick a design manually. Editing a saved pet never automatically selects a suggested breed. Rotate by dragging and use **Try on** for motion and outfit checks. Only **Save** writes the result. The photo, mask and shortlist stay out of the library.

For a two-tone portrait with dark ears and matching patches around both eyes, **Mask** keeps the center of the face light. Change the sampled coat and marks in **Looks**. A Shih Tzu can wear **Loose hair** or a **Topknot**. The tied preset remains the default for manual selection.

The [matcher](src/create/match.ts) ranks 60 designs of the confirmed species using [contour measurements](src/create/outline.ts) and Three.js vector distances. It compares the visible shape independently of coat color. The device reads a 318 KiB reference index and renders one design at a time. Portraits exclude whiskers so their tips cannot widen the measured face. The suggestions describe similar shapes. They cannot determine ancestry or actual size.

Run `npm run breeds:index` after changing the rigs or shape measurements. `npm run test:breeds` rebuilds the index in memory, checks it against the bundled copy and runs the [matching tests](tests/matching.test.cjs). The first result matched all 840 canonical projections. A separate synthetic check changed head width and body length by one editor step in opposite directions and rotated the camera by 5° either way.

| Source design among the first three | Left profile | Three-quarter | Face only |
| --- | ---: | ---: | ---: |
| Dogs | 55/60 | 57/60 | 60/60 |
| Cats | 52/60 | 52/60 | 59/60 |

These are variations of the same meshes used to build the index. **Population-level accuracy and correction rates remain unmeasured.** The original matcher placed a real Shih Tzu portrait 29th of 60 dogs. With a second head projection for loose hair, Shih Tzu ranked first for the full photo and two tighter crops in Chromium, WebKit and Firefox. This was a tuning example. Each browser also saved and reopened the resulting pet wearing a custom bell collar and dress from synthetic images. Keep manual selection available. For the [pilot](PLAN.md#verification-and-performance), record acceptable designs before viewing results for at least 20 new dogs and 20 new cats. For each species report top-three hits divided by all supported cases, abstentions, and the fraction of automatic previews where the user changed the suggested design. Record shape and paint edits separately. No confidence threshold is calibrated.

### M4 verification

- TypeScript, 15 Node checks and the full 71-test Playwright run passed. After fixing species corrections, the 25 photo analysis and creation checks passed, including the new regression test. Reproduce the focused run with `npx playwright test tests/analysis.spec.ts tests/creation.spec.ts`.
- The [creation tests](tests/creation.spec.ts) exercise three suggestions, manual search, a cropped portrait, hidden legs, unclear images, species changes, editing and canceling a saved pet. On the illustrated profile, Chromium, Firefox and WebKit all ranked Devon Rex first. WebKit ranked Oriental Longhair second while the others ranked Maine Coon second. Small contour differences can change the order.
- On an Apple M4 Mac with Node 24.15, ranking alone took 0.82 ms at p95 across 600 three-quarter comparisons. The test reused an inspected grid and loaded index. It excludes capture, decoding and rendering.
- Release builds compiled for Android ARM64 and the ARM64 iOS Simulator with the iOS 27.3 SDK. Both contain 12 rigs. The local Android test APK passed signature verification and has no internet permission. The unsigned simulator build is for Xcode Simulator only. Native interaction and performance on physical phones still need testing.

## Breed picker

Go to **My pets → New pet → Looks**, choose Dog or Cat, and tap **Choose breed**. Preview any of 60 dogs and 60 cats offline. Use **Keep coat** to retain photo colors and patches. Tap **Apply** and then **Save**. See the [designs, size sources and testing guide](docs/BREEDS.md).

![Ten examples from the offline breed catalog](docs/breed-examples.png)

## Expanded offline wardrobe

Open **Accessories** or **Try on** and use the arrows next to **Adjust fit**. The first page starts with **None**, followed by personal items when present, then the original pieces. Tap a selected piece to remove it. The 124 choices include 27 hats, 19 glasses, 39 collars and other neck accessories, and 39 outfits. [View the 112 new models](assets/wardrobe/designs.png). See [Accessories from photos](#accessories-from-photos) to make your own versions.

| Buckle collar | Bow dress | Harness on a Maine Coon |
| --- | --- | --- |
| <img src="docs/wardrobe-collars.png" width="220" alt="Mochi wearing the buckle collar"> | <img src="docs/wardrobe-dress.png" width="220" alt="Side view of the bow dress during Walk"> | <img src="docs/wardrobe-harness.png" width="220" alt="Fitted harness and ribbon on a cat"> |

These are local Chrome screenshots at phone dimensions. The browser check selected and saved all 112 additions, adjusted a dress, reloaded a four-piece look, cleared it and reviewed four breed presets. Both Expo native exports included the 12 rigs and preview sheet. Physical iOS and Android performance, visual fit across every breed and native interaction remain unverified.

The app builds only the chosen [Three.js designs](src/wearables/index.ts) and releases replaced meshes and materials. Each addition uses a single vertex-colored mesh with 300–3,136 triangles. The largest combination of four new items adds 9,216 triangles. Outfits follow the back anchor with shape-specific clearance. Adjustments can still cause clipping. Standalone exports use the compact dog attachment coordinates and include the anchor name in GLB extras.

With the existing dependencies and Node 24, run these from the project root.

| Command | Result |
| --- | --- |
| `npm run test:wardrobe` | Node tests check distinct geometry and thumbnails, save and reload, disposal, all 1,344 new item/rig pairs in four motions and attachment transforms for all 13,440 new item/breed pairs. |
| `npm run wardrobe:previews` | Rebuild the local preview sheet from the same recipes after changing models or catalog order. |
| `npm run wardrobe:export` | Write individual GLBs under `build/wardrobe-glb/` by category and reload each with Three.js for validation. These files are optional for external review. |

## Create and review

1. Start a release build in airplane mode. Go to **My pets → New pet**. Enter a name. Manual setup is available immediately.
2. **Quick Create** takes one photo or a video up to ten seconds long. Import a local file or use the system camera. Review the clearest of up to five sampled frames or choose another. For a portrait, use **Face only**. For a profile, select the pet’s side and use **Reverse profile** if needed.
3. **Detailed Create** guides front, right, left, top and optional rear views. Photograph one standing pet in even light without clothing. Follow each outline from the pet’s perspective. Use **Keep & next**, skip angles, retake or swap mislabeled views. A failed import leaves the other views intact.
4. **Crop** isolates one subject. Tap two corners for **Mark region** to place markings relative to the face or torso. Tap to sample coat and marking colors. On a side view, mark the belly line, muzzle and tail, or choose **Legs hidden** to set the body yourself in Quick Create. Scroll to review estimates, confirm species and angles, then choose **Preview pet**.
5. Adjust leg height in **Looks**, refine seven proportions in **Shape** and edit up to 24 **Patches** by region. The solid base retains individual patches. Pick a different pattern to layer preset markings. Use **Try on** for the four motions, accessories and fit. **Done** returns to the draft. **Save** commits the pet and its fits. **Cancel** leaves saved data unchanged.

### How the offline preview works

- The [local Expo module](modules/fur-media) calls the system camera and file pickers. Rebuild the native app after upgrading from M2. The M2 binary and Expo Go lack this module. Android delegates capture to the camera app and requests local documents. iOS uses the system photo picker and asks for camera access on demand. A video capture may also request microphone permission. Audio is unused.
- iOS can use Vision animal recognition and, on iOS 17 or later, a foreground mask. Android, web and the fallback path estimate the subject from border colors and connected regions. On those paths the user identifies the species. The foreground estimate can include background objects or miss similarly colored fur. Low light, blur and subject warnings are advisory. Crop, retake or use manual setup. DeepLab weights are excluded pending license, label and device validation.
- The [analysis](src/create/analyze.ts) uses a 64 × 64 grid with bounded previews, color medians, local contrast and reviewed reference points. The results are editable estimates. Similar poses, simple backgrounds and tight region boxes help. Source media, preview frames and masks stay outside the saved recipe. The app clears its temporary capture files on completion and checks for interrupted captures at startup. Original library assets stay intact.
- Existing M2 pets keep their six rig identities and fit keys. The updated base meshes have 37,860 dog or 36,648 cat triangles before fur and clothing. The [shape code](src/scene/shape.ts) applies authored morph deltas in the bind pose and adjusts the anchors before user offsets. Changes to the coat recipe invalidate its private texture cache.

### M3 evidence and remaining checks

| Choose a frame | Check the patch | Reopen offline |
| --- | --- | --- |
| <img src="docs/android-m3-frames.png" width="220" alt="The clear middle frame selected from a synthetic test video"> | <img src="docs/android-m3-profile.png" width="220" alt="Toast with a dark patch on the left side"> | <img src="docs/android-m3-restart.png" width="220" alt="Toast wearing a crown, round glasses, bow and bee suit after restarting"> |

- Both release builds compiled. TypeScript and all 61 Playwright tests passed across the logic suite, Chromium, WebKit and Firefox. The [final Android draft](docs/android-m3-draft.png) shows the single left-side patch after offline import. The video, restart and performance checks below used the earlier M3 build. The final revision defaults photo previews to Solid and rejects thin color fringes at the subject boundary.
- On an iPhone 16e simulator with iOS 27, [camera denial](docs/ios-m3-denied.png) left Import and manual setup available. A separate XCUITest used the system picker to select a [synthetic left profile](docs/ios-m3-left.png) in Detailed Create. The [review](docs/ios-m3-review.png) suggested Standard. After filtering blended edge pixels, the [cat preview](docs/ios-m3-patch.png) had one left patch and zero right patches. A [wardrobe test](docs/ios-m3-wardrobe.png) equipped Beanie, Round, Bow tie and Sailor and returned from Play to Walk.
- On the Android 15 emulator, [both M2 pets](docs/android-m3-upgrade.png) survived an in-place upgrade. In airplane mode Quick Create chose frame 3 from the original [synthetic clip](tests/fixtures/frames.mp4). Setting the angle to Left suggested Standard and one patch. The test used a solid base, a crown, round glasses, a bow and a bee suit. The [dressed dog](docs/android-m3-outfit.png) reopened after force-stop. The [60-second release run](docs/android-m3-performance.png) on the Apple M4 emulator GPU translator measured 60 FPS average, a 47 FPS low and 18.3 ms p95 with walking, rotation and repeated reactions. Six draws covered 13,090 triangles including the shadow.
- The [analysis tests](tests/analysis.spec.ts) compare synthetic dog and cat inputs. A face-only reference keeps the preset and creates zero patches. The preferred left profile gives Tall, the right profile Compact. Adding the top view makes two patches, one left and one back. Reversing the side moves the horizontal center from 21% to 79%. The tests also cover missing views, crops, blur, dim light and unavailable masks. The [interaction tests](tests/creation.spec.ts) exercise capture review and corrections, the original 12 items, four motions, restart and discard. The [geometry tests](tests/assets.spec.ts) sample each clip at both shape limits for foot and anchor drift.
- The [60-second iOS simulator run](docs/ios-m3-performance.png) used the Apple Software Renderer with the dressed cat walking, six drags and three Play reactions. The render loop averaged 34 FPS with a lowest one-second interval of 27 FPS and p95 frame time of 34.3 ms. Six draws covered 14,010 triangles including the shadow. This run dipped below 30 FPS. The saved SQLite snapshot had the same checksum before the update, after relaunch and after discarding the dressed draft. The documents folder contained only the database and the two existing coat files.
- Physical iPhone and Android acceptance is pending. Test real camera permission denial, unavailable cloud-only assets, camera interruption, multi-angle likeness for the same dog and cat against a held-out angle, seams and clipping. Record capture-to-preview time, peak memory, temporary-file cleanup, network activity and a full minute of dressed motion on each phone. Emulator and synthetic results cannot establish those outcomes.

## Manual setup and wardrobe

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

- Both sets of six original GLBs share a +Y up, +Z forward rig, a coat atlas and four clips. The template key combines revision, species and shape. The original compact dog uses the `mochi.glb` filename. Each GLB embeds the three original choices per slot. The [expanded catalog](src/wardrobe.ts) shares the same item and fit keys.
- The head, eyes and neck anchors carry rigid pieces. The three original garments use skin weights on the back anchor. New pieces attach to the corresponding joint and follow its motion. Each pet retains a separate fit per template revision and item. Position is stored in centimeters, rotation in degrees converted to a quaternion for playback, and scale in percent. Extreme changes can intentionally push a mesh through the body. **Reset fit** restores the authored transform.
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

The APK is a local build artifact. For a fresh checkout, follow the build steps below. If you already have `build/FurBihis-M5-arm64.apk`, run these commands from the project root on macOS to install it without launching it. Replace SERIAL with the physical device ID shown by the first command.

```sh
"$HOME/Library/Android/sdk/platform-tools/adb" devices
"$HOME/Library/Android/sdk/platform-tools/adb" -s SERIAL install -r build/FurBihis-M5-arm64.apk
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

Use an iPhone with iOS 16.4 or later. When updating an existing checkout, run `npx expo prebuild --platform ios` to link the local media module and add the camera and microphone usage descriptions.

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
npm run test:breeds
npm run test:wardrobe
npm run test:items
npx playwright test
```

Playwright serves the exported web preview on loopback. It checks local asset structure and frame calculations, exercises the controls, and captures success and failure states in `test-screenshots/`. Browser results do not measure native GPU performance. For interactive browser development, run `npm run web`. Use the mouse wheel to zoom.

The packaged GLBs need no authoring tools at runtime. To regenerate both sets of six smooth rigs in Blender 5.2 and refresh the matching index and breed thumbnails, run the following commands. The `--rigs-only` flag leaves the accessory thumbnails alone.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python tools/mochi.py -- --rigs-only
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python tools/mochi.py -- --rigs-only --editable
npm run breeds:index
npm run breeds:previews
```

Nunito is bundled under the [SIL Open Font License](assets/Nunito-OFL.txt).
