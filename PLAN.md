# FurBihis v1

**Proposed for approval · 23 December 2026**  
Android and iPhone · Dogs and cats · One local user · No account

Start with one animated dog wearing a hat in an offline release build. Check texture loading, skeletal animation, the moving hat and frame times on both phones before investing in the full catalog. Build the entire local experience before connecting a paid service.

## Milestones and acceptance

Approval of the plan starts **M1 only**. At each stop, deliver the exact install, run and test steps for each phone, test results, screenshots, measured device details and any gaps. Wait for approval before starting the next milestone. Live tests need separate consent for the selected images, provider and spend limit.

| Stage | Deliverable | What must work before proceeding |
| --- | --- | --- |
| M1 · Native 3D proof | Expo project, Playwright setup, one original skinned dog GLB, visible coat texture, idle and walk, head-mounted hat, tap, orbit, pinch and frame measurements | Cold start in airplane mode without Metro on a physical iPhone and Android. Check the texture, moving joints, hat alignment and suspend/resume. Capture frame times on a mid-range phone. A missing device leaves the result pending. |
| M2 · Local pets and wardrobe | Three body shapes per species, four motions, editable coat colors and patterns, local saves, one or more hats, collars, glasses and outfits | Create pets manually, dress two differently, adjust the same item independently, kill and reopen offline. Exercise deletion, interrupted writes, missing files and low space. |
| [M3 · Low-poly pets from photos](#m3-low-poly-pets-from-photos) | Quick Create from one photo or video frame and Detailed Create from guided views. Fit a bundled dog or cat, edit its shape and markings, then dress and save it offline. | Pass the M3 checks and verification cases 1 and 3 on both phones. Preserve existing pets and fits. No uploads, paid generation or first-run downloads. |
| M4 · Durable jobs and mock proxy | Consent, sanitized uploads, local queue, server record of paid steps, usage caps, cancellation, staged downloads and errors | Pass case 2 with a clearly labeled fixture. Inject disconnects, concurrent retries, crashes during submission and expired results. Verify zero vendor traffic. |
| M5 · Live feasibility study | With consent, test real dog and cat photos through each permitted API before integration. Generate a hat from a photo and inspect its shape from multiple angles. | Record actual costs, output size, likeness, rig, motions, anchor drift, fit and speed on both phones. Report any provider that could not be tested. Choose a provider only after reviewing results. |
| M6 · Photographed items | Enable the selected image-to-3D endpoint for items, including offline queue, preview, fitting, deletion and permanent local storage | Repeat case 2 with one real, consented hat. Verify one paid generation in provider records, real geometry from side and rear, correct fit after restart and offline reuse. |
| M7 · Optional personalized pets | Add the validated cloud pet path, preview alongside the template, accept or discard, retain the local fallback | A dog and cat must each pass all four motions, the same wardrobe tests, local reload and performance checks. Keep this path disabled if either species fails. |
| M8 · Release checks | Fresh signed builds, local data migrations, performance tuning and regression tests | All three cases on both physical phones, no network dependency on first launch, storage and queue suites passing, sustained 30 fps or better on a mid-range device with a fully dressed pet. |

## M3 Low-poly pets from photos

**Goal.** Make a recognizable, faceted version of the user's dog or cat that can immediately wear the existing wardrobe and play all four motions. Build it on the device from a rigged template. Optional on-device vision helps select the pet and suggest settings. Manual creation works without inference. M3 costs $0 per generation and requires no account, backend or API key. Photogrammetry and cloud mesh generation are outside M3.

### Capture and review

- **Quick Create** accepts one photo or a selected frame from a short video. Suggest a standing, full-body three-quarter view with the face, paws and tail visible. A face-only photo can guide face colors and markings. Let the user choose body proportions when the legs are hidden.
- **Detailed Create** guides the user through front, right, left and top views. Label sides from the pet's perspective with an outline for each shot. Allow capture, import, retake, relabel or skip per view. Keep good shots when another fails. Offer a rear photo for extra detail. A partial set can still produce a preview.
- Photograph one pet without clothing in even light against a simple background. Keep the pose, scale and framing similar. Move around the standing pet and avoid wide-angle distortion. Confirm orientation before applying left and right markings. Follow the [multi-view capture guidance](https://help.meshy.ai/en/articles/16102789-meshy-multi-view-best-practices-angles-and-images) locally.

| View | What it contributes to the preview |
| --- | --- |
| Front | Head width, ear shape, face markings and chest color |
| Right | Body length, leg proportions, muzzle profile, tail and right-side patches |
| Left | Left-side patches and a second check of the body profile |
| Top | Body width, back markings and how patches meet across the spine |
| Rear (optional) | Tail base, hindquarters and markings hidden from the other angles |

Extra views help with visible proportions and asymmetric markings. [Animal shape research](https://openaccess.thecvf.com/content_cvpr_2018/papers/Zuffi_Lions_and_Tigers_CVPR_2018_paper.pdf) supports fitting a shared shape across views. For M3, use each view for its strongest cues. Keep defaults for unseen areas such as the belly and inner legs. Flag estimates for editing and avoid automatically mirroring a distinctive patch. If poses conflict, let the user pick the better view or skip it.

### Implementation sequence

1. **Author the low-poly bodies.** Extend [the Blender generator](tools/mochi.py) with a new template revision for Compact, Standard and Tall dogs and cats. Keep the six M2 GLBs intact. Start with **2,000–5,000 triangles per undressed pet** as an art target, down from 20,612 for the M2 dog and 19,464 for the cat. Use [flat shading](https://docs.blender.org/manual/en/5.1/scene_layout/object/editing/shading.html) and preserve the silhouette, ear tips, muzzle, paws and tail. Count clothing separately.
2. **Estimate proportions and colors.** Process one downscaled image at a time. Use the [dog or cat mask](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter) to isolate coat pixels and sample base and accent colors away from shadows. Compare leg height to torso length in a standing profile to suggest a body preset. A class mask alone cannot locate ears, muzzle or tail. Let the user mark reference points, sample colors by tapping the image or skip analysis entirely.
3. **Adjust the shape.** Start with the nearest body preset and adjust head width, ears, muzzle, torso, leg proportions and tail within tested limits using [glTF morph targets](https://github.khronos.org/glTF-Tutorials/gltfTutorial/gltfTutorial_018_MorphTargets.html) or authored variants. Keep joints and paws aligned as proportions change. Apply changes to each pet's preview independently.
4. **Personalize the coat.** Extend [the coat painter](src/coat.ts) beyond the four preset patterns. Group contrasting coat pixels into simple patches. Align them to the face, left, right and back regions using the reviewed reference points. Let the user add, move, resize, recolor or remove a patch while rotating the preview. Blend boundaries and preserve the existing feature and accessory colors. Save the editable settings so a missing texture can be regenerated offline.
5. **Check motion and fit.** Keep the +Y up, +Z forward convention, the `Coat` mesh and the existing skeleton and clip names. Update the [head, eyes, neck and back anchors](src/wardrobe.ts) with the body. Match Hoodie, Sailor and Bee geometry to the adjusted torso. Apply saved fit offsets after the shape adjustment. Let the user preview Idle, Walk, Sit and Play with all four slots equipped in the [viewer](src/scene/Viewer.tsx).
6. **Preserve saved pets.** Extend [the pet record](src/pets.ts) and [local library](src/library.ts) with versioned shape and marking settings. Include the template revision and all coat inputs in the texture cache key. Keep fits separate by pet, template revision and item. Open existing v1 pets unchanged. Save only after confirmation. Cancel or a failed save leaves the original pet and fits intact. Remove temporary photo, video, frame and mask copies after save or discard and clean up abandoned copies on restart. Never modify the user's photo library.

### M3 acceptance checks

- **Likeness.** For the same dog and cat, compare Quick Create with Detailed Create using a known one-sided patch and a back marking. Record the suggested settings and manual corrections. Confirm the extra views place markings on the correct side and that the pet still looks recognizable from a withheld angle.
- **Interaction.** Exercise all six bodies, including the limits of shape controls, all 12 accessories and all four motions. Check feet, joints, seams, clipping and anchor drift while turning, sitting and jumping. Play must return to the selected motion.
- **Recovery.** Try a missing top view, swapped sides, inconsistent poses, overlapping pets, blur, poor light, denied camera access, a cloud-only photo while offline and unavailable segmentation. Retain usable views and offer crop, retake, skip or manual setup. Check cancel, low storage, interrupted saves, offline restart and restoration of an M2 library.
- **Device evidence.** On physical Android and iPhone release builds, record capture-to-preview time, peak memory and the 60-second dressed performance test below. Target sustained 30 fps or better. Confirm no network requests or retained source copies from M3. Mark untested hardware as pending.

## Native stack and evidence

| Area | Proposed choice and evidence |
| --- | --- |
| App | [Expo SDK 58](https://docs.expo.dev/versions/latest/) pairs React Native 0.88 with [React](https://react.dev/reference/react) 19.3. Use [TypeScript](https://docs.expo.dev/guides/typescript/) in strict mode, local [development](https://docs.expo.dev/guides/local-app-development/) and [release builds](https://docs.expo.dev/guides/local-app-production/). Pin the versions that pass M1. |
| Renderer | [React Three Fiber 9.8](https://github.com/pmndrs/react-three-fiber/releases/tag/v9.8.0) supports React 19.3. Its [native entry point](https://r3f.docs.pmnd.rs/getting-started/installation) connects Three.js to [Expo GL](https://docs.expo.dev/versions/latest/sdk/gl-view/) on Android and iOS. Configure [Metro](https://docs.expo.dev/versions/latest/config/metro/) and [Expo Asset](https://docs.expo.dev/versions/latest/sdk/asset/) for bundled GLBs and images. Use [PanResponder](https://reactnative.dev/docs/panresponder) for gestures. |
| Assets and motion | Build original rigs, clips, masks and items with [Blender's glTF exporter](https://github.com/KhronosGroup/glTF-Blender-IO). Use [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), [SkinnedMesh](https://threejs.org/docs/pages/SkinnedMesh.html) and [AnimationMixer](https://threejs.org/docs/pages/AnimationMixer.html). Expo publishes an [animated GLB example](https://github.com/expo/expo-three/blob/master/example/app/animated-robot.tsx). M3 adjusts bundled geometry and textures locally. Later cloud experiments remain separate. |
| Media | [Expo ImagePicker](https://docs.expo.dev/versions/latest/sdk/imagepicker/) for system capture and selection. A [local Expo module](https://docs.expo.dev/modules/get-started/) uses [AVAssetImageGenerator](https://developer.apple.com/documentation/avfoundation/creating-images-from-a-video-asset) and [MediaMetadataRetriever](https://developer.android.com/reference/android/media/MediaMetadataRetriever) for local video frames. |
| Offline vision | Evaluate [DeepLab v3](https://www.kaggle.com/models/tensorflow/deeplabv3) with [MediaPipe Image Segmenter](https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter) for optional dog and cat masks on [Android](https://developers.google.com/edge/mediapipe/solutions/setup_android) and [iOS](https://developers.google.com/edge/mediapipe/solutions/setup_ios). Verify labels, metadata, license and device performance before bundling the weights. Support manual creation if inference is skipped or fails. |
| Persistence | [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/) for metadata, [FileSystem](https://docs.expo.dev/versions/latest/sdk/filesystem/) for private durable files, [Crypto](https://docs.expo.dev/versions/latest/sdk/crypto/) for random IDs and file digests. Keep the model, catalog, textures, fonts and inference weights inside the install. No first-run download, login, remote configuration or update check required. |
| Job scheduling | [Network](https://docs.expo.dev/versions/latest/sdk/network/) and [AppState](https://reactnative.dev/docs/appstate) wake the queue. [BackgroundTask](https://docs.expo.dev/versions/latest/sdk/background-task/) and [TaskManager](https://docs.expo.dev/versions/latest/sdk/task-manager/) enable best-effort processing. Use [React Native networking](https://reactnative.dev/docs/network) only for cloud operations. |
| Proxy | One [Node.js TypeScript](https://nodejs.org/api/typescript.html) process with [HTTPS](https://nodejs.org/api/https.html), [fetch](https://nodejs.org/api/globals.html#fetch), [SQLite](https://nodejs.org/api/sqlite.html) and [durable file storage](https://nodejs.org/api/fs.html) on one persistent volume. Use sharp for [decode limits](https://sharp.pixelplumbing.com/api-constructor/) and [freshly encoded images](https://sharp.pixelplumbing.com/api-output/). Mock mode is the default. No hosting commitment. |

**What remains unproved.** The libraries document the required capabilities. No FurBihis build has run on a phone. [Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html) requires WebGL 2. Expo lists incomplete GL methods and some older Android GPUs lack support. [The native maintainers](https://github.com/pmndrs/native) also flag Expo GL performance risks. Check the real GPU, embedded PNG/JPEG textures, separately bundled textures and a model reopened from disk. If embedded textures fail, extract them locally and bind local images or [pixel buffers](https://threejs.org/docs/pages/DataTexture.html). Avoid remote decoders, compressed GPU textures, multisample render targets and post-processing in M1.

**Proposed performance test.** Record phone, OS, build, GPU, triangle count, texture sizes, draw calls and memory. Measure a 60-second release-build run after warm-up with walking, rotation, zoom and repeated reactions. Record displayed frames per second, slowest one-second interval and p95 frame time. Target at least 30 fps throughout. Repeat after sustained use with all four item categories. Reduce pixel ratio and texture size first on slower devices. Keep the local wardrobe accessible if the GPU is unsupported and report the missing capability.

**Local preflight.** Node 24.15.0, npm 12.0.2, Xcode 27.3, Blender and Playwright CLI 0.1.19 were found. Android Studio and adb were absent at the standard paths. Neither adb nor CocoaPods was on PATH. Verify SDK paths, signing and connected devices in M1. No dependencies have been installed.

## How the app works

The device owns the wardrobe and pets. Screens read local state immediately. Cloud activity updates a status row in the background and never prevents editing, dressing or saving.

1. **Choose a photo or short video.** Ask for camera access only after Capture and use the system picker for imports. Request additional permissions only when the OS requires them. Suggest a ten-second maximum, verify duration after capture, sample a bounded set of small frames off the UI thread and rank them by sharpness, exposure and visible pet area. Let the user choose a different frame. Keep audio and source video off the network.
2. **Suggest a pet.** Use Quick Create or Detailed Create as described in [M3](#m3-low-poly-pets-from-photos). Show the proposed body and markings in the existing editor. Allow manual setup without camera access or image analysis. Keep paid generation disabled for unclear inputs in later milestones.
3. **Make the local pet.** Apply the confirmed shape and coat settings to the selected low-poly template. Keep bundled templates immutable. Share a versioned asset format with later optional cloud models and retain the local pet after any upgrade.
4. **Dress and animate.** Parent rigid accessories to bone-relative anchors. Give bundled outfits body-specific meshes weighted to the pet skeleton. A photographed item yields geometry with no guaranteed garment skinning. Use rigid fitting where suitable and require deformation checks for flexible pieces. Store position, rotation and scale for each pet and model revision. Preserve the old fit when previewing a replacement. Recheck fits before accepting a new rig.
5. **Keep or discard.** Verify every downloaded [GLB](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html), reject external references and unsupported extensions, cap geometry and decoded image sizes, and preview locally. Stage cloud pets separately. Promote a validated model and switch the active revision in one database transaction after acceptance. Discarding or failing an upgrade leaves the current pet intact.

### Recovery messages

| Condition | Message and action |
| --- | --- |
| Camera denied | “Camera access is off. Choose a saved photo or set up your pet manually.” Offer Settings only when needed. |
| Unclear image | “We couldn't find a clear dog or cat. Try a brighter, full-body photo.” Offer a different frame or manual setup. |
| Upload queued | “Waiting for a connection. You can cancel before this photo is sent.” Show the selected item and queue position. |
| Cloud generation fails | “The model couldn't be created. Your saved pet is unchanged.” Explain any known charge and offer a local alternative. |
| Low storage | “Free up space to save this model.” Show the required space and let the user remove unused downloads. |
| Slow device | “Reduced detail to keep your pet moving smoothly.” Keep fit controls available. |

### Data model

| Local record | Main fields and constraints |
| --- | --- |
| Pet | ID, name, species, body type, template ID and revision, shape settings, palette, pattern, editable marking regions and active model ID |
| Model | ID, source, format version, GLB file or bundle key, coat texture, units, orientation, bone and clip mappings, four anchors and compatibility status |
| Item | ID, category, source, model ID, default anchor, fit mode, compatible bodies and optional outfit meshes |
| Fit | Unique pet + model revision + item, chosen anchor, translation, quaternion, scale and equipped flag |
| File | ID, role, private relative path, byte count, digest and state. Bundled resources use stable keys |
| Job | Unique operation ID, kind, local target, input file, provider, consent scope and timestamp, payload digest, status, attempts, next retry, lease, proxy ID, error and staged result |
| Proxy only | Unique operation ID + paid step, request digest, submission state, provider task ID, reserved cost, expiry and temporary result. Keep minimal duplicate-prevention records without photos |

Check free space before decoding or downloading. Write temporary files on the same volume, verify, move to a durable path, then publish the database reference. Reconcile interrupted operations on startup. Recover a missing cloud pet from its template, and keep a missing item marked unavailable. Delete private copies and derived files when no longer referenced. Leave the user's photo library untouched.

### Project layout

| Path | Responsibility |
| --- | --- |
| `src/screens/` | Capture, review, wardrobe, pet viewer, job status and deletion |
| `src/scene/` | GLB loading, materials, skeletons, animation, gestures and fitting |
| `src/pets/`, `modules/pet-vision/` | Pet format and suggestions, native image and video processing |
| `assets/pets/`, `assets/items/`, `assets/vision/` | Bundled assets, manifests, licenses and attribution |
| `src/storage/`, `src/jobs/` | Database migrations, files, consent, queue and recovery |
| `proxy/` | Validated API, mock mode, paid-step records, provider requests and cleanup |
| `tests/`, `playwright.config.ts` | Browser, API, persistence and device checks |

### Consent, jobs and deletion

- **Consent precedes sending.** Show the exact stills, provider, purpose, possible training, retention and cost. For an offline item, explicitly offer “Send this photo when online”. Without approval it stays a local draft. A changed image, provider, cost above the approved limit or changed terms needs new consent. Recheck cancellation just before dispatch.
- **Minimize uploads.** Render upright pixels into a new image on [iOS](https://developer.apple.com/documentation/uikit/uiimage/jpegdata(compressionquality:)) and [Android](https://developer.android.com/reference/android/graphics/Bitmap). Verify no GPS, EXIF, XMP or original filename leaves the device, including with a geotagged test photo. Block dispatch if sanitization fails. The proxy decodes and re-encodes again, checks size, dimensions, type and content, and rejects arbitrary URLs.
- **Protect spending.** Supply vendor keys only through the [server environment](https://nodejs.org/api/environment_variables.html). Never include them in source, builds, fixtures or logs. Keep a per-install, revocable job credential in [SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/) only for cloud use. Enforce job ownership, installation and IP limits, concurrency limits and a hard global spending cap. Mock jobs return labeled, local test files without opening a vendor connection.
- **Resume safely.** A durable queue moves from awaiting consent to queued, submitting, processing, downloading, ready and accepted, with canceled, failed and uncertain outcomes. Claim work atomically. Wake on launch, foreground and reconnect. A force-quit can defer work until reopen. Retry safe operations with exponential backoff, jitter and any server retry delay.
- **Prevent duplicate paid creates.** Assign one operation ID before enqueueing. Repeated app requests return the same proxy job. Reject reusing the ID with changed parameters. Commit a unique claim for each billable step before sending it. Store its provider ID as soon as known. If the proxy crashes or loses a response, reconcile using reliable provider evidence. Without proof, show “Checking submission” and hold the operation. Never repeat an ambiguous charge. Neither [Meshy's creation reference](https://docs.meshy.ai/en/api/v2/image-to-3d) nor [Tripo's](https://developers.tripo3d.ai/en/docs/generation-image-to-model/standard) established a safe replay guarantee. A lost acknowledgement can therefore delay completion indefinitely.
- **Delete and expire.** Cancel pending sends immediately, remove local records and files, and queue remote cleanup if offline. Handle late responses without restoring deleted data. Discard proxy inputs after handoff, download results before provider links expire, and expire temporary results after confirmed delivery or a disclosed deadline. Request provider deletion where supported and explain retention limits. Never silently spend credits to regenerate expired files.

## Cloud comparison

**First choice for a controlled pilot is Meshy.** Its API can request several named clips in one file. Test both providers on real photos before choosing a production path. No live requests or purchases have been made. Costs below are USD for one successful attempt with one photo, excluding tax, hosting, transfer, additional processing, repeated generations and artist work.

| Path | One textured item | One textured pet | What the estimate buys |
| --- | ---: | ---: | --- |
| Bundled templates and catalog | $0 | $0 | No per-use service fee. Includes the four authored motions. Creating original art takes separate work. |
| [Meshy API](https://docs.meshy.ai/en/api/pricing) | 15 credits ≈ $0.30 | 33 credits ≈ $0.66 | [T2.5](https://docs.meshy.ai/en/api/v2/models) with Meshy 7 2K texture, 15 credits. Add 1 for a rig check, 5 for rigging and 12 for four library clips. |
| [Tripo API](https://developers.tripo3d.ai/en/pricing) | $0.40 | $0.75 for walk only | H3.5 standard texture $0.40, free rig check, $0.25 rig and $0.10 walk. Three additional motions need separate work. |

Meshy's blended cost assumes all 1,000 credits on the [US $20 monthly Pro plan](https://help.meshy.ai/en/articles/12062933-which-meshy-plan-is-right-for-you-free-vs-pro-vs-premium-vs-ultra) are used. With a new subscription and just one pet the cash outlay is still $20. A pilot of one dog, one cat and one hat consumes an estimated 81 Meshy credits ($1.62 allocated) or $1.90 on Tripo with only walks. Set a hard cap before any live run. A preview that the user rejects may already have incurred a charge.

### API evidence and limits

**Meshy.** [Image to 3D](https://docs.meshy.ai/en/api/v2/image-to-3d) accepts image data. The [rig check](https://docs.meshy.ai/en/api/v2/rigging-check) expects a standing animal with separated legs. [Rigging v2](https://docs.meshy.ai/en/api/v2/rigging) supports `animation_type=quadruped` and rigged GLB output. Built-in walk/run links can be empty. The [animation endpoint](https://docs.meshy.ai/en/api/v2/animation) accepts quadruped clips across animal categories. Verify these candidate IDs against the [live library](https://docs.meshy.ai/en/api/animation-library) before use.

| Pet | Idle | Walk | Sit to evaluate | Tap reaction |
| --- | --- | --- | --- | --- |
| Dog | 1104 | 1107 | 1149, fox sit | 1108, tail wag |
| Cat | 1055 | 1061 | 1149, fox sit | 1059, playful pose |

Check that paws stay planted and that the sitting pose holds naturally. If the shared sit is unsuitable, adapt an original clip to the verified skeleton or reject the upgrade. The [terms](https://www.meshy.ai/terms-of-use) distinguish ownership of paid outputs from the right to redistribute service access and standalone assets. Keep service animations incorporated in their generated models. Confirm the app's distribution rights before rollout. [Non-enterprise content may be used for training](https://help.meshy.ai/en/articles/15724182-is-meshy-safe-and-private-data-and-training-faq). Disclose the actual account policy before consent. [Pro API models expire after three days](https://docs.meshy.ai/en/api/v2/asset-retention).

**Tripo.** The [image endpoint](https://developers.tripo3d.ai/en/docs/generation-image-to-model/standard), [rig check](https://developers.tripo3d.ai/en/docs/animations-rig-check) and [auto rig](https://developers.tripo3d.ai/en/docs/animations-rig) support a pipeline using an explicit `quadruped` rig. [Retargeting](https://developers.tripo3d.ai/en/docs/animations-retarget) lists only `preset:quadruped:walk` for four-legged models. No vendor-supplied idle, sit or reaction is assumed. [API terms](https://developers.tripo3d.ai/en/terms) require prior written authorization for making the generation service available to end users and exclude paid inputs and outputs from training. Keep end-user access disabled without that authorization. [Generated API assets expire after seven days](https://developers.tripo3d.ai/en/blog/asset-retention-policy).

**Live pass criteria.** Use consented full-body dog and cat images with visible legs first. Check four clips and transitions, texture likeness, scale, self-contained GLB, moving anchors, costume deformation, file size, frame rate and whether deletion works. Rotate the generated hat through 360 degrees to inspect the unseen surfaces reconstructed from the photo. Reject flat cutouts and unsuitable geometry. If a provider fails, retain the offline pet and report the specific limitation. No automatic submission to a second provider.

## Verification

Use [Playwright Test](https://playwright.dev/docs/test-configuration) for shared logic, file-backed SQLite tests, [proxy requests](https://playwright.dev/docs/api-testing) and the [Expo web build](https://docs.expo.dev/workflow/web/) of shared UI. Use [Playwright CLI](https://github.com/microsoft/playwright-cli) for browser interaction and [screenshots](https://playwright.dev/docs/test-snapshots) across Chromium, Firefox and WebKit where applicable. Set [outputDir](https://playwright.dev/docs/api/class-testconfig#test-config-output-dir) to `test-screenshots` and [use.screenshot](https://playwright.dev/docs/test-use-options) to `only-on-failure`, with explicit before/after and edge-state captures. Verify the project runner with `npx playwright --version` after setup.

Run the following independently on both installed native builds. Browser tests cannot establish native rendering, camera permission behavior, mobile SQLite recovery or performance.

1. **Fresh install.** Disable all connectivity before the first launch. Run both [M3 creation modes](#m3-low-poly-pets-from-photos) for a dog and a cat. Repeat Quick Create with a short video and change the selected frame. Correct the shape and markings, dress the pet and trigger each animation. Restart offline and confirm the saved appearance and fits. Verify no missing model, font, texture or inference files.
2. **Offline hat.** Approve deferred upload, quit, reopen online and interrupt the response. Verify one provider creation, persist and fit the item, then restart offline. Repeat without consent and after canceling. Both variants must send zero bytes. Simulate a lost provider acknowledgement and require no second paid submission.
3. **Bad input.** Test blur, no pet, an unsupported species and denied access. Check the explanation, retry and manual options and zero paid requests.
4. **Storage and queue faults.** Test migrations, competing workers, retry deadlines, process death at each write boundary, corrupt or partial GLBs, disk full, network timeout, duplicate taps, revoked consent, expired files, deleted records and late results. Check the app and proxy after each restart.
