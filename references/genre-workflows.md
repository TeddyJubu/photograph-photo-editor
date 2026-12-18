# Photograph Genre Workflows

Actionable genre playbooks synthesized from the Photograph Knowledge Base (Topic `T-007` professional workflows, `T-003` portraits/skin, `T-006` film/B&W/creative, `T-008` aesthetics) and Photograph's Recipe v2/CLI. Every genre still runs the 10-pass loop in [pass-playbook.md](./pass-playbook.md); this file tells you **where to spend effort, which passes to override or trim, which Looks and masks fit, what the target tonal/colour traits are, which mistakes to avoid, and what ethics/disclosure rules apply**.

## How to read the genre overrides

- **Default pass order:** 0 Triage/Intent → 1 Geometry/Framing/Optics → 2 Foundation Tone → 3 WB/Color Correction → 4 Local Masking/Light/Focus → 5 Cleanup/Retouch → 6 Color Grade/HSL/Looks → 7 Detail/Noise/Sharpening/Finishing → 8 Holistic QA/Series Sync → 9 Sidecar/Export.
- **"Emphasis"** = passes that deserve extra iterations or stricter gates for this genre. **"Trim"** = passes that can be light or skipped *only if* the Pass 0 intent and Pass 8/9 gates are still met.
- Numeric starting ranges are starting points, not universal laws (KB gap T-002: universal slider values for creative grading/skin/mixed light are not established; judge on the image).
- Look IDs in backticks are exact Recipe v2 `look` values; check the Look table in [pass-playbook.md](./pass-playbook.md) for built-in `adj`/family/`fx` before adding manual sliders.
- Mask slot budget is always ≤ 10 including boolean components; spots ≤ 48; `MaskAdj` has 16 fields only (no local vibrance/curve/HSL/grade/look).
- External-only capabilities are flagged explicitly — never pretend Photograph merged brackets, stacked focus, stitched a panorama, reshaped a body, replaced a sky, or signed C2PA.

---

## 1. Portraits & Headshots

**Primary KB entries:** E-040, E-053, E-058–E-078, E-167, E-168, E-207 (plus E-017, E-063/E-064, E-069–E-071, E-082–E-085, E-114, E-116, E-155, E-161).

### Pass emphasis / overrides

| Pass | Emphasis / override |
| --- | --- |
| 0 | **Heavy.** Consent/approval and likeness boundaries (E-082), use class and disclosure (E-083–E-085), gaze/expression intent (E-205, E-207), blemish triage before touching anything (E-058). Decide what must be preserved: pores, freckles, moles, scars, expression lines, body shape. |
| 1 | Eye-line/headroom crop per client aspect; team headshots match eye line, head scale, headroom, background/contrast to reference (E-167) but never equalize complexions. Lens/CA/defringe check at corners. |
| 2 | Set exposure on the face/skin (p50 ~0.45–0.55); protect skin highlights (`highlights` −15..−30); lift shadows gently (+10..+25); keep `contrast` low/moderate; `clarity` 0..+5, `texture` −5..0 on skin. |
| 3 | **Heavy.** Neutral WB first; skin hue plausible (~52° OKLab reference, not a saturation target — E-053); don't use a universal skin RGB/hue (E-040); preserve makeup/lighting colour; mixed light (window/tungsten) planned for Pass 4. |
| 4 | **Heavy.** Subject/skin mask `exposure` +0.1..+0.25 (backlit up to +0.4–0.8), background −0.1..−0.25 + `blur` 20–45 + `clarity` −5..−10; eyes/teeth tiny masks; radial dodge/burn; local skin `temp`/`tint`/`hue`/`saturation` ±3..±15. Keep total slots ≤ 6–8. |
| 5 | **Heavy.** `spots` for transient blemishes/dust with same-plane donors; keep pores/freckles/scars; micro/broad dodge & burn via masks (E-063/E-064); under-eye lift; iris/eye-white/teeth refinements; no Liquify, frequency separation, AI/PortraitPro, generative fill (E-065, E-076, E-079–E-081, E-089 — external-only); blink repair from donor frame external-only (E-169). |
| 6 | Restrained Look or manual grade; protect skin hue/saturation; avoid heavy grain/vignette/halation on faces; HSL orange checks every time (E-033). |
| 7 | `nr` 10–25 (skin texture!), `nrColor` 20–40, `sharpen` 15–30 with `sharpRadius` 0.8–1.1, `sharpDetail` 20–35, `sharpMask` 40–60; creative `sharpen` +10..+30 only on eyes/lashes via tiny mask; vignette −8..−20 soft; grain 0–10 (or Look grain); halation only for backlit rim light. |
| 8 | E-077 natural-finish QC + E-161 naturalness: toggle retouch/masks, inspect 100% and delivery size; team/series sync via `match-vibe` + per-person skin correction; check head scale/headroom (E-167). |
| 9 | Client delivery: sRGB JPEG/PNG per brief, dimensions/aspect; no reshaping without approval; record retouch/disclosure notes (E-082–E-084). |

### Recommended Looks & mask strategies

- **Natural/clean portrait:** `none` or `pacific` (Classic portrait; contrast −8, highlights −22, shadows +16, vibrance +6, sat −10%, grain 12/22/35) at `lookAmt` 50–80; `lookMood` −20..+20.
- **Soft warm:** `apricot` (soft warm, exposure +0.08, temp +6 + Warm family) or `amber` (warm print, temp +14 + Warm family) at 50–75; `goldenhr` for late-sun portraits (highlights −20, shadows +14, bloom/halation 8).
- **Airy/pastel:** `rosewater`, `paper`, `linen` at 50–75 (they lift blacks/exposure and lower saturation; watch skin contrast).
- **Cinematic/editorial:** `tealhour` (teal-orange; protect skin from orange push) or `cyanite` (bleach bypass, sat −52%, contrast +34 — strong; use 30–60) at moderate amounts.
- **Monochrome:** `ashgrove` (soft mono, grain 14), `selenium` (toned B&W, grain 22), `cinder` (punchy, grain 52 — heavy), `noir` (hard, vignette −26, grain 30) at 40–75; check skin tones/skin detail.
- **Vivid/slide:** `marigold` or `saturday` at 40–65 only for stylized fashion/editorial, not colour-critical work.
- **Masks:** `subject` or `skin` (via `auto-mask --kind skin`), `background`, `radial` eyes/dodge-burn, `brush` teeth/eye whites/skin patches, `linear` for window light falloff; boolean `sub`/`int` to keep masks off lips/eyes/hair. Slot budget example: skin (1) + background (1) + eyes (1) + teeth (1) + radial dodge (1) + local skin colour (1) = 6.

### Target tonal & colour traits

