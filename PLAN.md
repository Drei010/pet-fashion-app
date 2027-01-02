# FurBihis v1 · Offline pet and accessory creation

**Product decision** · Free for the user, including repeated creations, edits, saved looks and offline reuse. Target iPhone and Android. Keep one local library, with no sign-in, credits, subscription, ads, backend, generation API or first-run download. Never queue photos to send later. The [previous cloud proposal](docs/CLOUD-ARCHIVE.md) is archived.

**User journey** · Take one photo of a pet → review a suggested 3D dog or cat → save it → photograph a collar, dress or other supported item → review its fitted 3D version → wear it, animate and reopen offline. Each photo proposes an editable design. A user can skip the camera and choose either model manually.

**Scope of this revision** · M6 prioritizes Google Play preparation with detailed pet models. The developer handles upload signing. Both photo workflows still need independent real-photo and phone validation. Obtain approval before further milestones or installing software.

## Milestones and acceptance

| Stage | Current state and next deliverable | Gate |
| --- | --- | --- |
| M1 · Native viewer | Bundled Three.js scene, rig, animation, orbit, zoom and frame meter exist. | Check a cold start in airplane mode, suspend and resume on both physical platforms. |
| M2 · Local pets and wardrobe | Original six bodies and 12 embedded pieces remain available. The expanded catalog adds 112 models. | Check both generations of pets, per-item fits, replacement, clearing, deletion and restart. |
| [M3 · Low-poly pets from photos](#m3-low-poly-pets-from-photos) | Quick Create, Detailed Create, six v2 bodies, editable coats and manual selection of 120 breed designs exist. | Keep existing media, shape, markings and save behavior working. Measure likeness and speed on phones. |
| [M4 · Suggest a pet](#m4-suggest-a-pet-from-the-120-designs) | Quick Create ranks similar designs from a photo or video frame and offers three editable choices plus the full picker. | Measure top-three likeness and the correction rate on unseen pets. Keep manual selection available. |
| [M5 · Photograph an item](#m5-photograph-and-fit-an-item) | Create, edit and share fitted variants of 112 designs across five photo categories. | Check actual geometry at every angle, edits, separate fits, reload and removal. Unclear inputs stay editable. |
| [M6 · Native release](docs/ANDROID.md) | Prepare an unsigned Play bundle, validate library upgrades and recovery, then measure the signed builds on phones. | Both physical platforms pass offline, quality, recovery and frame-time checks. Report shortfalls separately. |

At each stop record build and device details, installation and test steps, screenshots, measured results and untested cases. Keep further milestones subject to approval.

## What the app can reuse

- [Breed catalog](src/breeds/catalog.ts) and [breed guide](docs/BREEDS.md) contain 60 dogs and 60 cats. These are 120 distinct skinned designs built from six v2 GLBs with procedural ears, tails, proportions and coats. [Six earlier GLBs](src/scene/models.ts) support existing pets. Do not load all candidates into the scene.
- [Wardrobe](src/wardrobe.ts) contains **124 choices**. The original 12 pieces live inside each rig. [Three.js recipes](src/wearables/index.ts) supply 24 more hats, 16 glasses, 36 collars and neck accessories, and 36 outfits, including 12 dresses and skirts. Each has a [bundled preview](assets/wardrobe/designs.png). Count one design once across sizes and species.
- [Viewer](src/scene/Viewer.tsx) uses +Y up, +Z forward, a skinned `Coat`, and Idle, Walk, Sit and Play. Preserve head, eyes, neck and back anchors. New outfits follow the back joint and match the body profile. They do not simulate cloth. Existing Hoodie, Sailor and Bee keep their original weights.
- The [native media module](modules/fur-media), [analysis](src/create/analyze.ts), [coat painter](src/coat.ts), [shape controls](src/scene/shape.ts), [breed preview](src/breeds/select.ts) and [local store](src/library.ts) already cover capture, basic suggestions, editing, rigging and persistence. Preserve them. Use established libraries for new image and geometry operations. M5 uses the installed Three.js and pngjs libraries, system media pickers and existing grid analysis. No extra vision package is required.

## M3 Low-poly pets from photos

The current editor already helps the user create a stylized pet. It samples colors and estimates proportions, with optional system vision on iOS and user confirmation on either platform. M4 adds shape suggestions to Quick Create. Detailed Create keeps its multi-view estimates and manual picker. Treat inputs as visual references. Neither breed ancestry nor real-world measurements can be established from one image.

### Capture and review

- **Quick Create** accepts one photo or a selected frame from a short video. Suggest a standing, full-body three-quarter view with the face, paws and tail visible. A face-only photo can guide face colors and markings. Let the user choose body proportions when the legs are hidden.
- **Detailed Create** guides the user through front, right, left and top views. Label sides from the pet's perspective with an outline for each shot. Allow capture, import, retake, relabel or skip per view. Keep good shots when another fails. Offer a rear photo for extra detail. A partial set can still produce a preview.
- Photograph one pet without clothing in even light against a simple background. Keep the pose, scale and framing similar. Move around the standing pet and avoid wide-angle distortion. Confirm orientation before applying left and right markings.

| View | What it contributes to the preview |
| --- | --- |
| Front | Head width, ear shape, face markings and chest color |
| Right | Body length, leg proportions, muzzle profile, tail and right-side patches |
| Left | Left-side patches and a second check of the body profile |
| Top | Body width, back markings and how patches meet across the spine |
| Rear (optional) | Tail base, hindquarters and markings hidden from the other angles |

Extra views help with visible proportions and asymmetric markings. [Animal shape research](https://openaccess.thecvf.com/content_cvpr_2018/papers/Zuffi_Lions_and_Tigers_CVPR_2018_paper.pdf) supports fitting a shared shape across views. For M3, use each view for its strongest cues. Keep defaults for unseen areas such as the belly and inner legs. Flag estimates for editing and avoid automatically mirroring a distinctive patch. If poses conflict, let the user pick the better view or skip it.

### Preserve the existing workflow

1. Keep capture permission on demand, local import, a clip of up to ten seconds and review of up to five frames. Process a single downscaled view at a time. Keep crop, manual species, mirrored profiles, missing limbs, partial albums and per-view retakes.
2. Keep the 64 × 64 sample grid, iOS Vision cues where available and manual reference points. Offer the current picker if a mask misses fur, merges two animals, or mistakes the background for a pet.
3. Preserve seven bounded form controls and up to 24 editable markings by region. A breed change with **Keep coat** retains the photo palette and patches. Never mirror a one-sided patch without confirmation.
4. Preserve existing M2 pets and settings. Preview in a draft, save only on confirmation and restore the original on cancellation or failure. Keep template revision, species, shape, breed and item in the per-pet fit identity.

### M3 acceptance checks

Compare Quick Create and Detailed Create for the same dog and cat. Withhold one view, compare the likeness and check a known asymmetric patch and back marking. Exercise the six bodies and form limits during all motions. Verify foot contact, jaw clearance, seams and fit while rotating. Test blurred and conflicting views, missing top shots, denied permissions and source cleanup after a restart.

## M4 Suggest a pet from the 120 designs

**Implemented locally** · [Quick Create and validation results](README.md#offline-shape-suggestions)

1. Run `npm run breeds:index` after changing geometry, rigs or measurements. The [index builder](tools/index-breeds.cjs) uses the standing Three.js meshes and the existing thumbnail renderer. It projects each design from the front, right, left, top and rear, plus five three-quarter angles between 30° and 60°. Portraits use only the head and ears. Cat portraits omit whiskers and include a 7.5° turn in each direction. The Shih Tzu has tied and loose hair projections under one ID. The [bundled index](assets/breed-outlines.json) stores normalized contour edges, dimensions and side profile fill by stable ID.
2. Review one oriented photo or frame, crop it, and confirm species and view. The [matcher](src/create/match.ts) compares same-species, same-view outlines from the 64 × 64 foreground grid. Side profiles use an estimated ear position, muzzle extension and leg-to-torso ratio. Reviewed muzzle and belly references override the estimates. Missing cues drop out of the weighted distance. A profile with hidden legs uses the upper contour without the ground line. Portraits exclude the body and tail. Both require a body choice.
3. A clear new draft previews the closest design with **Keep coat**. Tap either alternative or use **All designs** for search and **Mixed / custom**. A quality warning with a usable outline leaves the three choices unselected on a new blank draft. Without an isolated contour, use manual selection. Existing pets keep their design until the user chooses a replacement or switches species. **Save** is the only action that writes the draft.
4. Rotate, edit shape and paint, try on clothes and check Idle, Walk, Sit and Play. Colors and markings never enter the distance calculation. The ranking suggests visual similarities and makes no ancestry or size claim.

**Open gate** · The synthetic checks measure projection consistency and sensitivity to viewpoint. Measure top-three likeness, abstentions and human corrections on unseen pets before setting a confidence threshold. Pose, foreshortening, long hair and occlusion can dominate silhouette comparisons. If real-photo ranking underperforms, keep guided selection and photo-derived paint and dimensions available with automatic suggestions disabled.

## M5 Photograph and fit an item

**Implemented locally** · [Workflow and verification](README.md#accessories-from-photos)

From the saved pet, open Accessories → From photo. Capture one item on a plain, contrasting surface in even light. Lay a dress flat with its neckline at the top. Photograph the front of a closed collar with the buckle or tag visible. Let the user crop, rotate, select a category, retake, or add a side or back view. An optional detail photo can improve colors and hardware choices.

| Family | Match against the wardrobe | Generate an editable variant |
| --- | --- | --- |
| Collars and neckwear first | Buckle, bell, tag, bow, scarf or bandana. Compare band height, opening and pendant outline. | Change band width, trim, buckle, tag shape, bow size and two or three colors. Fit around the neck, then adjust clearance under the jaw. |
| Dresses next | Compare neckline, waist position, hem width, skirt length and layers with the 12 dress and skirt designs. | Rebuild the bodice, skirt flare, pleats, trim and optional bow around the pet's torso. Stop the hem above the paws. |
| Other outfits | Match straps, body coverage, hood or pockets to a harness, vest, jacket or shirt. | Adjust strap spacing, coverage and colors. Keep the back anchor and inspect shoulders, legs and tail during motion. |
| Hats and glasses | Compare brim and crown profiles or lens contours and bridge spacing. | Fit to head or eye anchors with adjustable brim, frame, lens size and colors. Check ears, whiskers and visibility. |

1. **Identify the family.** Start from the open category and let the user correct it. The [index builder](tools/index-items.cjs) renders 556 references from real meshes, including front hardware, eyeglasses with hidden arms and top-down garment projections at two widths. These projections approximate a flat garment.
2. **Suggest a match.** Mask the reviewed item, find its outer contour and openings, then compare aspect ratio and shape within the family. Keep geometry as the primary signal. Use the sampled palette and pattern as secondary cues. Show up to three editable matches. If confidence is low, offer the entire category and manual controls. A toy, shoe or leash without a compatible attachment stays unsupported.
3. **Build real geometry.** The [item recipe](src/items.ts) exposes bounded dimensions and three material regions. [Mesh builders](src/wearables/index.ts) apply it to the chosen design. Keep original embedded pieces unchanged. Sample solid panels, stripes or dots and apply colors to the corresponding surfaces. Keep hidden sides at editable defaults. Avoid baking backgrounds, shadows, readable name tags or the whole photo into the item.
4. **Review on the pet.** Generate a new mesh only for the chosen candidate. Rotate through 360°, check all four motions and allow move, rotate, scale and reset. A dress has a bodice and a skirt visible from the side and rear. A collar is a continuous band with separate modeled details. Preserve the previous selection until Save. Let users make several items from the same design, name them and reuse them on other pets with independent fits.
5. **Handle limitations.** A photo does not supply exact scale, hidden fasteners, fabric behavior or unseen geometry. Treat the result as a stylized virtual try-on. Never claim a physical clothing size. Use a second view or a manually entered measurement if scale matters. Unsupported silhouettes need new authored templates. Keep cloth physics, arbitrary mesh reconstruction and cloud fallback out of scope.

## Library choices and offline storage

- Reuse the native system pickers, local file APIs and iOS Vision where available. Evaluate [OpenCV mobile packages](https://opencv.org/releases/) for consistent iOS and Android processing. Start with [GrabCut](https://docs.opencv.org/4.x/d7/d1b/group__imgproc__misc.html) initialized by the crop, [contour extraction and matchShapes](https://docs.opencv.org/4.x/d3/dc0/group__imgproc__shape.html), [color clustering](https://docs.opencv.org/4.x/d5/d38/group__core__cluster.html) and [histogram comparison](https://docs.opencv.org/4.x/d6/dc7/group__imgproc__hist.html). Benchmark on real photos before selecting thresholds. These tools provide image operations. The pet and garment dimensions still require design-specific mapping.
- OpenCV is a candidate only. Check the chosen build's [license and notices](https://opencv.org/license/), binary size, native integration, memory and latency before adoption. Obtain approval before adding it. Keep the existing editor, palette sampler and manual selection available without any inference model. Do not require server inference or an OS model that downloads on first use.
- Use Three.js primitives, transforms, geometry utilities and existing rig attachments. Bundle templates, thumbnails, descriptors and fonts with the app. Do not parse every GLB or generate all meshes at launch. Preserve the fixed drawing surface during Accessories transitions.
- Retain the current SQLite snapshot and private coat files. Version 2 of the snapshot stores each saved item with an immutable item ID, label, category, base design ID, recipe revision, bounded dimensions, palette and optional pattern parameters. Equip by item ID. Key adjustments by pet, rig revision, species, body, breed and item instance. Do not key two copies to the same base design. Validate before loading. Upgrade version 1 in memory and commit it atomically on the next successful save. Preserve the exact original keys.
- Keep originals in the system library. Discard temporary media, masks and previews after cancel or save and clean abandoned files on startup. Persist only editable recipes by default. Regenerate missing derived files. Stage, verify and move files before committing database references. A failed write keeps the last good snapshot. Confirm deletion of a shared item, unequip it from affected pets and prune only unreferenced files. A cloud-only image unavailable offline should prompt for a local image or manual setup.

## What costs money

| Expense | Cost and decision |
| --- | --- |
| Creating, fitting, storing, editing, reusing or retrying a pet or item | **$0 per use**. Everything runs locally. No paid endpoint, quota, API key, hosted database or ongoing server bill. Local storage, processor time, battery and electricity are still consumed. |
| Development and testing | Existing development tools and hardware can cover the prototype. Budget human time for template design, native integration, consented reference photos, device testing, maintenance and accessibility. Additional test devices or build hardware cost money if needed. |
| Personal device testing | [Apple Personal Team](https://developer.apple.com/help/account/basics/about-your-developer-account) supports free testing with seven-day provisioning. Android local testing can avoid Play Store publication. [Android developer verification](https://developer.android.com/developer-verification) distinguishes limited sharing and public distribution. Signing, provisioning or initial delivery may need connectivity before offline use. |
| Public stores | [Apple Developer Program](https://developer.apple.com/programs/enroll/) normally costs **US$99 per year**, with eligible waivers and local pricing. [Google Play Console](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) has a **US$25 one-time** registration fee. For new accounts at those rates, both stores total **US$124 in year one**, then **US$99 per year** before local adjustments. These are publisher expenses. Existing memberships may cover them. |

No store publication is required to validate the idea. Keep all app functionality free regardless of distribution channel. Avoid free-tier cloud dependencies that introduce usage caps or stop working in airplane mode.

## Verification and performance

**Proposed release targets** · Measure these on signed release builds with Metro disconnected. Until measured, smooth operation on physical phones remains unverified. Earlier [M3 results](README.md#m3-evidence-and-remaining-checks) included a 27 FPS low on the iOS software simulator. Recheck the expanded wardrobe on hardware.

| Test | Evidence and pass criteria |
| --- | --- |
| First launch offline | On at least one supported physical iPhone and one mid-range Android, disable Wi-Fi and cellular before first launch. Create a dog and cat, add a photographed collar and dress, edit each, save, force-quit and reopen. Capture network activity with connectivity restored too. Require zero app requests for the workflow. |
| Recognition | Pilot with at least 20 dogs, 20 cats, 20 collars and 20 dresses outside the tuning set. Include mixed breeds and difficult lighting. Before showing results, record acceptable catalog matches. Target at least 80% of supported cases in the first three suggestions **per family**. Record abstentions, manual corrections and wrong confident matches separately. Reject unrelated objects gracefully. |
| Fit and motion | Check all 12 rigs plus varied breed extremes, including short muzzles, tall torsos and long ears. Inspect front, sides, back and intermediate motion frames. Test every slot with existing and new pieces, two variants of one item and separate fits on two pets. No detached hardware, severe clipping or camera jumps at default fit. |
| Responsiveness | Use one crop at a time, starting at a 512 px long edge. Run heavy image operations off the UI thread. Compare compact descriptors first and render one draft. Target p95 under 2 seconds from confirmed local crop to preview and under 100 ms from wardrobe tap to visible change over at least 30 trials per device. Record peak memory, installed size and cold start. |
| Sustained rendering | Repeat a 60-second walk, orbit, zoom, Accessories open/close and Play cycle with the heaviest four-slot look after ten minutes of use. Target every one-second interval at or above 30 displayed FPS and p95 frame time at most 33.3 ms. Log device, OS, GPU, build, temperatures if available, draw calls, triangles and frame pacing. Cross-check the in-app loop meter with native frame traces. |
| Recovery and fallback | Exercise denied permissions, bad light, ambiguous crops, cloud-only files, backgrounding, repeated swaps, disk full, process death and damaged caches. Confirm manual completion, bounded memory after repeated swaps, no draft leakage and intact old saves. Reduce render resolution, thumbnail size and analysis detail if needed. Keep manual controls available on an unsupported GPU and report the failed 3D gate. |

For the implemented catalog, [the wardrobe checks](tests/wardrobe.test.cjs) cover geometry, compatibility, storage and disposal. The [README](README.md#expanded-offline-wardrobe) records results and reproduction steps. These checks cannot establish real-photo matching accuracy or physical device frame rate.
