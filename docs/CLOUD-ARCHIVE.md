# Retired cloud proposal

This is the historical paid-service research from the original plan. The [offline plan](../PLAN.md) supersedes it. These estimates and vendor terms are historical and have not been refreshed. No provider, queue, proxy, billing, upload, or live trial is part of the current release.

## Former milestones

| Stage | Deliverable | What must work before proceeding |
| --- | --- | --- |
| M4 · Durable jobs and mock proxy | Consent, sanitized uploads, local queue, server record of paid steps, usage caps, cancellation, staged downloads and errors | Pass case 2 with a clearly labeled fixture. Inject disconnects, concurrent retries, crashes during submission and expired results. Verify zero vendor traffic. |
| M5 · Live feasibility study | With consent, test real dog and cat photos through each permitted API before integration. Generate a hat from a photo and inspect its shape from multiple angles. | Record actual costs, output size, likeness, rig, motions, anchor drift, fit and speed on both phones. Report any provider that could not be tested. Choose a provider only after reviewing results. |
| M6 · Photographed items | Enable the selected image-to-3D endpoint for items, including offline queue, preview, fitting, deletion and permanent local storage | Repeat case 2 with one real, consented hat. Verify one paid generation in provider records, real geometry from side and rear, correct fit after restart and offline reuse. |
| M7 · Optional personalized pets | Add the validated cloud pet path, preview alongside the template, accept or discard, retain the local fallback | A dog and cat must each pass all four motions, the same wardrobe tests, local reload and performance checks. Keep this path disabled if either species fails. |
| M8 · Release checks | Fresh signed builds, local data migrations, performance tuning and regression tests | All three cases on both physical phones, no network dependency on first launch, storage and queue suites passing, sustained 30 fps or better on a mid-range device with a fully dressed pet. |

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