- Face/skin midtone `p50` ≈ 0.42–0.58; skin highlights textured (`highlights` negative, `p99` < ~0.95 unless deliberate bright beauty); shadows on face open but not flat.
- Skin hue near the warm orange line (~52° OKLab); chroma moderate and natural (don't push saturation to clip); no green/magenta cast; tint neutral; lips/eyes/teeth natural (teeth not blue-gray, eye whites not brightest).
- Contrast moderate; texture preserved (pores visible at 100%, not plastic); background slightly darker/softer than subject for separation.
- Grain subtle at delivery size; vignette soft, not muddying hair/skin.

### Common mistakes (from the KB)

- "Treating pores and freckles as noise." / "Removing permanent features by default." / "Making edits visible only at extreme zoom." (E-058)
- "Using a universal RGB or hue value for all skin." / "Correcting genuine redness as if it were always a cast." / "Making a global orange adjustment to fix one face." (E-040)
- "Reading the entire frame as if the trace were all skin." / "Using one target saturation for everyone." / "Treating the vectorscope as a measure of skin exposure." (E-053)
- "Using one reference hue for several people." / "Uniforming natural cheek color away." / "Letting the mask spill onto lips or blond hair." (E-066)
- "Making a bright stripe under the eye." / "Forcing identical correction on both eyes." (E-067)
- "Erasing every crease." / "Sampling a smooth cheek for fine eyelid texture." (E-068)
- "Sharpening the entire eye socket." / "Turning the pupil gray." / "Making both eyes equally bright despite directional light." (E-069)
- "Painting white over the sclera." / "Desaturating the tear duct and lids." / "Removing all veins and shading." (E-070)
- "Whitening gums and gaps." / "Making teeth blue-gray." / "Making every tooth the same brightness." (E-071)
- "Using cheek texture on the lip." / "Erasing all vertical lip lines." (E-073)
- "Treating every stray strand as a defect." / "Sampling background color into the hairline." (E-074)
- "Applying a slimming preset by default." / "Checking only the body and missing warped background lines." / "Assuming approval removes disclosure obligations." (E-076)
- "Trusting a preset without checking each face." / "Changing proportions unintentionally." (E-080)
- "Softening wrinkles in an eye-cream result image." / "Digitally lengthening lashes for a mascara effect." / "Assuming a disclaimer cures a misleading visual claim." (E-084)
- "Treating skin blemishes as equivalent to sensor dust." / "Using an AI reconstruction because it looks realistic." / "Assuming disclosure makes a prohibited manipulation acceptable." (E-085)
- "Matching headroom but not head scale." / "Equalizing different complexions." / "Checking files only one at a time." (E-167)
- "Erasing permanent features without approval." / "Repeating the same cloned texture." / "Removing natural cheek or eye-socket shading." (E-168)
- "Reviewing only at high magnification." / "Assuming visible pores prove the face is not over-retouched." (E-077)
- "Grading each frame in isolation." / "Making product changes before confirming what the image must represent." (E-078)
- "Using a donor with a different head angle." / "Masking too much of the face." / "Missing doubled eyeglass frames." (E-169)
- "Applying the same heavy look to every lighting condition." (E-146)

### Ethics & disclosure rules

- **Consent and approval (E-082):** agree in advance on permitted appearance changes and who approves; a publication release is not blanket approval for reshaping; record material changes.
- **Market disclosure (E-083):** for ads/sponsored/commercial model images, check the market. The KB cites Norway's regulator specifying approximately 7% of image area for the standard label (normally upper-left with placement exceptions; guidance includes removing a single pimple) and France's commercial model rule requiring « Photographie retouchée » when software makes the silhouette thinner or thicker. Verify current guidance; a platform crop must not conceal the label.
- **Truthful claims (E-084):** never soften wrinkles/lengthen lashes/whiten teeth to exaggerate a cosmetic product's effect; keep before/after comparable; disclaimers don't cure misleading visuals.
- **Documentary limits (E-085, E-162):** for news/documentary/contest portraits, only permitted tonal/colour corrections; no cosmetic healing, reshaping, or generative changes; disclosure never makes a prohibited edit acceptable.
- **Identity/body:** Photograph cannot reshape (Liquify is external-only E-076); any external reshape needs explicit approval and disclosure.
- **Series/team headshots:** match framing/background/tone, not skin tone (E-167).

---

## 2. Weddings & Events

**Primary KB entries:** E-045, E-164, E-165, E-169, E-170, E-171 (plus E-121, E-126, E-161, E-181, E-184, E-185).

### Pass emphasis / overrides

| Pass | Emphasis / override |
| --- | --- |
| 0 | **Heavy.** Two-pass culling with flags/ratings (E-164); reconcile camera clocks and sort chronologically (E-170); identify priority people/sponsors/moments and deadline set (E-171); check coverage against shot list; keep uncertain unrepeatable frames until coverage is verified. |
| 1 | Consistent crops/aspects within chapters; straighten using true verticals/horizons; watch venue lines/architectural keystone; consistent head scale in formals. |
| 2 | Batch by lighting chapter (prep window light, ceremony, reception tungsten/LED, dance floor); protect dress whites (`highlights` −20..−40, keep lace texture); don't crush black suits (`shadows` +10..+25). |
| 3 | **Heavy per lighting group.** WB for each setup separately; never apply ceremony WB to the dance floor (E-170); mixed light at receptions handled with local masks in Pass 4 (E-039); keep venue ambience (don't fully neutralize warm/cool mood). |
| 4 | Key portraits: subject mask lift for backlit ceremony/exit; background blur for busy receptions (20–45); radial light for dance floor/table pools; local temp/tint for mixed zones; sync mask layout only where subject position matches and verify every frame (E-045, E-157). |
| 5 | Blemish/dust spots on formals/portraits; blink repair from neighbouring donor frame is **external-only** (E-169); don't remove unique moments for technical imperfection (E-170). |
| 6 | Anchor frame per lighting group; finish anchor then `match-vibe` + per-frame WB/exposure checks (E-045, E-165); one consistent look across the gallery, adapting intensity by lighting chapter (e.g., softer ceremony, moodier dance floor). |
| 7 | Batch NR for high-ISO receptions (`nr` 20–40, `nrColor` 30–60), sharpen modest 15–30 with `sharpMask` 40–60, grain subtle; output sharpening per delivery size. |
| 8 | **Heavy.** Review chronological transitions between chapters (E-170), verify every frame individually, check dress/whites, skin across chapters, and that no frame drifts; grid/contact-sheet review for outliers. |
| 9 | Deadline-first delivery: send verified priority set first (E-171), then full gallery by chapter; stable names, sRGB JPEG per gallery/lab spec, no proof watermarks on finals, test delivery downloads (E-183/E-184); back up originals + sidecars (E-126). |

### Recommended Looks & mask strategies

- **Portrait/romantic:** `pacific` at 50–80; `apricot`/`amber` for warm golden portraits; `rosewater`/`linen`/`paper` for airy pastel (watch dress whites/black suits).
- **Golden hour/outdoor ceremony:** `goldenhr` (late sun, bloom/halation 8) at 50–75; `sienna` for earthy venue tones.
- **Evening/reception/dance floor:** `dusk` (tungsten night; Night family exposure −0.6, temp −18, halation 40 — compensate exposure or use 40–65), `lamplight` (blue night, halation 30) at 40–70, `neon` only for neon/party moments at low amounts; `tealhour` for cinematic receptions.
- **B&W set:** `ashgrove` (soft, versatile) or `selenium` (toned) at 50–75; `cinder`/`noir` for high-contrast details.
- **Masks:** subject (backlit ceremony), background blur (busy receptions), radial (dance floor/table), skin/skin colour, linear (window light at prep). Avoid syncing masks blindly across frames; use `match-vibe` for look only, then verify masks per frame.

### Target tonal & colour traits

- Consistent skin/whites across lighting chapters; dress whites retain lace detail (`p99` ≤ ~0.97, `fracClip` limited to speculars/lamps); black suits retain fabric separation (`p01` not crushed).
- Mid-key portraits (`p50` 0.42–0.6); receptions/dance floor may be lower-key (`p50` 0.3–0.45) with controlled noise.
- Warm/cool venue ambience preserved intentionally; mixed light zones balanced without sharp mask seams; no green/magenta cast on skin.
- Noise controlled at high ISO without waxy faces; grain subtle; vignette gentle.

### Common mistakes (from the KB)

- "Retouching during the first pass." / "Choosing for sharpness alone." / "Deleting rejects before checking coverage." (E-164)
- "Leaving second-camera clocks out of sync." / "Removing a unique moment because it is technically imperfect." / "Applying ceremony white balance to the dance floor." (E-170)
- "Finishing the whole gallery before sending priority images." / "Reusing a caption with the wrong speaker name." / "Omitting required sponsor or venue coverage." (E-171)
- "Syncing every setting by default." / "Using an unusual exposure as the anchor frame." / "Comparing individual frames but never reviewing the series together." / "Copying from the wrong active frame." / "Applying identical exposure corrections to changing light." / "Leaving Auto Sync enabled during individual fixes." (E-045)
- "Using a preset instead of correcting color casts." / "Testing on only one frame." / "Expecting different camera profiles to match automatically." (E-165)
- "Using a donor with a different head angle." / "Masking too much of the face." / "Missing doubled eyeglass frames." (E-169)
- "Setting a global compromise that leaves the subject wrong." / "Drawing a sharp boundary through a gradual light transition." (E-039)
- "Assuming a synced mask works on every frame." / "Amplifying a small edge error with a large exposure change." (E-157)
- "Applying the same heavy look to every lighting condition." / "Stacking strong looks without checking the input rendering." (E-146)
- "Batching one intensity across images with very different noise." / "Applying identical strength to every frame regardless of noise." (E-136)
- "Renaming frames after proofs are sent." / "Accepting conflicting instructions from multiple reviewers." / "Overwriting a prior proof without tracking the replacement." (E-183)
- "Confusing pixel dimensions with PPI metadata." / "Leaving proof watermarks on finals." / "Sending a gallery link without testing downloads." (E-184)
- "Assuming a preferred export setting prevents a social platform from recompressing the file." (E-121)
- "Backing up only the Lightroom catalog." / "Keeping every copy on one drive or at one location." / "Never testing restoration." (E-126)

### Ethics & disclosure rules

- **Editorial events (E-171, E-181):** follow the commissioning outlet's rules; no adding/moving/removing scene content for news delivery; verify names/captions; permitted tonal corrections and crops only.
- **Posed portraits/formals:** blink repair from a neighbouring frame is acceptable only for permitted posed portraits with matching pose/gaze/lighting — never for news or when it changes what the scene documents (E-169); still external-only in Photograph.
- **Client approval & privacy (E-183, E-125):** publish restricted proofs with stable IDs; strip GPS/sensitive metadata on public copies; deliver only approved versions.
- **Backups (E-126):** 3 copies, 2 media, 1 offsite; include originals + sidecars/recipes; test restore.

---

## 3. Landscapes, Golden Hour & Blue Hour

**Primary KB entries:** E-016, E-018–E-020, E-091, E-172, E-190, E-191 (plus E-004, E-005, E-024/E-025, E-043/E-044, E-105/E-106/E-107, E-145, E-155, E-162, E-192–E-200, E-203, E-217).

### Pass emphasis / overrides

| Pass | Emphasis / override |
| --- | --- |
| 0 | Intent: natural/atmospheric vs dramatic; time of day (golden hour solar elevation ~−6° to +6°; blue hour ~−8° to −4° — E-190/E-191); decide if foreground/background need separate treatment; note external-only HDR bracket merge/panorama/focus stacking if the scene exceeds one frame. |
| 1 | Level against true horizon (not sloping shoreline), correct lens distortion/vignetting, crop to simplify (remove dead foreground/sky), place horizon/POI deliberately (E-192/E-196–E-200/E-217); check corners for CA/defringe. |
| 2 | **Heavy.** Global exposure for the scene while protecting sky/sun highlights (`highlights` −20..−45); open foreground shadows (+15..+35) only where detail helps; preserve tonal depth (don't lift all shadows equally); high-key mist or low-key dusk deliberate (E-024/E-025, E-145, E-203); `dehaze` only when veiled (E-016). |
| 3 | WB accuracy vs atmosphere (E-189): preserve golden warmth/blue-hour cool (restore 30–50% if neutralized); fix unwanted green/magenta casts; avoid neutralizing dawn/dusk colour (E-172). |
| 4 | **Heavy.** Sky mask (`auto-mask --kind sky --refine`, subtract trees/ridge/rooftops) with `exposure` −0.15..−0.4, `dehaze` +10..+20, `saturation` +5..+15 (auto fixRecipe sky: −0.3/15/+8); linear gradient foreground (`exposure` +0.2..+0.5, `shadows` +10..+30); radial dodge for sun/light pool; `lum` mask for clouds/sky highlights; watch ridge halos at 100% (E-091/E-172). |
| 5 | Spot dust/sensor spots in sky (clone/heal on clean sky donor), small distractions; keep natural elements (don't remove landscape features in documentary/contest work — E-162). |
| 6 | Palette from natural anchors: `goldenhr`/`apricot`/`sienna`/`amber` (warm sun), `nordlys`/`glacier`/`nordic`/`haze` (cool/overcast), `tealhour`/`cyanite` (dramatic), `verde` (foliage), `saturday` (rich sky), `paper`/`linen` (soft matte). HSL blue/aqua/green gentle; avoid cyan sky/oversaturated greens. |
| 7 | `texture`/`clarity` local/gentle; `sharpen` 20–40 with `sharpRadius` 0.9–1.2, `sharpMask` 30–55; NR modest unless night; vignette −8..−18 subtle post-crop; grain 0–10 (or film look); halation only for sunset sun if desired (E-155). |
| 8 | **Heavy.** Check skyline/ridge at 100% for halos, sky/foreground transition believability, natural atmosphere retained, foreground still believable at fit (E-172); compare before/after; series/panorama frames (external stitch E-109) consistency. |
| 9 | Export sRGB JPEG/PNG at high resolution; for print compute effective PPI (E-122); keep original + recipe; disclose any sky replacement/HDR merge/composite (external-only E-021/E-099) per E-162. |

### Recommended Looks & mask strategies

- **Golden hour/warm:** `goldenhr` (highlights −20, shadows +14, temp +5, vibrance +8, bloom/halation 8) at 50–80; `apricot`/`amber` for softer/warm print; `sienna` for terracotta canyons/deserts; `marigold` for saturated slide look.
- **Blue hour/cool:** `nordlys` (crisp cool, temp −8 + Cool family), `glacier` (clean cool, temp −16), `nordic` (muted blue-green), `haze` (soft overcast); `tealhour`/`cyanite` for moody drama; `dusk`/`lamplight` only if city lights dominate (Night family exposure −0.6).
- **Foliage/nature:** `verde` (fresh greens, grain 24), `saturday` (rich colour, HSL blue/green bends; clamp blacks ≥ −12, whites ≤ 20 per fixRecipe note).
- **Soft/minimal:** `paper`, `linen`, `rosewater` for mist/air; `noir`/`ashgrove` for B&W landscapes.
- **Masks:** sky (`--kind sky` + `sub` components for trees/ridge/buildings), linear gradients (sky/foreground/water), radial (sun/light pool), lum mask (clouds/highlights), brush for small spill correction. Example budget: sky (1) + linear foreground (1) + radial light (1) + lum cloud (1) = 4 slots.

### Target tonal & colour traits

- Wide but controlled tonal range: `p01` ≈ 0.02–0.05, `p99` ≈ 0.90–0.97 (sun/clouds may clip small speculars); `p50` ≈ 0.35–0.55 depending key.
- Sky holds texture/colour (not grey after recovery, not cyan); foreground has readable detail without looking HDR-flat; natural depth/haze retained where it conveys distance.
- Golden warmth or blue-hour cool preserved intentionally; complementary warm/cool separation natural; greens believable (not neon); no halos along ridges/skyline.
- Local contrast (`clarity`/`dehaze`) adds form without halos; vignette subtle; grain at most light.

### Common mistakes (from the KB)

- "Using Dehaze as a general-purpose contrast slider on a clear scene." / "Removing atmospheric depth or overlooking blocked shadows." (E-016)
- "Expecting a brightness-based mask to recognize objects." / "Narrowing the mask so much that its falloff becomes visible." (E-018)
- "Making the fade so narrow that it looks like a stripe." / "Darkening trees or buildings just because they extend into the sky." (E-019)
- "Using too little feathering." / "Applying the effect to the wrong side of the ellipse." (E-020)
- "Darkening the sky enough to expose halos along the skyline." / "Missing sky visible between branches or through openings." (E-091)
- "Creating halos along a ridge." / "Lifting all shadows to the same brightness." / "Neutralizing intentional dawn or dusk color." (E-172)
- "Confusing a darker white patch with recovered texture." / "Ignoring a magenta or otherwise discolored transition after reconstruction." (E-004)
- "Opening every shadow equally." / "Judging heavily lifted shadows only in a small preview." (E-005)
- "Forcing every picture to contain pure black and pure white." (E-006)
- "Moving endpoints when only middle-tone separation needs work." (E-012)
- "Boosting noise and fine detail when the larger structures are what need separation." / "Missing halos along strongly backlit edges." (E-013)
- "Using Clarity as a sharpening or focus repair tool." (E-014)
- "Amplifying noise or compression artifacts as if they were texture." / "Stacking strong Texture and Clarity without evaluating their combined effect." (E-015)
- "Pushing exposure until pale subject detail disappears." (E-024)
- "Darkening the whole frame and losing the focal highlight." / "Forcing every dark surface to pure black." (E-025)
- "Applying a lens profile to fix leaning verticals." / "Leveling against a sloping shoreline or receding architectural edge." (E-105/E-107)
- "Making every shadow cyan and every highlight orange." / "Giving both hues equal intensity regardless of subject." (E-043)
- "Forcing unrelated colours into the palette." / "Making adjacent hues equally bright and saturated so the subject blends into the background." (E-044)
- "Forcing every histogram to reach both endpoints." / "Confusing deep shadows with accidental clipping." (E-203)
- "Assuming the window lasts exactly 60 minutes." / "Assuming low sun always produces soft shadow edges." (E-190)
- "Arriving after the sky has gone black." / "Assuming a tripod freezes moving subjects." / "Neutralizing all the cool color in editing." (E-191)
- "Treating a grid intersection as mandatory." / "Cropping away useful context to meet the grid." (E-192)
- "Leaving space without considering its shape or purpose." / "Confusing quiet space with a featureless or clipped background." (E-197)
- "Stripping away everything that gives the subject context." / "Removing real scene elements in documentary work where that would misrepresent the event." (E-199)
- "Choosing a sunset plate for a foreground with hard midday shadows." / "Missing the original sky in water, glass, or between branches." / "Leaving the old sky in reflections." / "Accepting bright halos along a skyline." (E-099, if tempted to replace sky externally)
- "Treating HDR merge and tone mapping as the same operation." / "Applying enough local contrast to create halos or give equally strong detail to every region." (E-023)

### Ethics & disclosure rules

- **Material edits (E-162):** sky replacement (E-099), generative expand (E-158), composite additions, or other material changes are external-only and must be plainly disclosed; disclosure never overrides contest/publication rules.
- **HDR merge/panorama/focus stacking (E-021/E-022/E-108/E-109):** external-only; if a contest/outlet restricts composites/merges, follow its current rules and keep originals/brackets.
- **Documentary/contest landscapes:** don't remove real scene elements that change what the scene represents (E-199, E-162); keep originals and edit record.
- **Provenance/backup:** C2PA external-only (E-163); 3-2-1 backup of originals + sidecars (E-126).

---

## 4. Street, Urban & Night / Neon

**Primary KB entries:** E-025, E-039, E-116, E-117, E-155, E-191 (plus E-017/E-018/E-019/E-020, E-029/E-038, E-041/E-043, E-140/E-141, E-146–E-148, E-154, E-161, E-162, E-204, E-206).

### Pass emphasis / overrides

| Pass | Emphasis / override |
| --- | --- |
| 0 | Decide low-key intent (E-025) and story/decisive moment (E-204, E-206); note mixed illuminants (sodium, tungsten, neon, LED) for Pass 3/4; documentary limits if street used as record (E-085/E-162); check capability (no generative removal — E-089). |
| 1 | Level/crop decisively; moderate perspective correction for architecture (keep dynamic tilt if intentional); crop distractions; check verticals/keystones; remove CA/defringe on neon/sign edges (E-118/E-119). |
| 2 | **Heavy.** Low-key exposure for mood while protecting lamps/signs (`highlights` −25..−60); keep shadows deep but not crushed (`blacks` moderate, `shadows` only where detail matters); avoid lifting shadows into noise; `contrast` moderate (E-025). |
| 3 | **Heavy.** Global WB for the key light/subject; mixed lighting zones corrected locally in Pass 4 (E-039); preserve sodium orange/neon colours as scene content; don't neutralize all cool blue-hour ambience (E-191); fix green/magenta casts on skin. |
| 4 | Light-pool masks: radial/linear for street lamps and shop light (`exposure` ±0.1..±0.3, `temp`/`tint` for zone); `lum` mask for highlights/shadows; subject mask for backlit figures (+0.2..+0.5); sky mask for blue-hour sky; color mask for neon signs/object recolour (`hue`/`saturation` local); background `blur` 20–45 for busy streets. |
| 5 | Spot/clone small distractions (litter, small sensor dust) only where clean donor exists; no generative removal (external-only E-089); for documentary/news keep scene content intact; blemishes on portraits as portraits. |
| 6 | **Heavy.** Night Looks: `lamplight` (blue night; Night family exposure −0.6, temp −2, grain 34, halation 30, bloom 8 — use `lookAmt` 40–70 and compensate exposure), `neon` (contrast +22, blacks −14, vibrance +14, HSL, halation 35, bloom 14, glow 4, vignette −16), `sodium` (highlights −22, blacks −10, halation 25, bloom 10, vignette −20), `dusk` (temp −18, tint +6, halation 40 — tungsten night); urban cinematic `tealhour`/`cyanite`; B&W street `noir`/`cinder`/`ashgrove`. Avoid stacking Look `fx` with manual halation/bloom/grain. |
| 7 | **Heavy.** NR first: `nr` 30–50, `nrColor` 50–70 for high ISO/night (auto fixRecipe night: 35/50); compare hair/skin/sign edges at 100%; sharpen modest `sharpen` 15–25, `sharpRadius` 0.8–1.1, `sharpDetail` 15–30, `sharpMask` 50–70 to protect noise/sky; `halation` 10–30 + `bloom` 5–15 only around real bright sources (E-155); grain 10–25 at delivery size; vignette −10..−25 subtle. |
| 8 | **Heavy.** Check naturalness of neon glow/halation, skin colour under mixed light, noise vs detail, documentary integrity (no removed people/objects that change events), before/after honesty (E-161/E-162). |
| 9 | Export sRGB JPEG for social/web (or PNG for print/large); verify actual upload compression; metadata/privacy (GPS stripped; E-125); disclose any material composite/removal (external-only). |

### Recommended Looks & mask strategies

- **Night city/neon:** `neon` (50–75), `sodium` (45–70), `lamplight` (40–70), `dusk` (40–65). Watch Night family's built-in `exposure −0.6` / `blacks −8`; raise global `exposure` or lower `lookAmt` if too dark.
- **Blue hour/urban cinematic:** `tealhour` (50–75), `cyanite` (35–60), `nordlys`/`glacier` at low amounts for clean cool.
- **B&W street:** `noir` (50–80; hard, vignette −26), `cinder` (40–70; grain 52), `ashgrove` (50–75; softer).
- **Warm street/lamps:** `sienna`/`amber`/`goldenhr` at 40–65; `postcard`/`peelapart` only for nostalgic creative work.
- **Masks:** radial/linear light pools, `lum` masks for highlights/shadows, `color` mask for neon/object colour, subject mask for backlit figures, sky mask for blue-hour sky, local `temp`/`tint` for mixed illuminants. Example: subject (1) + lamp radial (1) + sign color (1) + sky (1) = 4 slots.

### Target tonal & colour traits

- Low-key/moody: `p50` ≈ 0.15–0.35 deliberate; `p99` ≈ 0.85–0.98 (small lamp/specular clipping acceptable); `p01` ≈ 0.01–0.03 (deep but not crushed); highlights roll off with halation/bloom around real sources.
- Mixed colour contrast preserved (warm sodium/tungsten vs cool sky/neon); skin under mixed light plausible; no muddy green/magenta cast on faces; chroma moderate–high in neon signs, controlled elsewhere.
- Noise controlled without waxy surfaces or lost signs; sharpness modest; grain/halation subtle and source-linked.

### Common mistakes (from the KB)

- "Darkening the whole frame and losing the focal highlight." / "Forcing every dark surface to pure black." (E-025)
- "Setting a global compromise that leaves the subject wrong." / "Drawing a sharp boundary through a gradual light transition." / "Expecting white balance to restore clipped channels or colour information the light never revealed." (E-039)
- "Smoothing until surface texture disappears." / "Using strong sharpening to undo the softness and bringing the noise back." (E-116)
- "Treating colored edge fringes as random noise." / "Removing small legitimate color accents along with speckles." (E-117)
- "Applying a uniform orange glow." / "Using broad bloom as a substitute for a localized halo." / "Adding the same strength to diffuse and specular highlights." (E-155)
- "Arriving after the sky has gone black." / "Assuming a tripod freezes moving subjects." / "Neutralizing all the cool color in editing." (E-191)
- "Drawing obvious streaks with a hard or full-strength stroke." / "Brightening shadows in a way that contradicts the scene's light direction." (E-017)
- "Using both wheels at high saturation by default." / "Allowing a midtone tint to overwhelm skin." (E-041)
- "Making every shadow cyan and every highlight orange." / "Pushing skin orange to fit the palette." (E-043)
- "Stacking strong conventional denoise on top of AI denoise without checking texture." / "Batching one intensity across images with very different noise." / "Judging only smooth patches." / "Applying identical strength to every frame regardless of noise." (E-136)
- "Judging grain only at 100%." / "Making grain compete with skin or fine fabric." / "Mistaking colored sensor noise for added film grain." (E-147)
- "Applying an opaque orange stripe." / "Using the identical shape on consecutive images." / "Confusing a leak with highlight-triggered halation." (E-154)
- "Picking Motion Blur for general softness." (E-133)
- "Choosing a streak direction inconsistent with the action." / "Blurring the sharp anchor as heavily as the moving area." (E-153)
- "Using burst rate instead of anticipation." / "Choosing the sharpest frame without checking the gesture or relationships." (E-204)
- "Applying cosmetic or content edits to news images." (E-181)
- "Using strong tonal adjustments to remove relevant information without altering objects." / "Describing a composite only as 'enhanced'." (E-162)
- "Applying the same heavy look to every lighting condition." / "Stacking strong looks without checking the input rendering." (E-146)
- "Using an AI reconstruction because it looks realistic." / "Assuming disclosure makes a prohibited manipulation acceptable." (E-085)

### Ethics & disclosure rules

- **Documentary/street (E-085, E-162):** don't add, move, or remove scene content where the photo is used as a record; strong tonal edits that erase relevant information are also material changes; keep originals and separate creative versions.
- **No generative removal in Photograph:** Content-Aware/Remove/Generative Fill are external-only (E-086–E-089); if used for a permitted creative deliverable, disclose it; if prohibited by outlet/contest, don't.
- **Privacy (E-125):** strip GPS and sensitive metadata on public exports (Photograph strips GPS by default; `--no-exif` removes EXIF).
- **Creative night Looks:** fine for personal/creative/editorial illustration; for news/editorial follow outlet rules on colour/tonal manipulation.
- **Backups/provenance:** keep originals + sidecars; C2PA external-only (E-163).

---

## 5. Product & E-Commerce

**Primary KB entries:** E-030, E-048, E-173–E-175 (plus E-028, E-031/E-032/E-052, E-034/E-035, E-037, E-089, E-112, E-121/E-122/E-123/E-124, E-162).

### Pass emphasis / overrides

| Pass | Emphasis / override |
| --- | --- |
| 0 | **Heavy.** Record channel rules (background, framing, overlays, format, dimensions, file size) — verify current rules for the listing's region/category (KB cites Amazon's public seller guide: product fills at least 85% of frame; Google Merchant Center announces 500×500 px minimum from Jan 31, 2027, recommends ~1500×1500+). Identify SKU/variant/view; colour accuracy is the protected element; decide if white-background isolation is needed (external-only E-173) and whether multi-pass lighting composite is needed (external-only E-112). |
| 1 | Square/vertical/channel aspect; straighten and correct perspective (product edges parallel, no keystone); minimal lens distortion; crop to channel framing/percentage (85% fill rule is an external check; crop via `geo.crop`); check label edges. |
| 2 | Set product midtone; protect label/packaging highlights (`highlights` −20..−40); set whites/blacks to represent background/white packaging without clipping the product (E-173: don't make product white by clipping whole image); avoid contrast pushes that clip brand colours. |
| 3 | **Heavy.** Neutral target/grey card under product lighting (E-030); `temp`/`tint` neutral; no warm/cool creative cast; verify neutrals and brand colours; chart profiling/camera profiles external-only (E-031/E-032/E-052); mixed light (softbox vs room) corrected locally. |
| 4 | Minimal, restrained masks: `object` (via `--point u,v`) or `subject` for subtle exposure/clarity; background mask only for separation (no background replacement in Photograph — E-173 external-only); brush mask to protect label/logo/white packaging; color mask for correcting one product colour range (E-035) only if faithful to reference. |
| 5 | **Heavy but conservative.** `spots` clone/heal dust/scratches/seams/threads on same-material donor; preserve product finish, texture, colour, label text; never invent label text or alter apparent finish (E-112/E-173); no generative edits. |
| 6 | **Mostly none.** Colour accuracy over style: `look: "none"` preferred; low-amount `glacier`/`nordlys` (30–50) only for clean cool e-commerce style; no film looks, leaks, heavy grain, heavy vignette, teal-orange, or HSL hue shifts that change product colour; gentle `vibrance` or HSL only to match reference under consistent light (E-174). |
| 7 | Clean detail: `nr` 10–20, `nrColor` 15–30; `sharpen` 20–35, `sharpRadius` 0.8–1.0, `sharpDetail` 20–35, `sharpMask` 30–50 (label edges crisp, no halos); no grain, halation, leak, dust, tilt/motion; vignette 0 (clean catalogue) or very subtle for lifestyle only. |
| 8 | Check SKU/variant/colour fidelity, label legibility, background cleanliness, edges at 100%, and listing-role fit (main vs detail/scale/lifestyle). Compare with product/approved reference under consistent light (E-174). |
| 9 | **Heavy.** Export per channel/SKU/variant/view: sRGB JPEG/PNG, channel dimensions/long edge, q 90–95, `--no-frame`, no text/frame, verify dimensions/file size/prohibited elements/correct variant/listing preview (E-175); naming convention; keep masters/originals; promise only what sRGB delivery can guarantee (screens vary — E-174). |

### Recommended Looks & mask strategies

- **Preferred:** `none` with accurate `temp`/`tint` and restrained `contrast`/`clarity`/`vibrance`.
- **Clean cool e-commerce:** `glacier` (temp −16, highlights −10, exposure +0.05) or `nordlys` (temp −8, crisp cool) at `lookAmt` 25–45 — only if brand/channel accepts a cool style; never on colour-critical SKU reference images.
- **Warm/lifestyle only:** `apricot`/`amber` at 30–50 for secondary lifestyle images, not main product images.
- **Avoid:** mono Looks unless brand is monochrome, `cinder`/`noir`/`neon`/`sodium`/`dusk`/`lamplight`/`crossbath`/`peelapart`/`postcard`, heavy grain/vignette/halation/leak.
- **Masks:** `object`/`subject` for subtle separation; brush protect label/logo; `color` mask + `MaskAdj.hue`/`saturation` for one colour range correction; background replacement/white isolation is **external-only** (E-173).

### Target tonal & colour traits

- Neutrals neutral (`temp`/`tint` ≈ 0; `inspect` neutral near balanced, `mean` channels balanced); no warm/cool cast on white/grey packaging.
- Product midtone `p50` ≈ 0.45–0.65 depending background; whites keep texture/detail (`p99` ≤ ~0.97 except intentional pure-white background, which requires external isolation); blacks show shape (no crushed edges).
- Chroma matches approved product reference; no clipped brand colours; label edges sharp, no sharpening halos; background clean/even; no grain/halation/leak.
- Framing per channel (e.g., Amazon main image product ≥85% fill — verify current); aspect/dimensions per channel.

### Common mistakes (from the KB)

- "Sampling a specular highlight, tinted wall or brightened paper." / "Assuming every grey exposure card is suitable for colour measurement." / "Using a target frame lit differently from the subject." (E-030)
- "Sampling a clipped white patch." / "Using a chart shot under different light." / "Promising identical color on every customer screen." (E-174)
- "Making the product white by clipping the whole image." / "Leaving halos or cutting off fine details." / "Checking only one background pixel." (E-173)
- "Using the wrong product variant." / "Reusing a promotional alternate as a regulated main image." / "Assuming one platform's size guidance applies everywhere." (E-175)
- "Using a global hue change for a single object." / "Missing coloured reflections on nearby surfaces." / "Leaving hard mask edges on soft or translucent boundaries." (E-035)
- "Sampling an atypical highlight." / "Narrowing the range so much that the edit looks patchy." / "Confusing a colour selection with an object selection." (E-034)
- "Stacking both controls aggressively." / "Treating Vibrance as a perfect skin mask." / "Trying to solve low tonal contrast with saturation alone." (E-037)
- "Accepting invented letters, reflections, or architectural details." / "Assuming a plausible fill is evidence of what was behind the removed object." (E-089)
- "Moving the product between passes." / "Pasting in a label pass that interrupts believable reflections." / "Inventing label text or altering the product's apparent finish." (E-112)
- "Applying a second correction without checking what the file already received." (E-105)
- "Repeatedly resaving a JPEG to make revisions." / "Treating quality numbers as equivalent across applications." (E-127)
- "Using the wrong product variant." (repeated for emphasis, E-175)
- "Assigning the destination profile instead of converting." / "Removing the embedded profile." (E-048)
- "Assuming every TIFF compression option is lossless." (E-128, if lab requests TIFF)
- "Applying the same heavy look to every lighting condition." / "Stacking strong looks without checking the input rendering." (E-146)
- "Judging grain only at 100%." / "Making grain compete with skin or fine fabric." (E-147)
- "Sharpening the whole subject instead of the intended features." / "Leaving a visible transition at the mask boundary." (E-114)
- "Using the wrong product variant." (E-175)

### Ethics & disclosure rules

- **Faithful representation:** product colour, texture, label text, and finish must match the actual product; no invented label text/generative changes (E-112, E-089, E-162).
- **Cosmetic/appearance claims (E-084):** don't retouch the advertised feature (whitening teeth/smoothing wrinkles/lengthening lashes) to exaggerate product performance; keep before/after comparable.
- **Composites/generative (E-162):** white-background isolation, sky/scene replacement, multi-pass composites, or generative fills are external-only and must be disclosed where material; follow channel rules (E-175).
- **Marketplace rules (E-175):** verify current rules for region/category/seller account; KB gap T-007 notes marketplace rules are illustrated with Amazon/Google and exceptions were not exhaustively verified.
- **Colour management (E-048):** deliver sRGB unless destination specifies another profile; Photograph cannot embed Adobe RGB/P3/ICC — external conversion required; don't promise identical colour on every customer screen (E-174).
- **Backups/provenance:** keep originals + sidecars; C2PA external-only (E-163).

---

## 6. Food Photography

**Primary KB entries:** E-176 (plus E-058, E-060/E-061, E-084, E-098/E-099/E-112, E-146–E-149, E-162, E-189).

### Pass emphasis / overrides

| Pass | Emphasis / override |
| --- | --- |
| 0 | Confirm actual serving/menu/recipe; get approval before changing ingredients, portions, or garnishes (E-176); decide styling/mood (natural vs warm editorial) and destination (menu/print/social); note any composite/generative additions are external-only and need disclosure. |
| 1 | Crop to hero the dish; level plate/table lines; perspective correction gentle (don't distort plate shape); remove dead space/table clutter; keep composition appetizing (leading lines/sauce drizzle). |
| 2 | Set dish midtone (`p50` 0.45–0.6); protect plate whites and sauce highlights (`highlights` −15..−30); lift shadows gently to show texture (+10..+20); moderate contrast; avoid crushing dark table/background. |
| 3 | Neutral starting WB (grey card if possible), then restore intentional warmth (E-176/E-189); don't overwarm plate whites to make food look richer; fix green/magenta casts on herbs/plate; preserve natural ingredient colours. |
| 4 | **Heavy.** Dish/hero mask (`subject`/`object` or radial) with `texture` +5..+15, `clarity` +5..+10, `highlights` −10..−25, `exposure` +0.05..+0.2; background/table mask `exposure` −0.1..−0.3, `blur` 20–50, `clarity` −5..−10; radial light on hero ingredient; brush for steam/glass/plate whites protection; local `saturation` +5..+15 on greens/reds only if faithful. Avoid global harsh clarity. |
| 5 | **Heavy but faithful.** `spots` clone/heal crumbs, stains, set marks, stray herbs on plate/table with same-surface donors; preserve texture (crust, seeds, grill marks, sauce sheen); never retouch away texture or change what is being sold; no generative/garnish invention (E-176). |
| 6 | Restrained food Looks: `none` for menu accuracy; `apricot` (soft warm), `amber` (warm print), `goldenhr` (late sun), `sienna` (terracotta/rustic) at `lookAmt` 40–70; gentle HSL orange/yellow/green/red; avoid cyan/teal/neon/nordic/heavy film; no oversaturated neon greens or orange skin-like cast. |
| 7 | `nr` 10–20 (keep texture), `nrColor` 15–30; `sharpen` 15–30, `sharpRadius` 0.8–1.1, `sharpDetail` 20–35, `sharpMask` 40–60; subtle `diffuse` 5–10 optional for soft highlights; no heavy grain/leak/halation; vignette 0..−12 gentle; check at menu/print/screen size (E-176). |
| 8 | Check appetizing cues + ingredient realism: colour plausible, whites not yellow, texture visible, no plastic sheen, steam/glass believable; compare to actual dish; before/after honesty. |
| 9 | Export per destination (menu print/social/web), sRGB; check plate whites/key ingredient colours at delivery size; disclose any external composite/generative additions; keep originals. |

### Recommended Looks & mask strategies

- **Preferred:** `none` (menu/accuracy) or `apricot`/`amber` at 40–70 for soft warmth; `goldenhr` at 40–65 for late-sun/rustic; `sienna` at 40–65 for terracotta/earthy scenes; `paper`/`rosewater` at 30–50 only for airy café/lifestyle.
- **Avoid:** `neon`, `sodium`, `lamplight`, `dusk`, `cyanite`, `tealhour`, `nordlys`/`glacier` (unless cold drinks/ice), heavy `cinder`/`noir` (unless B&W editorial), `crossbath`/`peelapart`/`postcard` (distorts food colour).
- **Masks:** dish/hero mask (`subject`/`object` or radial), background/table mask, radial hero light, brush for steam/glass/plate whites, color mask for a single ingredient correction (careful; E-035). Example: dish (1) + background (1) + radial hero (1) = 3 slots.

### Target tonal & colour traits

- Warm-neutral WB: plate whites neutral-to-slightly-warm (not yellow); `temp` modest positive or 0; `tint` neutral (no green on herbs/plate); chroma moderate–high for fresh greens/reds/yolks, natural for sauces/browns.
- `p50` ≈ 0.45–0.6; highlights on plate/sauce/glass not clipped (`p99` ≤ ~0.95 unless specular glints); shadows show texture in dark table/grill marks without blocked noise.
- Texture visible (crust, seeds, herbs, sauce sheen); background softer/darker than dish; no global harsh clarity; no grain/vignette muddiness.

### Common mistakes (from the KB)

- "Overwarming whites to make the dish look richer." / "Applying harsh clarity to the entire plate." / "Retouching away texture or changing what is being sold." (E-176)
- "Using one oversized stroke for a group of spots." / "Trying to repair a failed dab by repeatedly painting over it." / "Sampling across a hard edge." (E-059)
- "Sampling texture from a different plane or scale." / "Reusing one donor repeatedly." / "Copying from a different lighting zone." (E-060)
- "Reusing the same sample until a pattern becomes obvious." / "Using a soft brush to reconstruct a sharp contour." (E-061)
- "Treating pores and freckles as noise." / "Making edits visible only at extreme zoom." (E-058, general cleanup discipline)
- "Sharpening a deliberately diffused makeup edge." / "Erasing shimmer as if it were noise." (E-072, analogous for glossy sauces/glass)
- "Using Clarity as a sharpening or focus repair tool." / "Applying a strong global setting when only one area needs definition." (E-014)
- "Amplifying noise or compression artifacts as if they were texture." / "Stacking strong Texture and Clarity without evaluating their combined effect." (E-015)
- "Smoothing until surface texture disappears." / "Using strong sharpening to undo the softness and bringing the noise back." (E-116)
- "Judging grain only at 100%." / "Making grain compete with skin or fine fabric." (E-147)
- "Applying the same heavy look to every lighting condition." / "Stacking strong looks without checking the input rendering." (E-146)
- "Softening wrinkles in an eye-cream result image." / "Digitally lengthening lashes for a mascara effect." / "Assuming a disclaimer cures a misleading visual claim." (E-084)
- "Accepting invented letters, reflections, or architectural details." / "Assuming a plausible fill is evidence of what was behind the removed object." (E-089)
- "Pasting in a label pass that interrupts believable reflections." / "Inventing label text or altering the product's apparent finish." (E-112)
- "Using a universal chart such as 'blue means calm'." (E-202, if grading by fixed mood rules)

### Ethics & disclosure rules

- **Truthful food representation (E-176, E-084):** match the actual serving in commercial/menu work; obtain approval before changing ingredients, portions, or garnishes; don't retouch away texture or change what is being sold; no fabricated steam/ingredients via generative tools without approval and disclosure.
- **Composites/generative (E-162):** multi-pass food styling composites (E-112), generative fills (E-089), or donor replacements are external-only and must be disclosed where material; follow client/outlet rules.
- **Colour/claims:** don't overwarm or oversaturate to imply a product/ingredient quality that isn't there; keep before/after comparable (E-084).
- **Delivery:** sRGB export per destination; keep originals + sidecar; backup (E-126).

---

## 7. Architecture & Real Estate

**Primary KB entries:** E-105, E-106, E-110, E-111, E-178, E-179 (plus E-021/E-022, E-091, E-105/E-106/E-107, E-162, E-172, E-175, E-184; KB gap T-007 notes local listing-service rules on virtual twilight/disclosure were not verified market by market).

### Pass emphasis / overrides

| Pass | Emphasis / override |
| --- | --- |
| 0 | **Heavy.** Read listing/MLS/client rules and disclosure requirements for virtual twilight/alterations (E-179; verify local rules — KB gap). Classify single-frame vs multi-exposure: flash/ambient blending (E-110), window pull from matched exposure (E-111), window pull + flash/ambient (E-178), HDR bracket merge (E-021), manual bracket blend (E-022), twilight exterior blending/virtual twilight (E-179) are **external-only multi-frame/compositing steps** — agree on them or state the single-frame limit. Protect truth of permanent features/view. |
| 1 | **Heavy.** Manual lens correction `lensDist`/`lensVig`/`ca`/`defringeP`/`defringeG` (no lens-profile DB — E-105 partial); correct converging verticals/horizontals with `geo.perspV`/`perspH` (start ±5..±25; don't over-stretch rooms/furniture/people — E-106); crop **after** transform; level using true verticals/horizontals, not sloped furniture; check edge stretching and resolution after crop. |
| 2 | Balance interior exposure vs windows: protect window highlights (`highlights` −30..−60) and open interior shadows (`shadows` +15..+35) without HDR flattening; set whites/blacks for wall brightness; avoid over-brightening small rooms artificially (E-106). |
| 3 | WB for dominant interior light; neutral walls/furniture (avoid yellow/green/magenta cast); mixed light (tungsten interior + daylight windows) planned for local Pass 4 correction (E-039); for exteriors preserve twilight cool/warm balance (E-191). |
| 4 | **Heavy (single-frame limits).** Sky mask (`--kind sky`, subtract roofline/trees) with `exposure` −0.2..−0.5, `dehaze` +10..+25, `saturation` +5..+10 — watch roofline halos; window brush/radial/linear mask for local `highlights` −30..−60 + `exposure` −0.2..−0.4 to pull single-frame window view (if clipped → external bracket blend); lamp masks `temp`/`tint` to fix warm/cool mixed cast; linear/radial gradients for floor/wall light; foreground/room sculpting. **External-only:** E-110/E-111/E-178 window pull + flash/ambient blending, E-179 twilight exterior blending/virtual twilight, E-021/E-022 HDR/bracket blends. |
| 5 | Spot dust/scratches/sensor spots/outlet distractions (clone/heal with matching wall/floor donor); remove only transient non-material items and only if listing/client rules allow; never alter permanent features or view (E-179, E-162). |
| 6 | Clean, restrained Looks: `none` or low-amount `nordlys`/`glacier`/`nordic`/`haze` (30–60) for crisp/cool real-estate style; `amber`/`goldenhr` low (30–50) only for twilight/lifestyle; avoid heavy grain, leaks, halation, teal-orange, `cinder`/`noir`/`neon`; keep whites neutral, HSL minimal. |
| 7 | `lensVig` correction first, then optional creative vignette 0..−10; `nr` 15–30, `nrColor` 30–50 for interiors/high ISO; `sharpen` 20–35, `sharpRadius` 0.8–1.1, `sharpDetail` 20–35, `sharpMask` 30–55; no grain/leak/halation/dust; check perspective-corrected edges and noise amplification in corners (E-105). |
| 8 | **Heavy.** Verify verticals/horizontals, room proportions, edge stretching, window brightness plausibility (daylight window still reads as light source — E-111/E-178), roofline/skyline halos, no pasted-poster look; confirm honest disclosure of virtual twilight/alterations; compare with original/source frames. |
| 9 | Export sRGB JPEG/PNG per listing/MLS/client spec (dimensions/long edge, q, no watermark/frame, `--no-frame`); metadata privacy (GPS stripped; E-125); keep original + disclosed derivative labeled (e.g., virtual twilight), archive source frames; deliver verified files (E-184). |

### Recommended Looks & mask strategies

- **Preferred clean real-estate:** `none`; `nordlys` (crisp cool, temp −8) / `glacier` (clean cool, temp −16) / `nordic` (muted blue-green) / `haze` (soft cool) at `lookAmt` 25–55; adjust `temp` globally for neutral walls.
- **Twilight/warm lifestyle:** `goldenhr`/`amber`/`sienna` at 30–50 only when scene warmth is real (sunset/twilight); avoid `dusk`/`lamplight`/`neon` unless city night exterior (Night family exposure −0.6; compensate).
- **Avoid:** `crossbath`, `peelapart`, `postcard`, `cyanite`, `tealhour`, `cinder`, `noir`, `neon`, `sodium`, heavy grain/leak/halation.
- **Masks:** sky (roofline subtract), linear gradients (ceiling/floor/wall), brush/radial/linear window mask, lamp zone `temp`/`tint`, `lum` mask for window highlights, background/foreground gradients. Example budget: sky (1) + window (1) + lamp temp (1) + interior gradient (1) = 4 slots.

### Target tonal & colour traits

- Verticals/horizontals truly parallel (or deliberately natural); room proportions believable, no stretched furniture/people; corners even (`lensVig` corrected) and sharp.
- Interior `p50` ≈ 0.42–0.6; windows hold view detail or read as plausible bright source (`p99` ≤ ~0.95 where view matters; small lamps/speculars may clip); shadows open with texture, not noisy.
- Walls/furniture neutral grey/white (no yellow/green/magenta cast); `temp` near neutral with slight warmth allowed for mood; chroma restrained; sky natural blue/twilight (not grey/cyan), no halo along roofline/trees.
- No heavy grain/vignette; sharpening clean on architectural lines/labels.

### Common mistakes (from the KB)

- "Applying a second correction without checking what the file already received." / "Using a lens profile to fix leaning verticals." / "Using a similar-looking but incorrect profile." / "Trying to fix converging verticals with distortion correction alone." (E-105)
- "Using a genuinely sloped edge as a vertical reference." / "Correcting convergence so strongly that furnishings or people stretch." / "Drawing guides on the wrong lines." / "Stretching a small room to look larger." / "Cropping before checking the transform." (E-106)
- "Changing framing between exposures." / "Assuming Luminosity mode removes every mixed-light cast or flash artifact." (E-110)
- "Darkening the view until the panes look like pasted-in posters." / "Letting the outdoor layer spill over trim, reflections, or blinds." (E-111)
- "Leaving a hard halo around the trim." / "Darkening the view until it looks pasted in." / "Masking spill onto curtains or furniture." (E-178)
- "Making window light unnaturally orange." / "Creating a halo around the roofline." / "Sending a virtual dusk file as if it were captured at dusk." (E-179)
- "Darkening the sky enough to expose halos along the skyline." / "Missing sky visible between branches or through openings." (E-091)
- "Creating halos along a ridge." / "Lifting all shadows to the same brightness." / "Neutralizing intentional dawn or dusk color." (E-172)
- "Setting a global compromise that leaves the subject wrong." / "Drawing a sharp boundary through a gradual light transition." / "Expecting white balance to restore clipped channels or colour information the light never revealed." (E-039)
- "Using a hard digital mask on a soft lighting transition." / "Lifting shadows until noise dominates." (E-140)
- "Leaving a dark line at a horizon." / "Burning every corner by habit." / "Expecting a featureless clipped highlight to regain texture." (E-141)
- "Confusing a golden rectangle with subject placement on a spiral." / "Rotating and resizing overlays until some detail happens to fit." (E-217)
- "Applying the same heavy look to every lighting condition." / "Stacking strong looks without checking the input rendering." (E-146)
- "Sharpening noisy shadows along with real edges." / "Stacking strong camera and editor sharpening." (E-113)
- "Using a large radius for small details." (E-132)
- "Assigning the destination profile instead of converting." / "Removing the embedded profile." (E-048)
- "Assuming a website preserves embedded credits." / "Checking the catalog metadata instead of the exported file." (E-125)
- "Using a different paper profile..." (not relevant unless printing)
- "Assuming HDR merge and tone mapping are the same operation." / "Applying enough local contrast to create halos or give equally strong detail to every region." (E-023, if HDR merged externally)
- "Pivoting around the tripod socket when foreground parallax matters." / "Overusing Boundary Warp on architecture." / "Missing duplicated moving subjects." (E-109, if panorama stitched externally)

### Ethics & disclosure rules

- **Honest property representation:** do not misrepresent permanent features, the view, or room size; window pulls must use the property's actual view (E-111/E-178); don't substitute a different view or remove material features (E-111).
- **Virtual twilight/disclosure (E-179, E-162):** treat day-to-dusk conversion as a distinct, potentially restricted deliverable; keep the original and label the derivative as virtually altered where permitted/required; never send a virtual dusk file as if captured at dusk.
- **Local rules (KB gap T-007):** listing-service disclosure rules for virtual twilight and other alterations were not verified market by market — verify current MLS/listing/client rules before delivery.
- **Multi-frame composites (E-021/E-022/E-110/E-111/E-178/E-179):** external-only; disclose material compositing; keep source frames; don't use flash/ambient blend to hide defects.
- **Metadata/privacy (E-125):** strip GPS/sensitive fields from public listing exports (Photograph strips GPS by default); keep originals + sidecars + disclosed derivative versions.

---

## 8. Wildlife & Sports / Documentary

**Primary KB entries:** E-085, E-162, E-180, E-181 (plus E-058, E-105/E-107, E-113/E-114, E-116/E-117, E-132, E-136, E-155, E-160, E-161, E-164, E-184, E-204–E-206).

### Pass emphasis / overrides

| Pass | Emphasis / override |
| --- | --- |
| 0 | **Heavy.** Editorial/outlet/contest rules first (E-085, E-162, E-181); cull for behavior/gesture/expression/timing over sharpness (E-180, E-204, E-205); AI culling external-only (E-160); decide documentary vs creative use; if documentary, scene content is protected (no adding/moving/removing). |
| 1 | Crop to strengthen subject while preserving meaningful habitat/context (E-180); level horizon (not sloped shoreline/field edge); check CA/defringe on backlit fur/feathers; keep enough pixels for delivery crop. |
| 2 | Protect highlights on white plumage/fur/water (`highlights` −20..−40); lift shadows cautiously for dark fur/eyes (+10..+25) without noise; moderate contrast; avoid flattening habitat with global shadows/dehaze. |
| 3 | WB neutral from known neutrals (grey card, neutral grey plumage/feathers, stadium surfaces); mixed stadium/arena lighting zones handled locally in Pass 4 (E-039); preserve natural habitat/stadium colour; no creative cast in editorial. |
| 4 | Subject/animal/object mask (`--kind subject` or `--kind object --point u,v`) with subtle `exposure` +0.1..+0.3, `shadows` +10..+25, `clarity` +5..+10, `texture` +5..+10; background mask −0.1..−0.2 + `blur` 20–40 + `clarity` −5..−10 (don't over-blur habitat into fake bokeh); radial/brush on eyes/face `sharpen` +10..+25, `texture` +5..+10, `exposure` +0.05..+0.15; linear gradients for uneven light; keep total slots small. |
| 5 | Only transient cleanup: sensor dust spots in sky/water (heal/clone on clean donor), small distractions if non-documentary/creative and allowed; **never** add/move/remove scene content, cosmetic-heal animals/people, or use AI/generative reconstruction in news/documentary (E-085, E-162, E-181); blink/eye issues: choose another frame, not donor compositing for news (E-169 is posed-portrait only). |
| 6 | Editorial: `look: "none"` or restrained `pacific`/`verde`/`nordlys`/`glacier` at `lookAmt` 25–55; keep natural colour; no film leaks/grain/halation, no teal-orange, no heavy vignette, no mono unless editorial style permits; creative wildlife/sports can use `saturday`/`marigold`/`sienna`/`goldenhr` at 40–65 but still avoid misleading colour. |
| 7 | **Heavy.** Noise is critical: `nr` 25–45, `nrColor` 50–70 for high-ISO wildlife/sports/night; inspect eye, fine feather/fur texture, and background at 100% (`render --crop-100`), avoid waxy detail; `sharpen` 20–35, `sharpRadius` 0.8–1.1, `sharpDetail` 20–35, `sharpMask` 40–60; creative local sharpen on eyes only; grain 0–8 (or none in editorial); no halation/leak/dust; vignette 0..−10 only if natural. |
| 8 | **Heavy.** Check behavior/gesture choice, authenticity, naturalness (E-161), noise vs texture, sharpening halos, species/identity/caption accuracy (E-181), before/after honesty; for sports selects review peak action + reactions + context. |
| 9 | Deadline-first: export sRGB JPEG per outlet specs (`--q`, `--long`, `--sharp`), captions/IPTC and transmission are external (Photograph metadata limited to EXIF artist/copyright + GPS strip — E-181/E-125); verify files received; keep originals + edit record; disclose permitted material changes plainly (E-162); C2PA external (E-163). |

### Recommended Looks & mask strategies

- **Editorial/natural:** `none`; `pacific` (soft neutral portrait), `verde` (habitat greens, grain 24 — use low `lookAmt` to keep grain subtle), `nordlys`/`glacier` (cool clean), `saturday` (rich sky/colours at 40–60).
- **Warm golden wildlife:** `goldenhr`/`apricot`/`amber` at 40–65 for creative/golden-hour shots.
- **Creative sport:** `marigold`/`saturday` at 40–65; `tealhour` only for stylized features, not news.
- **B&W:** `ashgrove`/`selenium`/`cinder` only if editorial style/outlet permits.
- **Avoid in news/documentary:** `neon`, `sodium`, `dusk`, `lamplight`, `crossbath`, `peelapart`, `postcard`, `cyanite`, `noir` (unless outlet approves B&W), any heavy grain/leak/halation.
- **Masks:** subject/animal/object, background (gentle), radial/brush eyes/face, linear for light falloff, color mask only if neutral/grey reference needs correction. Example: subject (1) + background (1) + eye radial (1) = 3 slots.

### Target tonal & colour traits

- Natural colour fidelity: neutrals neutral, habitat/stadium colours believable; no heavy stylized cast in editorial; skin/fur/feather tones natural.
- `p50` ≈ 0.40–0.55; highlights on white plumage/fur/ball/water unclipped (`highlights` negative, `p99` ≤ ~0.95); shadows retain fur/feather detail without noise.
- Noise low without smoothing away feather/fur texture; sharpness on eye/face with no halos; background softly separated without fake bokeh cutouts; grain 0 (editorial).

### Common mistakes (from the KB)

- "Picking sharpness over the best behavior by default." / "Smoothing away feather or fur texture." / "Oversharpening edges to compensate for heavy denoise." (E-180)
- "Trusting a roster shortcut without verification." / "Applying cosmetic or content edits to news images." / "Missing reactions while selecting only peak action." (E-181)
- "Treating skin blemishes as equivalent to sensor dust." / "Using an AI reconstruction because it looks realistic." / "Assuming disclosure makes a prohibited manipulation acceptable." (E-085)
- "Assuming disclosure overrides a rule." / "Describing a composite only as 'enhanced'." / "Using strong tonal adjustments to remove relevant information without altering objects." (E-162)
- "Picking technical sharpness over expression or timing." (E-160)
- "Retouching during the first pass." / "Choosing for sharpness alone." / "Deleting rejects before checking coverage." (E-164)
- "Using burst rate instead of anticipation." / "Choosing the sharpest frame without checking the gesture or relationships." (E-204)
- "Confusing exaggerated expression with authentic emotion." / "Captioning an inferred internal state as fact." (E-205)
- "Assuming an evocative frame explains the event by itself." / "Sequencing similar images that add no information." / "Editing out evidence that changes the meaning." (E-206)
- "Smoothing until surface texture disappears." / "Using strong sharpening to undo the softness and bringing the noise back." (E-116)
- "Treating colored edge fringes as random noise." / "Removing small legitimate color accents along with speckles." (E-117)
- "Sharpening noisy shadows along with real edges." / "Stacking strong camera and editor sharpening." (E-113)
- "Sharpening the whole subject instead of the intended features." / "Leaving a visible transition at the mask boundary." (E-114)
- "Stacking strong conventional denoise on top of AI denoise without checking texture." / "Batching one intensity across images with very different noise." / "Judging only smooth patches." / "Mistaking denoised texture for recovered fact." / "Applying identical strength to every frame regardless of noise." (E-136)
- "Blurring every background object by the same amount." / "Leaving cutout halos around hair." / "Adding conspicuous bokeh to a scene with no plausible bright sources." (E-152)
- "Applying a uniform orange glow." / "Using broad bloom as a substitute for a localized halo." (E-155)
- "Approving a thumbnail without checking the edges." / "Mistaking visual plausibility for fidelity." (E-161)
- "Applying the same heavy look to every lighting condition." / "Stacking strong looks without checking the input rendering." (E-146)
- "Leaving second-camera clocks out of sync." / "Removing a unique moment because it is technically imperfect." (E-170)
- "Finishing the whole gallery before sending priority images." (E-171)
- "Confusing pixel dimensions with PPI metadata." / "Sending a gallery link without testing downloads." (E-184)

### Ethics & disclosure rules

- **Documentary/news/contest (E-085, E-162, E-181):** only permitted tonal/colour corrections and crops; no adding, moving, removing, cosmetic healing, or generative reconstruction; disclosure does not make a prohibited edit acceptable; check the specific outlet/contest rules before editing; keep camera original and separate documentary from creative versions.
- **Wildlife/contest rules (E-180):** check contest/publication processing rules; don't clone out elements or fabricate detail; denoise/sharpen must preserve real feather/fur detail; don't claim recovered fact from denoised texture (E-136).
- **Captions/identities (E-181):** verify every identity/action; roster shortcuts need verification; shared event metadata (venue/date/credit/rights) correct.
- **Sports deadline (E-181):** transmit priority files, confirm receipt; no content edits; permitted tonal corrections/crop per outlet.
- **Provenance/backup:** keep originals + edit record; C2PA external-only (E-163); GPS/privacy filtering on public exports (E-125); 3-2-1 backup (E-126).

---

## 9. Black-and-White & Film Emulation

**Primary KB entries:** E-051, E-055, E-142–E-149, E-154, E-155 (plus E-009/E-012/E-016, E-017/E-018/E-019/E-020, E-026, E-058, E-113/E-116/E-132, E-140/E-141, E-150/E-151, E-161/E-162, E-208).

### Pass emphasis / overrides

| Pass | Emphasis / override |
| --- | --- |
| 0 | Intent: neutral documentary B&W vs toned/expressive B&W vs film-colour emulation; choose stock/print reference or tonal roles (E-145/E-146); decide if grain/halation/leak support the reference; check editorial rules if B&W conversion changes meaning (E-162). |
| 1 | Geometry/crop first (B&W reveals shape/lines); level/crop deliberately; lens/CA/defringe before mono (fringes can become grey artifacts). |
| 2 | **Heavy for B&W.** Shape tonal separation before/with mono conversion: `contrast`, anchored `curve.rgb` S-curve, parametric bands `pcSh`/`pcLi` (E-142 split-grade digital analogue — not split toning); high-key/low-key deliberate (E-024/E-025); for film colour, set neutral baseline exposure/tone first. |
| 3 | For pure B&W, WB matters less (mono weights decide grey) but channel balance/colour-cast before mono affects luminance; for film colour, correct WB first (E-029, E-189). |
| 4 | **Heavy.** Dodge/burn masks (`radial`/`brush`/`linear` + `MaskAdj.exposure` ±0.1..±0.3) to sculpt form and direct eye (E-140/E-141, E-017/E-018/E-019/E-020); sky mask for darkening/brightening sky in B&W (watch noise/halos — E-091/E-051); subject/background separation. |
| 5 | Cleanup dust/spots especially visible in mono (E-058/E-059–E-061); keep texture; no reshaping/AI (E-065/E-076). |
| 6 | **Heavy.** B&W: mono Looks `ashgrove` (soft, contrast +10, grain 14, weights .30/.56/.14), `selenium` (toned, contrast +16, shadows +6, grain 22, weights .25/.60/.15, tone tints), `cinder` (punchy, contrast +36, clarity +12, blacks −8, grain 52, vignette −12, weights .48/.44/.08), `noir` (hard, contrast +48, clarity +18, blacks −16, highlights −12, grain 30, vignette −26, weights .40/.50/.10), or `saturation: -100` neutral desat; digital mono toning (E-144) via restrained `grade.sh`/`grade.hi` tints or `curve.r/g/b`; split-grade contrast (E-142) via anchored curves/`pcSh`/`pcLi` — not split toning; matte blacks (E-149) lift lower-left `curve.rgb` up (not right), anchor above deepest shadows, or `paper`/`linen`/`postcard`. Film colour: `marigold`, `verde`, `pacific`, `postcard`, `rosewater`, `crossbath` (E-148 cross-process), `peelapart`, `amber`, `saturday`, `apricot`, `nordlys`, `paper`, `goldenhr`, `sienna`, `glacier`, `nordic`, `haze`, `linen`, `tealhour`, `lamplight`, `dusk`, `neon`, `sodium`; cross-process also via `curve.r/g/b` (E-148); check Look `fx` before adding grain/vignette/halation. |
| 7 | **Heavy.** Grain output-aware (`grain` 8–45, `grainSize` 15–50, `grainRough` 30–70; judge at delivery size — E-147); halation (`halation` 10–35 around bright sources — E-155); light leak (`leak` 8–25, `leakType` 0–5, `leakRot`, `leakMode` — E-154, subtle and varied); vignette post-crop (E-026); `nr` before sharpening (mono reveals noise/banding); `sharpen` 15–30 with `sharpMask` 40–60 (halos visible in mono); B&W banding/gradients check (E-139). |
| 8 | Check greyscale separation, tonal roles (E-145), skin/facial form, grain at output size, halation only around highlights, no lost detail from matte curves; compare with reference stock/print and intent; before/after honesty. |
| 9 | Export sRGB JPEG/PNG at delivery size; for print remember Photograph has no TIFF/ICC (external for lab profiles); keep originals + sidecar; disclose creative conversions in editorial/documentary if material (E-162); chemical toning/darkroom is external-only (E-143). |

### Recommended Looks & mask strategies

- **Soft B&W:** `ashgrove` at 50–80 (`lookAmt` scales contrast +10, grain 14; mono at any nonzero amount).
- **Toned B&W:** `selenium` at 50–80; add restrained `grade.sh`/`grade.hi` tint (sat 3–10) for sepia/cool variation (E-144).
- **Punchy B&W:** `cinder` at 40–70 (grain 52 is strong; lower `lookAmt` or reduce `grain` after? Look grain is additive — lower `lookAmt` is cleaner).
- **Hard noir:** `noir` at 40–75 (vignette −26, grain 30; strong contrast/clarity; check skin).
- **Matte/faded:** `paper`/`linen`/`postcard` at 40–70 plus lifted-black `curve.rgb` (E-149).
- **Film colour:** `marigold`/`verde`/`pacific`/`rosewater`/`crossbath`/`peelapart`/`amber`/`saturday`/`goldenhr`/`sienna`/`nordlys`/`glacier`/`nordic`/`haze`/`linen` at 50–80; `tealhour`/`cyanite` for cinematic; `lamplight`/`dusk`/`neon`/`sodium` for night film looks (Night family exposure −0.6).
- **Masks:** dodge/burn radial/brush/linear (`exposure` ±0.1..±0.3), sky mask (darken/brighten), subject/background separation, `lum` mask for highlights/shadows; keep slots ≤ 4–6. Don't use masks to fake split-grade colour tinting; split-grade is tonal separation, split toning is colour.

### Target tonal & colour traits

- B&W: true monochrome (R=G=B after mono Look at any nonzero `lookAmt`); rich blacks (not crushed unless matte/faded), textured highlights, clear tonal separation subject/background; skin/facial planes readable; toning subtle (not reading as colour image).
- Film colour: coordinated tonal/colour response from a stated stock/print reference; skin/shadows/bright colours intentional; grain size/strength matched to output; halation localized to real highlights; no heavy look stacked on heavy look.
- `p01`/`p99` consistent with matte/faded intent (lifted black floor in matte looks, not clipped); no channel clipping; gradients smooth (no banding in sky/walls).
- Grain visible but not competing with skin/fine fabric at delivery size; leak/halation subtle and varied across series.

### Common mistakes (from the KB)

- "Discarding colour channels before mixing." / "Darkening skies until noise or halos show." / "Forgetting that a colour slider affects all objects of similar original hue." / "Discarding the color data before choosing the mix." / "Darkening blue skies so far that noise or edge artifacts become obvious." (E-051)
- "Relying on the noisiest channel for the entire result." / "Using extreme or negative weights without checking edge artefacts and clipping." / "Confusing RGB channel weights with hue-family sliders." / "Giving a noisy channel too much weight." / "Using extreme negative weights without checking for blocked or inverted tones." (E-055)
- "Judging the hard exposure in isolation and skipping a combined test." / "Applying this technique to fixed-grade paper." / "Confusing split-grade printing with split toning." (E-142)
- "Assuming all papers shift to the same hue." / "Evaluating only the wet print." / "Treating toner as a substitute for proper fixing and washing." (E-143)
- "Reversing gradient stops unintentionally." / "Making both ends so saturated that the image no longer reads as monochrome." (E-144)
- "Assigning fixed RGB values to traditional zones." / "Using clipping indicators as an aesthetic target." / "Expecting a curve to restore missing capture detail." (E-145)
- "Applying the same heavy look to every lighting condition." / "Stacking strong looks without checking the input rendering." / "Assuming a named profile exactly matches every scan or print of that stock." (E-146)
- "Judging grain only at 100%." / "Making grain compete with skin or fine fabric." / "Mistaking colored sensor noise for added film grain." (E-147)
- "Expecting every stock to produce the same cast." / "Crushing one color channel." / "Treating a digital look as chemically equivalent." (E-148)
- "Moving the black input right, which can clip shadows instead of lifting them." / "Flattening every shadow into the same gray." / "Using the identical curve on every frame." (E-149)
- "Grading before correcting inconsistent base exposures." / "Pushing complementary hues equally hard." / "Judging each frame in isolation." (E-150)
- "Assuming presets and profiles do the same thing." / "Saving scene-specific exposure or crop in a general-purpose look." / "Skipping checks on a second camera or lighting setup." (E-151)
- "Applying an opaque orange stripe." / "Using the identical shape on consecutive images." / "Confusing a leak with highlight-triggered halation." (E-154)
- "Applying a uniform orange glow." / "Using broad bloom as a substitute for a localized halo." / "Adding the same strength to diffuse and specular highlights." (E-155)
- "Finishing a crop-relative vignette before choosing the crop." / "Leaving a dark ring or muddying small edge highlights." (E-026)
- "Expecting conversion of an already posterized 8-bit file to 16-bit to restore lost tones." / "Adding enough dither to create obvious grain." (E-139)
- "Sharpening noisy shadows along with real edges." / "Stacking strong camera and editor sharpening." (E-113)
- "Using a large radius for small details." / "Setting the threshold so high that wanted low-contrast texture receives no sharpening." (E-132)
- "Judging solely at high zoom." / "Sharpening noise, skin, and background as strongly as the intended detail." / "Accepting halos as evidence of sharpness." (E-208)
- "Confusing Gradient Map with Gradient Fill." / "Selecting stops that flatten important tonal separation." / "Keeping full opacity when the original subject colour matters." (E-057)
- "Using a universal chart such as 'blue means calm'." (E-202)
- "Applying the same heavy look to every lighting condition." (E-146)
- "Using an AI reconstruction because it looks realistic." / "Assuming disclosure makes a prohibited manipulation acceptable." (E-085)

### Ethics & disclosure rules

- **Editorial/documentary (E-085, E-162):** B&W conversion and strong creative looks can remove or change relevant information; check outlet/contest rules; for documentary keep corrections within permitted tonal/colour limits; disclose permitted material changes plainly; disclosure doesn't override a ban.
- **Film emulation as style:** fine for creative/editorial illustration; don't present a stylized rendering as an unaltered record or claim a named stock is an exact match for every scan/print (E-146).
- **Darkroom/chemical toning (E-143):** external-only; follow safety/instructions for exact toner/paper; not a substitute for proper fixing/washing.
- **Print/delivery:** Photograph exports sRGB JPEG/PNG/WebP only; TIFF/ICC/soft-proof external (E-048/E-050/E-128/E-123/E-124); keep original + recipe/sidecar; backup (E-126).
- **Provenance:** C2PA external-only (E-163); keep readable edit notes for material changes.

---

## 10. Astrophotography & Multi-Frame Edge Cases

**Primary KB entries:** E-021, E-022, E-108, E-109, E-182 (plus E-001, E-002/E-004/E-005/E-006, E-016, E-029, E-051/E-055, E-091, E-105/E-107, E-116/E-117, E-132/E-133/E-135, E-147/E-155, E-161/E-162, E-172, E-188/E-191).

**Clear split — what is external vs what Photograph does:**

| Task | Where it happens | Notes |
| --- | --- | --- |
| Calibrated deep-sky stacking (E-182) | **External-only** (e.g., Siril): lights + matching dark/flat/bias calibration frames → calibrate → register → reject trailed/cloudy frames → integrate with normalization/rejection → save **linear master before stretching** | Photograph cannot calibrate/register/stack frames. Import the stretched master or finish after external stretch. |
| HDR bracket merge (E-021) | **External-only** (Lightroom HDR Merge, Affinity, etc.): aligned brackets, alignment, deghosting only if needed, save merged master | Photograph finishes the merged single frame; don't merge redundant exposures by habit. |
| Manual bracket blend / luminosity compositing (E-022) | **External-only** (Photoshop layers/masks): align brackets, reveal best exposure per region, refine transitions | Photograph has no layers/multi-frame blend. |
| Focus stacking (E-108) | **External-only** (Helicon Focus, Photoshop Auto-Blend): overlapping focus planes, align, stack, retouch seams from best frame | Photograph cannot extend depth of field across frames; single-frame focus is fixed. |
| Panorama stitching (E-109) | **External-only** (Lightroom Panorama, PTGui): ≥30% overlap single row, projection choice (cylindrical/spherical/perspective), no-parallax point, seam inspection | Photograph finishes the stitched master; check seams again after finishing. |
| Nightscape with tracked sky + fixed foreground | **External-only** compositing (separate sky/foreground stacks) | KB gap T-007 notes coverage focuses on calibrated deep-sky stacking, not planetary lucky imaging or separate foreground/sky stacking. |
| Single-frame nightscape / city astro / Milky Way JPEG or stretched master finishing | **Photograph** (Passes 0–9 below) | Tone stretch, WB, local sky/foreground masks, spot cleanup, restrained look, NR/sharpen, export. |
| Large print upscaling (E-137) | **External-only** (Super Resolution/upscaler) | Photograph cannot invent resolution; export at native/limited enlargement. |
| Planetary lucky imaging | **External-only** (not covered by KB) | Treat as external specialty stacking. |

### Pass emphasis / overrides (single-frame / already-stacked master finishing in Photograph)

| Pass | Emphasis / override |
| --- | --- |
| 0 | Identify source: linear stacked master (needs careful stretch/levels/curves, not display-referred contrast) vs camera JPEG/nightscape; check if stacking/HDR/focus/panorama is still needed (external-only — stop and agree); intent (natural sky colour vs creative); contest/publication rules on stacking/compositing/removing objects (E-162, E-181). |
| 1 | Minimal geometry: level horizon (foreground), crop to composition while keeping stars; lens distortion/CA/defringe on star corners (E-105/E-118/E-119); **no** Generative Expand (E-158 external); if panorama/stack needed, external (E-108/E-109). |
| 2 | **Heavy.** Stretch faint detail carefully: raise `exposure`/`shadows` moderately, set `blacks` to establish sky background floor without clipping faint nebulosity (watch `fracLo`/`p01`); protect star cores/highlights (`highlights` −15..−40); gentle `contrast`/`curve.rgb`; `dehaze`/`clarity` only lightly (avoid star bloat/halos — E-016/E-013); no global clarity overdrive. |
| 3 | WB for natural star/sky colour (or preserve night mood); reduce light-pollution cast with `temp`/`tint` if needed (E-029/E-189); don't neutralize all night cool if creative (E-191); for B&W astro, channel balance affects nebula/star luminance (E-051/E-055). |
| 4 | **Heavy.** Sky/star-field mask (`--kind sky` may struggle on starry sky; use `linear`/`radial`/`brush`/`lum` masks) for sky contrast/dehaze/saturation; foreground mask (linear/radial/brush) for separate foreground exposure lift/shadows/colour (untracked nightscape foreground); radial mask on Milky Way core/galactic centre (`exposure` +0.1..+0.3, `clarity` +5..+15, `dehaze` +5..+15, `saturation` +5..+15); lum mask for star/highlight control; avoid halos around trees/rocks at horizon. |
| 5 | Hot pixels/dust/sensor spots (`spots` heal/clone on clean sky donor; dark-frame subtraction is better done externally); small satellite/plane trails only if permitted and disclosed for documentary/contest (E-162); don't invent stars/objects. |
| 6 | Restrained: `none` or low-amount `nordlys`/`glacier` (cool clean, 25–50) for astro; `lamplight`/`dusk`/`neon`/`sodium` only for city nightscapes with lights (Night family exposure −0.6, halation/bloom built-in); avoid heavy teal-orange/film looks that misrepresent sky colour unless clearly creative; HSL blue/purple gentle to avoid banding/star colour shifts. |
| 7 | **Heavy.** NR critical: `nr` 20–45, `nrColor` 40–70 (auto night 35/50), inspect stars vs background at 100%; sharpening very gentle `sharpen` 10–25, `sharpRadius` 0.7–1.0, `sharpDetail` 15–30, `sharpMask` 50–70 to avoid star bloat/halos; no grain 0–10; vignette −5..−15; `halation`/`bloom` off or very low only for city lights; `diffuse`/`glow` off; check banding in sky gradients (E-139). |
| 8 | Check stars round (no coma/CA/star bloat), natural sky/nebula colour (no purple/green cast), noise vs detail, foreground readable and light-consistent, horizon halo-free, stacking/seam artifacts if externally stacked/stitched; before/after honesty (E-161). |
| 9 | Export sRGB JPEG/PNG at delivery size; large print: compute PPI, upscale externally if needed (E-137); keep originals + linear master + calibration frames (E-126); disclose stacking/compositing/removal per contest/editorial rules (E-162); C2PA external (E-163). |

### Recommended Looks & mask strategies

- **Natural nightscape/astro:** `none` or `nordlys`/`glacier` at 25–50 (cool clean, temp −8/−16 — may over-cool; check sky colour); adjust WB globally rather than stacking a warm look.
- **City nightscape:** `lamplight` (blue night, halation 30/bloom 8), `dusk` (temp −18, halation 40), `neon` (halation 35/bloom 14/glow 4) at 35–65 — Night family adds exposure −0.6/blacks −8, compensate or lower `lookAmt`.
- **B&W astro:** `ashgrove`/`selenium` at 40–65; `noir` only for high-contrast lunar/star fields (vignette −26 may darken corners).
- **Avoid:** `crossbath`, `peelapart`, `postcard`, `marigold`/`saturday` (unless creative star-trail art), `tealhour`/`cyanite` (can misrepresent sky colour), heavy grain/leak/dust.
- **Masks:** sky/star field (`linear`/`radial`/`brush`/`lum`), foreground (`linear`/`radial`/`brush`), Milky Way core (`radial`), horizon blend (`linear` + `sub`/`int`), star highlights (`lum`). Example: sky (1) + foreground (1) + Milky Way radial (1) = 3 slots.

### Target tonal & colour traits

- Sky background dark but not clipped (`p01`/`fracLo` controlled; background floor set with `blacks` without cutting faint nebulosity); star cores/nebula highlights not blown (`highlights` negative; `p99` ≤ ~0.95 unless small star speculars); foreground readable if intended.
- Natural star colours (blue-white/yellow/orange; not magenta/green fringes from CA/over-sharpening); Milky Way warm core vs cool outer dust plausible; city light colour preserved (sodium/neon) without muddy casts.
- Noise controlled while keeping stars/nebulosity; sharpening minimal to avoid star bloat/halos; no heavy grain/halation/leak; gradients band-free (PNG for master, avoid heavy 8-bit JPEG sky banding).

### Common mistakes (from the KB)

- "Using mismatched calibration frames." / "Stretching individual lights before integration." / "Keeping trailed frames that degrade the stack." (E-182)
- "Leaving a gap between sharp zones." / "Assuming automatic alignment fixes subject movement or all changes in magnification." / "Confusing exposure brackets with focus brackets." / "Ignoring halos at foreground edges." (E-108)
- "Pivoting around the tripod socket when foreground parallax matters." / "Using strong boundary warp without checking straight lines near the edges." / "Overusing Boundary Warp on architecture." / "Missing duplicated moving subjects." / "Ignoring mismatched source frames." (E-109)
- "Bracketing too narrowly to capture the missing detail." / "Using strong deghosting by default without inspecting the preview." / "Merging redundant exposures as a habit." / "Using High deghosting by default." / "Assuming a merge requires a heavily tone-mapped look." (E-021)
- "Leaving misaligned doubled edges." / "Blending exposures with mismatched color or an implausible brightness step." (E-022)
- "Expecting RAW to recover detail never recorded by the sensor." / "Repeatedly saving an edited JPEG over the previous JPEG." (E-001)
- "Confusing a darker white patch with recovered texture." / "Ignoring a magenta or otherwise discolored transition after reconstruction." (E-004)
- "Using Dehaze as a general-purpose contrast slider on a clear scene." / "Removing atmospheric depth or overlooking blocked shadows." (E-016)
- "Smoothing until surface texture disappears." / "Using strong sharpening to undo the softness and bringing the noise back." (E-116)
- "Treating colored edge fringes as random noise." / "Removing small legitimate color accents along with speckles." (E-117)
- "Sharpening noisy shadows along with real edges." / "Stacking strong camera and editor sharpening." (E-113)
- "Using a large radius for small details." / "Setting the threshold so high that wanted low-contrast texture receives no sharpening." (E-132)
- "Picking Motion Blur for general softness." / "Turning up Amount before matching the radius to the actual blur." (E-133)
- "Assuming more iterations always recover more usable detail." / "Using a Gaussian model for obvious directional blur." (E-135)
- "Judging grain only at 100%." / "Mistaking colored sensor noise for added film grain." (E-147)
- "Applying a uniform orange glow." / "Using broad bloom as a substitute for a localized halo." (E-155)
- "Expecting conversion of an already posterized 8-bit file to 16-bit to restore lost tones." / "Adding enough dither to create obvious grain." (E-139)
- "Treating a preview-only aliasing as a defect in the file." (E-138)
- "Darkening the whole frame and losing the focal highlight." / "Forcing every dark surface to pure black." (E-025)
- "Neutralizing all the cool color in editing." (E-191)
- "Applying the same heavy look to every lighting condition." / "Stacking strong looks without checking the input rendering." (E-146)
- "Approving a thumbnail without checking the edges." / "Trying to hide bad geometry with grain or blur." / "Mistaking visual plausibility for fidelity." (E-161)
- "Using strong tonal adjustments to remove relevant information without altering objects." / "Describing a composite only as 'enhanced'." / "Assuming disclosure overrides a rule." (E-162)
- "Assigning a fixed value to traditional zones..." / "Expecting a curve to restore missing capture detail." (E-145)

### Ethics & disclosure rules

- **Pre-stacking is part of the image:** calibrated stacking (E-182), HDR merge (E-021), bracket blends (E-022), focus stacks (E-108), and panoramas (E-109) are external-only; if a contest/outlet restricts stacking/merging/compositing, follow its rules and keep all source frames + calibration frames + edit record.
- **Disclosure (E-162):** disclose permitted material changes plainly (e.g., satellite/plane trail removed, sky/foreground composited, canvas extended); disclosure never overrides a rule that prohibits the edit.
- **Authenticity (E-161):** denoised/sharpened detail is not recovered fact; don't present invented or AI-upscaled pixels as captured detail (E-137 external-only).
- **Provenance/backup:** C2PA external-only (E-163); 3-2-1 backup of originals, calibration frames, linear masters, sidecars (E-126); privacy/metadata filtering on public exports (E-125).
