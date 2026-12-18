# Photograph Pass Playbook — Passes 0 through 9

Operational playbook for editing any photograph with the Photograph engine and CLI. Every pass follows the same closed loop: **inspect → hypothesize one bounded delta → edit recipe JSON → render → look at the PNG + telemetry → gate**. Never advance on telemetry alone; never stack multiple editing domains into one blind mega-edit.

## How to use this playbook

- Load the pass you are in. Do not skip **Pass 0**, **Pass 8**, or **Pass 9**.
- The engine is **non-destructive**: the original file is never modified; every edit is a Recipe v2 JSON object (portable sidecar `<photo>.vignette.json`).
- For each pass, check the **Pre-Edit Inspection Checklist**, apply **one bounded change** from the control table, render, inspect, then run the **Exit Gate**.
- Checkpoints: before every attempt, copy the recipe (e.g. `cp recipe.json recipe.pass2.a1.json`). If an attempt regresses, restore the checkpoint — never build on a regression.
- Max **2–3 attempts** per control/approach. If it still fails, roll back and change approach (mask instead of global, curve instead of contrast, different mask type) or accept and document the limitation.
- Shared CLI commands (all accept `--photograph-dir <dir>` when needed):

```bash
# Telemetry + image facts (dimensions, percentiles, clipping, neutral, scene guess)
node scripts/photograph_cli.mjs inspect <photo> [--recipe <file>] [--out-dir <dir>] [--long 1280]

# Render a preview PNG (fit, clip overlay, mask overlay, before/after, 100% crop)
node scripts/photograph_cli.mjs render <photo> --recipe <file> --out <preview.png> \
  [--long 1280] [--clip] [--mask-overlay <idx:ruby|bw|outline>] [--pair] [--split] \
  [--crop-100 <u,v[,size]>]

# Add an automatic or clicked mask to a recipe
node scripts/photograph_cli.mjs auto-mask <photo> --recipe <file> \
  --kind <sky|subject|skin|background|object> [--point <u,v>] [--refine] \
  [--edge-shift <-50..50>] [--edge-feather <0..100>] [--op <add|sub|int>] \
  [--group <headIdx>] [--name <label>] --out-recipe <file> [--overlay-out <mask.png>]

# Series vibe transfer (tone curve, grade, saturation, HSL bends, grain, vignette)
node scripts/photograph_cli.mjs match-vibe <ref-photo> <target-photo> [--recipe <file>] --out-recipe <file>

# Validate recipe, save portable sidecar, export final files
node scripts/photograph_cli.mjs validate <recipe.json>
node scripts/photograph_cli.mjs save-sidecar <photo> --recipe <file> [--force]
node scripts/photograph_cli.mjs export <photo> --recipe <file> --out <file> \
  [--fmt jpg|png|webp] [--q 92] [--long <px>] [--sharp 0|1|2|3] \
  [--target post|story] [--layout pair|split] [--no-exif] [--no-frame]

# Knowledge Base queries
python3 scripts/query_kb.py entry <E-xxx>
python3 scripts/query_kb.py search "<query>"
python3 scripts/query_kb.py pass <0..9>
python3 scripts/query_kb.py mistakes --pass <0..9>
python3 scripts/query_kb.py gaps
```

### Telemetry glossary (`inspect`)

| Field | Meaning | How to read it |
| --- | --- | --- |
| `p01`, `p10`, `p50`, `p90`, `p99` | sRGB luminance percentiles, 0–1 | `p50` = midtone placement; `p01`/`p99` = endpoint health; `p90 − p10` = tonal spread (flat if < ~0.42) |
| `fracClip` | Fraction of pixels with luma ≥ 250 | > 0.02 needs justification (speculars/lamps only) |
| `fracLo` / `fracHi` | Fraction below 40/255 and above 215/255 | High `fracLo` suggests crushed/large dark areas; high `fracHi` warns of bright pressure |
| `mean` | Mean linear RGB | Channel imbalance hints at cast |
| `chroma` | Mean OKLab chroma | Low (< ~0.075) is muted → vibrance candidate; high risks clipping under saturation pushes |
| `neutral` | Estimated linear RGB of near-grey midtones (null if `neutralFrac` < 0.035) | WB clue only; ignore temp hint when `neutralSky` > 0.5 |
| `neutralFrac` / `neutralSky` | Share of near-grey pixels / share of those in upper blue-ish sky | Low confidence when tiny; sky-dominated neutrals mislead WB |
| `air` / `darkLow` | Airlight (hazy 0.5%) and median dark-channel value | `darkLow > 0.24` with narrow spread = veiled/hazy frame |
| Scene guess | `backlit`, `night`, `hazy` flags computed from the statistics | `backlit`: p99 > 0.85 & p50 < 0.3 & p10 < 0.1, or fracClip > 0.06 & p50 < 0.45 & p10 < 0.3; `night`: p50 < 0.13 & p90 < 0.5; `hazy`: p99 − p01 < 0.6 |

### Photograph pipeline order (why the pass order works)

Photograph's shader chain is fixed; the pass order is a **decision order** (E-027), not a claim that moving sliders changes the render order:

1. **`fs-geom`** — spots (heal/clone), geometry matrix (`geo.crop`, `angle`, `rot`, flips, `perspV`/`perspH`), lens distortion/vignette, chromatic aberration, purple/green defringe. All coordinates for spots are in **source space**.
2. **`fs-nr`** — luminance (`nr`) and colour (`nrColor`) noise reduction, before develop.
3. **Blur pyramid** — powers `texture`/`clarity`/`sharpen`/`dehaze` transmission and masked `noise`/`blur`.
4. **`fs-dev`** — masks add per-pixel deltas to global parameters (`l1..l4`), then local NR/blur, detail (`texture`, `clarity`, `sharpen`), `dehaze`, scene-referred white balance (`temp`, `tint`), `exposure`, `contrast`/`highlights`/`shadows`, Look matrix, filmic shoulder, user RGB curves + Look curves, local whites/blacks, Look mono mix, then OKLab colour (`hsl`, `vibrance`/`saturation`, `grade`, Look tone tints, skin-hue protection), soft gamut fit.
5. **`fs-fin`** — output sharpening, tilt/motion blur, diffuse/glow, halation/bloom (from a bright-pass pyramid of the developed frame), **post-crop vignette**, light leak, dust/scratches, grain, dither.

Consequences you must respect:

- **Masks are evaluated inside `fs-dev`** and combine additively with global values. A mask `exposure` adds to global `exposure`; a mask `sharpen` adds to global `sharpen`; a mask `dehaze` adds to global `dehaze`; a mask `temp`/`tint` adds to global WB. `MaskAdj` has only 16 fields and no local vibrance/curve/HSL/grade/look.
- **Max 10 mask slots** (`MAX_MASKS = 10`) counts every mask *and* every boolean component (`add`/`sub`/`int`). The 11th is dropped.
- **Max 48 spots** (`MAX_SPOTS = 48`), applied in source space before geometry and NR.
- **Looks are additive**: `lookAmt` scales the Look's `adj`, family `FAM_ADJ`, `fx` (grain, vignette, halation, bloom, glow), matrix, curves, saturation, HSL bends, and tone tints. `lookMood` adds family mood deltas. Check the Look table before double-pushing contrast, temp, grain, or vignette.
- **Vignette is post-crop** (`fs-fin`), so re-cropping later changes the vignette's placement.
- **RAW vs JPEG**: RAW develops through `fs-rawdev` only in `gl16`; `gl8` fallback and JPEG/PNG/WebP use the decoded bitmap. RAW highlight recovery is limited to what the file holds.

### Recipe v2 quick key map

- **Tone:** `exposure` [-5,5], `contrast`/`highlights`/`shadows`/`whites`/`blacks` [-100,100]
- **Presence:** `texture`/`clarity`/`dehaze` [-100,100]
- **WB/colour:** `temp`/`tint` [-100,100], `vibrance`/`saturation` [-100,100]
- **Curves:** `curve.rgb`, `curve.r`, `curve.g`, `curve.b` — arrays of 2–12 `[x,y]` points in 0..1; parametric `pcSh`/`pcDa`/`pcLi`/`pcHi` [-100,100] with splits `pcS1` [5,45], `pcS2` [30,70], `pcS3` [55,95]
- **HSL:** `hsl` = 8 bands `[hue, sat, lum]`, each [-100,100], centred at 28°, 58°, 100°, 142°, 196°, 256°, 304°, 340° (red, orange, yellow, green, aqua, blue, purple, magenta); hue ±100 = ±36°
- **Grade:** `grade.sh` / `grade.mid` / `grade.hi` = `[hue 0..360, sat 0..100, lum -100..100]`, `grade.blend` [0,100] default 50, `grade.balance` [-100,100] default 0
- **Look:** `look` (28 IDs + `none`), `lookAmt` [0,100] default 70, `lookMood` [-100,100] default 0
- **Detail:** `sharpen` [0,150], `sharpRadius` [0.5,3] default 1, `sharpDetail` [0,100] default 25, `sharpMask` [0,100], `nr` [0,100], `nrColor` [0,100]
- **Optics/geometry:** `lensDist`/`lensVig`/`ca` [-100,100], `defringeP`/`defringeG` [0,100], `geo.crop` [x,y,w,h] 0..1, `geo.angle` [-45,45], `geo.rot` 0..3, `geo.flipH`/`geo.flipV`, `geo.perspV`/`geo.perspH` [-100,100], `geo.aspect` (`orig|free|1:1|4:5|5:4|3:2|2:3|16:9|9:16`)
- **Masks:** `masks[]` (types `brush|linear|radial|sky|subject|lum|color|layer`; `on`, `invert`, `groupInvert`, `opacity` [0,100], `op` `add|sub|int`, `adj` 16 fields; `refined`, `edgeShift` [-50,50], `edgeFeather` [0,100]; `raster`/`base` base64 768×768; `p0`/`p1`; `c`/`r`/`rot`/`feather`; `lo`/`hi`/`smooth`; `lab`/`tol`)
- **MaskAdj:** `exposure` [-4,4]; `contrast`, `highlights`, `shadows`, `whites`, `blacks`, `temp`, `tint`, `hue`, `saturation`, `texture`, `clarity`, `dehaze`, `sharpen` [-100,100]; `noise`, `blur` [0,100]
- **Spots:** `spots[]` `{x, y, r, dx, dy, g, c?}` — x/y 0..1, r [0.003,0.2], dx/dy [-0.5,0.5], g [0.5,2], `c: 1` hard clone
- **Finishing:** `vignette` [-100,100], `vigMid` [0,100] def 50, `vigRound` [-100,100] def 0, `vigFeather` [0,100] def 50; `grain`/`grainSize`/`grainRough` [0,100]; `halation`/`bloom` [0,100]; `diffuse`/`glow` [0,100]; `leak` [0,100], `leakType` [0,5], `leakRot` [0,360], `leakMode` [0,2]; `dust`/`scratches` [0,100], `fxSeed` [0,999]; `tilt`/`tiltPos`/`tiltWidth` [0,100], `tiltAngle` [-90,90]; `motion` [0,100], `motionAngle` [0,180]

---

## Pass 0 — Triage, Diagnosis & Aesthetic Intent

### Goal & Why This Order

Decide **what the photograph is for, what it should say, what must not change, and whether Photograph can do it** before touching a slider. The edit is non-destructive (recipe JSON over an untouched original), so the highest-leverage work is diagnostic: naming the focal point, the one-sentence intent, the use class (creative / commercial / documentary / editorial), protected elements (identity, documentary content, product/brand colours), and the destination spec. This follows E-027 (reversible, broad-to-local) and E-001 (RAW vs JPEG limits); it also prevents building Pass 1–7 work on a wrong target or an unethical/unsupported request.

### Pre-Edit Inspection Checklist

1. **Run telemetry** (no recipe yet):

   ```bash
   node scripts/photograph_cli.mjs inspect <photo>
   ```

   Record: pixel dimensions + format (RAW vs JPEG/PNG/WebP), `p01/p10/p50/p90/p99`, `fracClip`, `fracLo`/`fracHi`, `mean`, `chroma`, `neutral`/`neutralFrac`/`neutralSky`, `air`/`darkLow`, and the scene guess (`backlit`, `night`, `hazy`).
2. **Look at the image** at fit view and at 100% crops (`render` with an empty/identity recipe if needed). Name what you notice first (E-186), where the light comes from and how hard it is (E-187, E-188), where the gaze goes (E-207), and what story/gesture the frame carries (E-204–E-206).
3. **Diagnose from telemetry + eyes:**

   | Signal | Likely diagnosis | First-pass plan |
   | --- | --- | --- |
   | `p50` < 0.13 and `p90` < 0.5 (`night`) | Low-key or underexposed; noise risk | Pass 2: protect lamps with `highlights`; Pass 7: plan `nr`/`nrColor` |
   | `backlit` true | Subject dark against bright background | Global exposure modest; Pass 4 subject mask + `shadows` |
   | `hazy` true / `darkLow` > 0.24 with `p90−p10` < 0.42 | Veiled/flat frame | Pass 2: `dehaze` 10–25, `blacks` −5..−15, contrast |
   | `fracClip` > 0.02 | Highlight pressure | Pass 2: `highlights` negative; check whether clipped area is specular/lamp or important texture (E-002/E-004) |
   | `neutral` present, `neutralSky` ≤ 0.5 | Useful WB clue | Pass 3: temp/tint starting hint; verify visually |
   | `chroma` low (< 0.075) | Muted palette | Pass 6: modest `vibrance` |
   | `p99 − p01` wide with `fracClip`/`fracLo` high | High contrast / clipped ends | Pass 2: recover highlights/shadows before contrast |
   | `p50` 0.42–0.58, spread moderate | Technically balanced | Focus on intent, crop, local sculpting, restrained grade |
4. **Check capability limits** before promising anything. Photograph has **no** HDR bracket merge (E-021), manual bracket compositing (E-022), focus stacking (E-108), panorama stitching (E-109), Liquify/body reshape (E-076), frequency separation (E-065), Content-Aware/Generative Fill or Expand (E-086–E-089, E-158), sky replacement (E-099), donor compositing (E-098–E-104), flash/ambient or window-pull blending (E-110/111/178/179), multi-pass product compositing (E-112), AI denoise/Super Resolution (E-136/137), camera profiling (E-031/032/052), user 3D LUTs (E-042), ICC soft-proof/print conversion (E-050/123/124), CMYK, C2PA signing (E-163), TIFF/PSD/AVIF export (E-128/129/131), or AI culling (E-160). Say so and agree on an external step or workaround.
5. **Run the ethics check** (if people, products, or editorial/contest use are involved): consent/approval and disclosure rules (E-082–E-085, E-162), cosmetic-claim limits (E-084), market-specific labels (E-083: Norway's regulator specifies ~7% of image area for the standard label; France's commercial model rule requires « Photographie retouchée » when software makes the silhouette thinner or thicker), documentary limits (E-085).
6. **Query the KB** for the subject if needed: `python3 scripts/query_kb.py search "<subject>"`, `pass 0`, `entry E-xxx`, and `gaps`.

### Step-by-Step Photograph Controls & Starting Ranges

Pass 0 writes **no recipe deltas**; it writes a short intent record (a working note or ledger entry, not inside the recipe):

1. **Intent sentence:** "Subject ___; mood ___; destination ___ (print / web / social / story / client proof / archive); single most important fix ___."
2. **Use class & disclosure:** creative / commercial / documentary / editorial; consent status; required labels or captions; protected elements (identity, body shape, documentary content, product/brand colour, brand palette).
3. **Target key:** mid-key (p50 ≈ 0.45–0.55), high-key (light tones dominate, keep whites textured — E-024), low-key (dark tones dominate, protect focal highlight — E-025).
4. **Destination spec:** aspect ratio, pixel dimensions/long edge, format, colour space (Photograph exports sRGB), sharpening, metadata/privacy needs (E-048, E-121, E-122, E-125, E-184).
5. **Pass plan & budgets:** which passes apply; mask slot budget (≤ 10 total including components); spot budget (≤ 48); whether a Look will be used in Pass 6 (keep `look: "none"` until then so Pass 2–5 are judged on a neutral baseline).
6. **Lookup references:** `query_kb.py entry E-027`, `E-001`, `E-002`, `E-058`, `E-186`, `E-204`; `mistakes --pass 0`.

### Key Database Techniques

- **E-001** — Develop RAW when substantial tonal changes are likely; JPEG is already rendered, so keep corrections conservative and inspect gradients/shadows for artifacts. Never overwrite the original.
- **E-002** — Read the histogram and clipping overlays together; check individual RGB channels; touching an edge is not automatically wrong; an editor's clipping preview is not proof the RAW sensor clipped.
- **E-027** — Keep edits reversible and work broad → local: original + editable recipe, global tone, endpoints/contrast, local masks, finishing, separate export.
- **E-028** — Judge on a calibrated/profiled display in stable light; an overly bright display makes files too dark.
- **E-058** — Blemish triage before any retouch: pores, freckles, scars, moles, expression lines may be part of the person; remove only distractions.
- **E-082–E-085, E-162** — Consent, likeness, market disclosure, truthful cosmetic claims, documentary limits, material-edit disclosure. Disclosure never overrides a rule that prohibits the edit.
- **E-164** — Two-pass culling: flag obvious keepers/rejects first, then compare close alternatives; don't retouch during the first pass; don't delete rejects before checking coverage.
- **E-171** — Deadline-first event editing: identify the priority set from the brief/run of show, deliver it first, then batch-edit the rest.
- **E-185** — Benchmark hands-on minutes by edit tier separately from calendar turnaround; published numbers are examples, not norms.
- **E-186** — Give the frame a point of interest; name what made you take the picture and choose one cue (placement, focus, light, colour, scale).
- **E-187/E-188** — Read light hardness from shadow edges and direction from shadow placement; don't confuse softness with brightness or lift every shadow.
- **E-204–E-206** — Choose decisive moments, authentic expression, and legible relationships/context; verify factual captions.
- **E-207** — Direct vs averted gaze is a deliberate choice; don't crop away what explains an averted gaze.
- **E-160** — AI-assisted culling is external-only and needs a human veto; pick expression/timing over technical sharpness.

### Common Mistakes to Guard Against

- "Assuming that touching an edge makes an image incorrectly exposed." (E-002)
- "Treating an editor's clipping preview as proof that the RAW sensor data itself clipped." (E-002)
- "Setting exposure solely by centering the histogram." (E-003)
- "Expecting RAW to recover detail never recorded by the sensor." (E-001)
- "Flattening the only master or failing to back up the catalog or sidecars." (E-027)
- "Editing on an overly bright display and then compensating by making the file too dark." (E-028)
- "Treating a publication release as blanket approval for reshaping." (E-082)
- "Using a generic caption in place of a required label." / "Assuming consent or a small edit makes disclosure unnecessary." / "Letting a platform crop conceal the label." (E-083)
- "Softening wrinkles in an eye-cream result image." / "Digitally lengthening lashes for a mascara effect." / "Assuming a disclaimer cures a misleading visual claim." (E-084)
- "Treating skin blemishes as equivalent to sensor dust." / "Using an AI reconstruction because it looks realistic." / "Assuming disclosure makes a prohibited manipulation acceptable." (E-085)
- "Assuming disclosure overrides a rule." / "Describing a composite only as 'enhanced'." (E-162)
- "Retouching during the first pass." / "Choosing for sharpness alone." / "Deleting rejects before checking coverage." (E-164)
- "Picking technical sharpness over expression or timing." (E-160)
- "Finishing the whole gallery before sending priority images." (E-171)
- "Dividing hands-on time by captures instead of deliveries." / "Quoting active minutes as calendar turnaround." (E-185)
- "Assuming the largest object must be the subject." / "Brightening the subject without checking brighter edges or distractions." (E-186)
- "Confusing light softness with brightness." / "Judging direction by overall brightness rather than by shadow placement." / "Lifting every shadow until the modeling disappears." (E-187/E-188)
- "Equating attention with liking." / "Cropping away the object or space that makes an averted gaze understandable." (E-207)
- "Using burst rate instead of anticipation." / "Choosing the sharpest frame without checking the gesture or relationships." (E-204)
- "Confusing exaggerated expression with authentic emotion." / "Captioning an inferred internal state as fact." (E-205)
- "Assuming an evocative frame explains the event by itself." / "Editing out evidence that changes the meaning." (E-206)
- "Assuming the catalog contains referenced RAW files." / "Mixing finals and masters." (E-166)

### Sub-Iteration & Rollback Protocol

- Pass 0 makes no image changes, so there is nothing to roll back — but **do not start Pass 1** until the intent record exists.
- If the intent is ambiguous, the use class crosses an ethics/disclosure boundary, or the request needs an external-only capability, **stop and ask/agree** (e.g., external HDR merge or cutout, or a different creative deliverable).
- If `inspect` telemetry conflicts with your visual read, trust the eyes for aesthetics and re-run `inspect` after rendering a neutral preview; note the discrepancy (e.g., sky-dominated `neutralSky` making the WB hint unreliable).
- If the user changes destination or use class mid-edit, return to Pass 0 and re-check Pass 8/9 specs.

### Exit Gate Criteria

- [ ] One-sentence intent written: subject, mood, destination, single most important fix.
- [ ] Use class + consent/disclosure obligations recorded; protected elements listed.
- [ ] Capability check done; any external-only step named and agreed.
- [ ] Target key (high/mid/low), aspect/dimensions, and export spec written.
- [ ] Pass plan and budgets set (≤ 10 mask slots, ≤ 48 spots, Look planned for Pass 6).
- [ ] Original path recorded as untouched; recipe/sidecar plan decided.

---

## Pass 1 — Geometry, Framing & Optical Cleanup

### Goal & Why This Order

Fix framing and optical errors **before** tone and colour. In `fs-geom`, geometry (crop, rotation, perspective, lens distortion) and optical corrections (CA, defringe) act on the source image and set the coordinate frame for everything downstream: spots are in source space, masks are mapped through the geometry matrix, and the finishing vignette is **post-crop**. Correcting lens distortion and perspective before cropping matches E-105 → E-106 → E-107; cropping first can lock in wrong geometry or remove pixels needed for straightening. Composition decisions (thirds, leading lines, negative space, figure-ground) belong here because they determine the final frame.

### Pre-Edit Inspection Checklist

1. **Inspect current state** (with the Pass 0 checkpoint recipe if any):
   ```bash
   node scripts/photograph_cli.mjs inspect <photo> --recipe recipe.json
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p1_before.png --long 1280
   ```
   Check output dimensions and aspect; confirm whether the file already has embedded lens corrections (E-105).
2. **Visual checklist:**
   - Horizon level? Check true horizon, not a sloping shoreline or receding architectural edge (E-107).
   - Verticals/horizontals: do building edges, door frames, poles lean? Is convergence from camera tilt or lens distortion? (E-106 vs E-105)
   - Straight lines near corners bowed (barrel) or pinched (pincushion)?
   - Coloured fringes (purple/green) on high-contrast edges near corners at 100% (`render --crop-100 0.05,0.05,0.25` etc.) — E-118/E-119.
   - Corner falloff/vignetting from the lens (distinct from a creative post-crop vignette planned for Pass 7).
   - Crop: dead space, clipped limbs/heads, tangencies, subject placement, headroom, room for gaze (E-207), foreground/background planes (E-200), competing edges.
3. **Destination geometry:** required aspect ratio and pixel dimensions from Pass 0; check that the cropped region retains enough pixels for target output (effective PPI = pixels / print inches — E-122).

### Step-by-Step Photograph Controls & Starting Ranges

Apply in this order; render after each bounded change.

1. **Lens distortion & vignetting (manual profile equivalent — E-105):**
   - `lensDist` [-100,100]: positive corrects barrel distortion, negative corrects pincushion (per `fs-geom`). Start ±5..±20; check straight lines at edges; stop when lines are straight, not when corners bulge.
   - `lensVig` [-100,100]: positive corrects lens vignetting. Start +10..+30 only if corners are darker from the lens; leave intentional falloff alone.
   - Do not use `lensDist` to fix converging verticals (that is `perspV`/`perspH`).
2. **Chromatic aberration & defringe (E-118, E-119):**
   - `ca` [-100,100] (channel scale correction, scaled 0.014 in shader); start ±10..±40; inspect two or more corners at 100%.
   - `defringeP` and `defringeG` [0,100]: apply only if purple/green fringes remain after `ca`; start 10–40, stop when fringe stops drawing attention; check foliage/clothing of similar hue elsewhere.
3. **Perspective / keystone (E-106):**
   - `geo.perspV` [-100,100] for converging verticals (camera tilted up/down); start ±5..±25 for interiors/façades.
   - `geo.perspH` [-100,100] for skewed horizontals; start ±3..±15.
   - Inspect for stretched furniture, people, or room proportions; back off if convergence correction creates unnatural stretching.
4. **Rotation & flips:**
   - `geo.rot` 0–3 (90° steps) for orientation; `geo.flipH` / `geo.flipV` only for genuine mirror/scan needs (not for likeness changes).
   - `geo.angle` [-45,45] fine straightening; typical ±0.3–2°. Rotation crops corners — check for blank/transparent edges or lost subject parts.
5. **Crop & aspect (E-107):**
   - `geo.crop` `[x, y, w, h]` normalized 0..1 (bounds: x ≤ 0.98, y ≤ 0.98, w ≤ 1−x, h ≤ 1−y, min 0.02); `geo.aspect` (`orig|free|1:1|4:5|5:4|3:2|2:3|16:9|9:16`).
   - Composition checks: point of interest / visual hierarchy (E-186), thirds as one option (E-192), leading lines ending at something worth seeing (E-193), frame-within-frame quieter than subject (E-194), true symmetry axis (E-195), visual weight balance by salience (E-196), purposeful negative space (E-197), readable figure-ground contour (E-198), simplify without stripping context (E-199), distinct depth planes (E-200), room for averted gaze (E-207), golden ratio as a comparison test only (E-217).
   - Leave pixels outside the crop untouched (non-destructive); keep crop ratio and minimum pixel needs for output.
6. **Verify geometry:** render fit view and 100% corners (`--crop-100 0,0,0.2`, `0.8,0.8,0.2`), plus `inspect` for output dimensions. Vignette (Pass 7) will be evaluated against this final crop.

### Key Database Techniques

- **E-105** — Lens-profile correction: apply calibrated distortion/vignetting/CA correction, don't double-correct embedded data, don't use it for leaning verticals. Photograph equivalent: manual `lensDist`/`lensVig`/`ca`.
- **E-106** — Guided perspective: correct converging verticals/horizontals from reliable scene lines; don't use genuinely sloped edges; don't over-stretch rooms/people; crop after transform.
- **E-107** — Non-destructive crop and straighten: complete lens/perspective first, rotate on a reliable reference, keep cropped pixels.
- **E-118/E-119** — Lateral CA channel realignment (`ca`), then targeted purple/green defringe (`defringeP`/`defringeG`) only where needed.
- **E-026** — Add a vignette only **after** setting the crop (post-crop `fs-fin`); it's a finishing effect, not lens correction.
- **E-186, E-192–E-200, E-207, E-217** — Composition and framing principles: POI, thirds option, leading lines, frame-within-frame, symmetry, visual weight, negative space, figure-ground, simplify, depth planes, gaze, golden-ratio test.
- **E-076, E-108, E-109, E-158** — External-only geometry: Liquify/reshape (requires explicit approval), focus stacking, panorama stitching, Generative Expand.
- **E-102** — Donor horizon/scale/perspective matching is external compositing (principle for checking horizon/scale in your own crop).

### Common Mistakes to Guard Against

- "Applying a second correction without checking what the file already received." (E-105)
- "Using a lens profile to fix leaning verticals." / "Trying to fix converging verticals with distortion correction alone." (E-105)
- "Using a genuinely sloped edge as a vertical reference." / "Drawing guides on the wrong lines." (E-106)
- "Correcting convergence so strongly that furnishings or people stretch." / "Stretching a small room to look larger." (E-106)
- "Cropping before checking the transform." / "Cropping too tightly before geometry correction." (E-106/E-107)
- "Leveling against a sloping shoreline or receding architectural edge." (E-107)
- "Checking only the center of the frame." (E-118)
- "Using broad desaturation instead of correcting channel alignment." (E-118)
- "Sampling adjacent real color instead of the fringe." / "Widening the hue range until foliage or clothing loses color." (E-119)
- "Using a crop to disguise an off-axis viewpoint that still shows unequal perspective." (E-195)
- "Treating a grid intersection as mandatory." / "Cropping away useful context to meet the grid." (E-192)
- "Assuming viewers will follow the same route." / "Giving a bright line more visual weight than its destination." (E-193)
- "Making the foreground frame brighter or busier than the subject." / "Creating awkward tangencies where the frame touches the subject." (E-194)
- "Counting objects instead of judging their prominence." / "Giving the counterweight equal importance and losing the subject." (E-196)
- "Leaving space without considering its shape or purpose." / "Confusing quiet space with a featureless or clipped background." (E-197)
- "Stripping away everything that gives the subject context." / "Removing real scene elements in documentary work where that would misrepresent the event." (E-199)
- "Equating background blur with spatial depth." / "Letting a foreground object block the main subject." (E-200)
- "Confusing a golden rectangle with subject placement on a spiral." / "Rotating and resizing overlays until some detail happens to fit." / "Interpreting a descriptive fit as causal evidence." (E-217)
- "Applying a slimming preset by default" / "Checking only the body and missing warped background lines" (E-076, for any external reshape)
- "Changing only PPI when the brief specifies pixel dimensions." (E-120, when sizing the crop)

### Sub-Iteration & Rollback Protocol

- One operation per attempt: lens distortion → CA/defringe → perspective → straighten → crop.
- If straightening exposes blank corners or clips the subject, reduce `geo.angle` or widen the crop; if perspective stretches faces/furniture, halve the `perspV`/`perspH` delta or roll back.
- If lens distortion and perspective appear to fight each other, roll back both and solve with one control at a time; never stack compensating errors.
- After 2–3 failed attempts on a geometry control, revert to the checkpoint and accept a less aggressive correction, or note that the source lacks pixels/resolution for the requested framing (don't fake with upscaling — E-137 is external-only).
- Re-check crop after any later change to `lensDist`/`perspV`; always keep the Pass 1 checkpoint as the base for Pass 2.

### Exit Gate Criteria

- [ ] Horizon level (or deliberately tilted) and verticals/horizontals plausible; no unintended keystone.
- [ ] No blank/transparent edges, no clipped subject parts, no lost essential context.
- [ ] Crop matches destination aspect and leaves enough pixels for target output dimensions/PPI.
- [ ] No visible purple/green fringe in corners at 100%; lens distortion/vignette corrected or intentionally retained.
- [ ] Subject placement/hierarchy serves the Pass 0 intent; thumbnail test reads the intended focal point first.
- [ ] Rendered PNG inspected at fit view and 100% corners; `inspect` confirms output dimensions.

---

## Pass 2 — Foundation Lighting & Tone

### Goal & Why This Order

Set the **global tonal baseline** — overall brightness, highlight/shadow separation, endpoints, contrast, and presence — before white balance, masks, or creative colour. E-027 and E-003 make exposure the first tonal decision; E-004–E-006 then recover highlights/shadows and set endpoints; E-008/E-009–E-016 shape contrast and local scale. Keep `temp`/`tint` at 0 and `look: "none"` during this pass so tone is judged on a neutral rendering (WB gain is luminance-normalised in the shader, but colour casts still bias perception; E-003/E-029). Masks in Pass 4 will refine local light; global tone must first be right so local edits don't compensate for a bad baseline.

### Pre-Edit Inspection Checklist

1. **Render the current baseline and clipping preview:**
   ```bash
   node scripts/photograph_cli.mjs inspect <photo> --recipe recipe.json
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p2_before.png --long 1280
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p2_clip.png --long 1280 --clip
   ```
2. **Read telemetry:** `p50` vs target key; `p99`/`fracClip`/`fracHi` for highlight pressure; `p01`/`fracLo` for shadow crush; `p90 − p10` for tonal spread; `darkLow`/`air`/`hazy` for veil; `backlit`/`night` scene guesses.
3. **Look at the PNG:** where is the subject's midtone? Are important whites (clouds, pale fabric, skin highlights) textured or flat? Are dark surfaces readable or blocked? Is there a veiling haze or flat midtone? Are there halos or noise when zoomed?
4. **Decide tonal roles (E-145):** which darks should keep texture, which middle values carry the subject, which lights need detail; decide intended key (high/mid/low — E-024/E-025) and whether histogram endpoints should be used (E-006: not every photo needs pure black/white).

### Step-by-Step Photograph Controls & Starting Ranges

Change in this order, rendering after each bounded delta:

1. **Exposure (E-003):** `exposure` [-5,5].
   - Start from `inspect` `p50`: `autoParams` targets p50 ≈ 0.47 (with a 0.6 factor and a cap keeping the brightest 1% under ~0.93), then round to 0.05 EV. Typical manual range ±0.15–0.6 EV; high-key may go higher, low-key lower.
   - Judge on the main subject's representative tone, not the histogram centre. Recheck `fracClip` after any positive move.
2. **Highlights (E-004):** `highlights` [-100,100], typical −15..−45 for recoverable clouds/pale fabric/skin; auto formula ≈ −clamp((p99−0.88)×300 + fracHi×160 + max(0,ev)×18, 0, 70).
   - Stop when further lowering only turns blank whites grey or introduces magenta/false colour; small speculars/lamps may clip intentionally.
3. **Shadows (E-005):** `shadows` [+10..+40 typical; +22..+55 for backlit frames only where detail is needed]. Auto ≈ clamp(fracLo×80 + (0.2−p10)×110 + lowKeyLift×40, 0, 65). Keep silhouettes and deep accents dark; inspect lifted areas at 100% for noise/banding/colour shift.
4. **Whites & blacks (E-006):** `whites` [−30..+40] (auto ≈ (0.955−p99)/0.25×70), `blacks` [−30..+20] (auto ≈ −(p01−0.025)/0.25×80, hazy floor −18).
   - Adjust `whites` watching highlight clipping; `blacks` watching shadow clipping. Back off if clipping reaches important detail. Don't force pure black/white on misty/soft/compressed renderings.
5. **Contrast (E-008, E-012):** `contrast` [−15..+30]; auto ≈ clamp((0.56−(p90−p10))×80, −5, 28).
   - If endpoints already work and only midtone separation is weak, prefer a restrained `curve.rgb` S-curve (e.g. `[[0,0],[0.25,0.22],[0.75,0.79],[1,1]]`) or parametric bands `pcDa`/`pcLi` rather than moving endpoints.
6. **Parametric / point curves (E-009, E-010, E-012, E-142):**
   - Parametric: `pcSh`, `pcDa`, `pcLi`, `pcHi` [-100,100], split points `pcS1` [5,45] def 25, `pcS2` [30,70] def 50, `pcS3` [55,95] def 75. Use to shape shadows/darks/lights/highlights independently (split-grade digital analogue).
   - Point curve: `curve.rgb` 2–12 `[x,y]` points in 0..1; keep smooth, anchor endpoints, avoid many points. Channel curves `curve.r`/`g`/`b` are for Pass 3 cast correction (E-038), not here.
7. **Presence — detail scale (E-013–E-016):**
   - `texture` [-100,100]: start +4..+10 for fabric/foliage/wood surface detail; negative to quiet distracting patterns; inspect 100% for noise.
   - `clarity` [-100,100]: start +4..+10 for architecture/weathered surfaces; negative (−5..−15) to soften; watch halos at high-contrast boundaries.
   - `dehaze` [-100,100]: only when haze/veil is the problem (`hazy` or `darkLow` > 0.24 with narrow spread): start +8..+25 (auto `clamp((darkLow−0.22)×150, 0, 30)`); negative −5..−20 for intentional atmospheric softness. Don't use as general contrast on clear scenes.
   - Avoid stacking strong `texture` + `clarity` without checking their combined effect.
8. **Key-specific recipes:**
   - **High-key (E-024):** lift midtones (`exposure` +0.2..+0.6, `shadows` +10..+25), protect textured whites (`highlights` −15..−35, `whites` modest), keep a few dark accents for definition.
   - **Low-key (E-025):** lower midtones (`exposure` −0.2..−0.8, `curve.rgb` lower-mid pull), protect the focal highlight (`highlights` −20..−50), keep dark textures separated rather than crushing all to black.
   - **Backlit:** keep global exposure modest (don't blow background), `shadows` +15..+35, `highlights` −20..−40; plan subject lift in Pass 4 (E-005, E-017).
   - **Hazy/flat:** `dehaze` +10..+25, `blacks` −5..−15, `contrast` +5..+15, `clarity` +4..+10; check dark tones/colour.
   - **Night/low-key:** protect lamps/signs (`highlights` −25..−60), don't lift shadows globally into noise; plan `nr`/`nrColor` in Pass 7.
   - **Golden/blue hour (E-190/E-191):** protect sun/sky highlights; keep tonal contrast between warm/cool zones; don't flatten with global shadows lift.

### Key Database Techniques

- **E-003** — Correct overall exposure on a representative subject tone before refining ranges; exposure changes rendering, not captured light.
- **E-004** — Recover highlights by lowering `highlights`; test with brief `exposure` drop only to see if separation survives; stop at grey/magenta.
- **E-005** — Open shadows only where detail is useful; inspect noise/banding/colour at 100%; leave silhouettes dark.
- **E-006** — Set white/black points by intended endpoint, not by rule; use clipping previews on textured surfaces.
- **E-007** — Levels analogue: input endpoints (`blacks`/`whites`), midpoint (`curve.rgb`), output floor/ceiling (lifted black point / lowered white point).
- **E-008** — Global contrast after exposure; don't use it to fix one dull object.
- **E-009/E-010/E-012** — Point curve, parametric regions, restrained S-curve; smooth curves, protect endpoints, check colour shifts.
- **E-011** — Luminosity curve ideal: Photograph's curves are display-space RGB; keep moves restrained or use masked luminance shaping (partial).
- **E-013–E-016** — Local contrast scale (`clarity`/`texture`), surface detail (`texture`), atmospheric veiling (`dehaze`); inspect halos, noise, and depth.
- **E-023** — Tone-map a wide-range master to output range: Photograph's filmic shoulder compresses single-frame highlights; no HDR input.
- **E-024/E-025** — High-key and low-key renditions are deliberate tonal distributions, not over/underexposure.
- **E-142** — Split-grade contrast shaping: adjust shadow separation and highlight separation independently via anchored curves / `pcSh`/`pcLi` (not split toning).
- **E-145** — Zone System thinking: assign textured darks, middle values, textured lights; don't force histogram shape.
- **E-203** — Shape tonal range around the subject; pale/dark scenes need not fill the histogram.
- **E-190/E-191** — Golden-hour and blue-hour planning/tonal balance (protect highlights, keep sky/lamp balance, don't neutralize all cool).
- **E-021/E-182** — HDR merge and astro stacking are external-only pre-processing before this pass.

### Common Mistakes to Guard Against

- "Setting exposure solely by centering the histogram." (E-003)
- "Brightening until the subject looks right without checking highlights elsewhere." (E-003)
- "Confusing a darker white patch with recovered texture." / "Ignoring a magenta or otherwise discolored transition after reconstruction." (E-004)
- "Opening every shadow equally." / "Judging heavily lifted shadows only in a small preview." (E-005)
- "Forcing every picture to contain pure black and pure white." / "Using endpoint controls as substitutes for selective highlight or shadow recovery." (E-006)
- "Confusing input and output endpoint sliders." (E-007)
- "Using global contrast to fix one dull object." / "Mistaking added contrast for a correct exposure." (E-008)
- "Adding so many points that smooth gradients become uneven." / "Assuming a composite RGB curve cannot change the appearance of color." (E-009)
- "Confusing the Tone Curve region sliders with the same-named Basic controls." / "Forgetting that an existing point curve can change the combined result." (E-010)
- "Moving endpoints when only middle-tone separation needs work." / "Making the curve so steep that gentle transitions in the subject look abrupt." (E-012)
- "Boosting noise and fine detail when the larger structures are what need separation." / "Missing halos along strongly backlit edges." (E-013)
- "Using Clarity as a sharpening or focus repair tool." / "Applying a strong global setting when only one area needs definition." (E-014)
- "Amplifying noise or compression artifacts as if they were texture." / "Stacking strong Texture and Clarity without evaluating their combined effect." (E-015)
- "Using Dehaze as a general-purpose contrast slider on a clear scene." / "Removing atmospheric depth or overlooking blocked shadows." (E-016)
- "Pushing exposure until pale subject detail disappears." / "Removing all tonal separation between the subject and its background." (E-024)
- "Darkening the whole frame and losing the focal highlight." / "Forcing every dark surface to pure black." (E-025)
- "Treating HDR merge and tone mapping as the same operation." / "Applying enough local contrast to create halos or give equally strong detail to every region." (E-023)
- "Assigning fixed RGB values to traditional zones." / "Using clipping indicators as an aesthetic target." / "Expecting a curve to restore missing capture detail." (E-145)
- "Forcing every histogram to reach both endpoints." / "Confusing deep shadows with accidental clipping." / "Increasing global contrast when only the subject needs it." (E-203)
- "Assuming the window lasts exactly 60 minutes." / "Assuming low sun always produces soft shadow edges." (E-190)
- "Arriving after the sky has gone black." / "Assuming a tripod freezes moving subjects." (E-191)

### Sub-Iteration & Rollback Protocol

- Order of attempts: `exposure` → `highlights`/`shadows` → `whites`/`blacks` → `contrast`/curve → presence.
- If a positive exposure move clips important highlights, split the intent: restore exposure and recover highlights instead, or plan a Pass 4 subject mask for backlit subjects.
- If `highlights` at −45 still shows a flat grey patch, the file has no more detail — roll `highlights` back to the last version with separation and accept clipping (E-004).
- If lifted shadows show distracting noise/banding, lower `shadows` and note that Pass 7 NR may help; don't sharpen or over-dehaze to compensate.
- If `clarity`/`dehaze` produces halos or unnatural depth, halve the delta; after 2–3 failed attempts revert to checkpoint and solve locally with a mask in Pass 4 instead.
- Keep the Pass 2 checkpoint; never carry a noisy/haloed curve into Pass 3.

### Exit Gate Criteria

- [ ] Main subject reads at the intended key (p50/histogram shape matches intent, not forced to both endpoints).
- [ ] Important highlights hold texture; `fracClip` is limited to acceptable speculars/lamps (or clipping is deliberate and documented).
- [ ] Important shadows show detail without crushed blacks or obvious noise/banding.
- [ ] No halos from `clarity`/`dehaze`; tonal transitions look natural.
- [ ] Histogram shape matches high/mid/low-key intent; `p01`/`p99` and `--clip` reviewed.
- [ ] Rendered PNG inspected at fit view + 100% (shadows/highlights/skin); telemetry agrees.

---

## Pass 3 — White Balance & Color Correction

### Goal & Why This Order

Make **neutrals believable and skin plausible** before creative colour. The shader applies `wbGain(temp, tint)` scene-referred before Look matrix and OKLab colour, so WB errors propagate into every later colour decision (E-029, E-189). Global WB handles one dominant illuminant; mixed-light zones and local skin casts are corrected with masks in Pass 4 (E-039, E-040). Keep `look: "none"`, `hsl`/`grade` zero, and `vibrance`/`saturation` 0 so this pass corrects rather than styles (E-037 is Pass 6).

### Pre-Edit Inspection Checklist

1. **Telemetry + render:**
   ```bash
   node scripts/photograph_cli.mjs inspect <photo> --recipe recipe.json
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p3_before.png --long 1280
   ```
   Read `neutral` (linear RGB of near-greys), `neutralFrac`, `neutralSky`, `mean`, `chroma`.
2. **Visual WB read:**
   - Known neutrals: white/grey clothing, walls, clouds, paper, product packaging; do they look neutral or tinted?
   - Skin: plausible warm orange-pink, not green/grey/magenta; check all visible people; don't use blush/glare/deep shadow as reference (E-040).
   - Sky/foliage: blue sky cyan/blue (not purple/green); foliage green (not yellow/cyan).
   - Mixed light: window daylight vs tungsten lamps, neon vs streetlight, shade vs sun; note which zones need local correction in Pass 4.
   - Mood check: is the cast intentional (sunset, candlelight, twilight, tungsten)? Preserve or partially restore it (E-029, E-189, E-191).
3. **Decide strategy:** neutral accuracy (product/portrait/reproduction) vs atmosphere preservation (golden hour, blue hour, night). Note the reference neutral surface used.

### Step-by-Step Photograph Controls & Starting Ranges

1. **Global temperature (blue–yellow) — E-029:** `temp` [-100,100].
   - Telemetry hint (from `autoParams`, treat as clue only): `t = (log2(B) − log2(R)) / 1.2`, `conf = clamp((neutralFrac − 0.035)/0.12, 0.3, 1) × 0.85`, `T = round(clamp(t × 100 × conf, −40, 40))`. Ignore if `|T|` and tint hint are both tiny (< 2.5 combined) or if `neutralSky > 0.5` (sky-dominated neutrals mislead WB).
   - Manual: start ±3..±15 in small steps; look at known neutrals and skin; stop when plausible, not necessarily perfectly neutral.
2. **Global tint (green–magenta) — E-029:** `tint` [-100,100].
   - Telemetry hint: `ti = 2 × (log2(G) − log2(R) − 0.5 × t)`, `Ti = round(clamp(ti × 100 × conf, −25, 25))`.
   - Fix residual green (negative/positive as needed) or magenta; temperature cannot fix a green cast alone.
3. **Atmosphere check (E-189, E-191):** If the scene's warmth/coolness carries the mood (sunset, candlelight, blue hour), restore part of the original cast (roughly 30–50% back) instead of full neutralization. Don't neutralize all cool blue-hour sky or tungsten ambience.
4. **Tone-dependent cast correction (E-038):** Use `curve.r` / `curve.g` / `curve.b` only for casts confined to shadows/mids/highlights after global WB is right. Small anchored moves (e.g. +0.01..+0.03 in the affected input range); keep smooth, toggle with `--pair`/`--split` to compare.
5. **Neutral reference workflow (E-030):** If a grey-card/neutral frame exists, read its `inspect` neutral or compare rendered patch to neutral and transfer the same `temp`/`tint` to frames with identical light. Don't sample specular highlights, tinted walls, or brightened paper.
6. **Local corrections deferred to Pass 4:**
   - Mixed lighting by illumination zone (E-039): set global WB for the key light; plan masks for the second light with `MaskAdj.temp`/`tint` (±5..±25) feathered at overlap.
   - Local skin cast (E-040): plan a skin mask with small `MaskAdj.temp`/`tint`/`hue`/`saturation` (±3..±15); never use a universal skin hue/RGB value.
   - Skin hue validation: visual check against the orange skin line in OKLab (~52° hue; E-053 vectorscope is external-only; `inspect` chroma/mean are supporting clues only).
7. **Keep creative controls off:** `look: "none"`, `lookAmt` irrelevant, `vibrance`/`saturation` 0, `hsl` zero, `grade` zero. Don't stack a Look to "warm it up" — that belongs to Pass 6 after correction.
8. **JPEG caution (E-001):** Keep WB/curve moves conservative on JPEG; large channel curve shifts can amplify banding/artifacts.

### Key Database Techniques

- **E-029** — Temperature (blue–yellow) + Tint (green–magenta) separately; balance the dominant light; restore some warmth/coolness if it belongs to the scene.
- **E-030** — Grey card/known neutral under subject light; copy the balance to same-light frames; reshoot target when light changes.
- **E-031/E-032/E-052** — Camera input profiles and ColorChecker/DCP profiling are external-only; note that a raw input profile is not an export colour space and a neutral sample only sets WB.
- **E-038** — RGB channel curves correct tone-dependent casts with smooth transitions; small moves, anchors, check neutrals/clipping.
- **E-039** — Mixed lighting: global WB for main subject, local masked `temp`/`tint` for second illuminant; feather overlap; don't set a global compromise that leaves the subject wrong.
- **E-040** — Local skin colour: set profile/WB first, compare normally lit skin, mask skin excluding lips/brows, use local tint/colour range; preserve natural variation.
- **E-053** — Vectorscope skin-tone line is a hue reference, not a saturation/brightness target; Photograph has no vectorscope (external check).
- **E-189** — White balance for accuracy vs atmosphere: neutral reference for colour-critical work; preserve/selectively correct mood casts.
- **E-191** — Blue hour: keep the cool ambient sky while balancing warm practicals; don't neutralize all cool colour.
- **E-001** — RAW vs JPEG latitude; conservative corrections on JPEG.

### Common Mistakes to Guard Against

- "Trying to fix a green cast with Temperature alone." (E-029)
- "Neutralising intentional sunset or candlelight colour." (E-029)
- "Sampling a specular highlight, tinted wall or brightened paper." / "Assuming every grey exposure card is suitable for colour measurement." / "Using a target frame lit differently from the subject." (E-030)
- "Setting a global compromise that leaves the subject wrong." / "Drawing a sharp boundary through a gradual light transition." / "Expecting white balance to restore clipped channels or colour information the light never revealed." (E-039)
- "Using a universal RGB or hue value for all skin." / "Correcting genuine redness as if it were always a cast." / "Making a global orange adjustment to fix one face." (E-040)
- "Moving the composite curve and expecting a selective cast correction." / "Adding too many points and creating abrupt tonal changes." / "Neutralising shadows that are intentionally coloured." (E-038)
- "Reading the entire frame as if the trace were all skin." / "Using one target saturation for everyone." / "Treating the vectorscope as a measure of skin exposure." (E-053)
- "Sampling a clipped white highlight." / "Neutralizing a cast that carries the mood." / "Expecting one setting to fix mixed lighting everywhere." (E-189)
- "Neutralizing all the cool color in editing." (E-191)
- "Using a universal chart such as 'blue means calm'." / "Mistaking strong saturation for a clearer emotional message." (E-202, when tempted to grade instead of correct)
- "Sampling a clipped white patch." / "Using a chart shot under different light." (E-174, product colour work)
- "Expecting a camera-matching profile to be a measured calibration." / "Applying a profile built for another sensor." (E-031, if relying on external profiles)

### Sub-Iteration & Rollback Protocol

- Adjust `temp` first (1–2 attempts), then `tint` (1–2 attempts), checking neutrals and skin each time. If skin and neutrals conflict, decide which is the key subject (E-039) and plan a Pass 4 local mask for the other.
- If neutralizing the cast kills the scene's mood, roll back halfway and keep a deliberate residual cast (E-189).
- If a channel curve correction creates abrupt transitions or changes overall contrast, revert it and limit the correction to a smaller anchored move or to a Pass 4 mask.
- If JPEG banding/artifacts appear, reduce the move and note the limitation (E-001).
- Keep the Pass 3 checkpoint; Pass 4 masks add to these globals, so never leave a cast you intend a mask to fight without noting it.

### Exit Gate Criteria

- [ ] Known neutrals look believable (or deliberately toned for mood), with no obvious green/magenta cast on the main subject.
- [ ] Skin reads plausible for every person; no universal hue forced; intentional makeup/lighting colour preserved.
- [ ] Sky/foliage plausible; mixed-light zones noted for Pass 4 masks.
- [ ] Any channel-curve move is small, smooth, anchored, and doesn't introduce clipping/abrupt transitions.
- [ ] Creative controls remain neutral (`look: "none"`, vibrance/saturation 0, grade zero).
- [ ] Rendered PNG inspected at fit + 100% on skin/neutrals; telemetry neutral/mean supports the read.

---

## Pass 4 — Local Masking, Lighting Sculpting & Focus Separation

### Goal & Why This Order

Direct the viewer's eye with **local light, depth, and colour** after the global baseline is clean (E-027, E-017). Masks are evaluated inside `fs-dev` and add per-pixel deltas to global parameters before develop, so a mask `exposure`/`shadows`/`dehaze`/`temp` is relative to the Pass 2/3 baseline; mask `blur` selects blur-pyramid levels for focus separation; mask `sharpen` adds to global sharpening; mask `noise` does edge-aware local NR. Do this before Pass 5 retouching so skin/spots are judged in final local lighting, and before Pass 6 grading so the grade sits on a shaped image. **Hard budget: 10 mask slots total including every boolean component.**

### Pre-Edit Inspection Checklist

1. **Inspect with the current recipe and plan slot budget:**
   ```bash
   node scripts/photograph_cli.mjs inspect <photo> --recipe recipe.json
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p4_before.png --long 1280
   ```
2. **Visual read:** where does the eye go first (Pass 0 POI)? Is the subject darker than the background (backlit)? Are there bright distractions at edges? Does the background compete in tone/colour/detail? Are there mixed light zones (window vs lamp, neon vs shade)? Is the skyline/hair edge complex?
3. **List needed masks** (head + components) and count slots:
   - Portrait: subject/skin (1) + background (1) + eyes (1) + teeth (1) + radial dodge/burn (1) = 5 slots.
   - Landscape: sky (1) + linear foreground (1) + radial light (1) = 3 slots.
   - Mixed lighting: subject (1) + window/daylight zone (1) + warm lamp zone (1) = 3 slots.
   - Remember each `add`/`sub`/`int` component consumes a slot; combine or reuse before adding.
4. **Check auto-mask support:** `sky`, `subject`, `skin`, `background`, `object` (object needs `--point u,v`). For complex edges plan `--refine` and `edgeShift`/`edgeFeather`.

### Step-by-Step Photograph Controls & Starting Ranges

1. **Create the head mask** (one per attempt):
   ```bash
   node scripts/photograph_cli.mjs auto-mask <photo> --recipe recipe.json \
     --kind sky --refine --edge-shift 0 --edge-feather 5 \
     --name "Sky" --out-recipe recipe.json --overlay-out mask_sky.png
   ```
   - Kinds: `sky` (E-091), `subject` (E-090), `skin` (portrait/skin colour), `background`, `object` with `--point u,v` (E-090).
   - Inspect the overlay PNG (`--mask-overlay <idx:ruby|bw|outline>` in `render`) at fit and 100% before applying adjustments.
2. **Refine / combine:**
   - `--refine`, `edgeShift` [-50,50] (inward/outward shift), `edgeFeather` [0,100]; raster masks are 768×768 over source UV.
   - Boolean components: `--op add|sub|int --group <headIdx>`; e.g. subtract trees/roof from sky (`sub`), intersect object with `color` mask (E-035). `groupInvert` flips the combined group; `invert` flips a single mask; `opacity` 0..100; `on` toggles.
   - Manual types in recipe JSON: `linear` (`p0`, `p1` normalized, default [0.5,0.2]→[0.5,0.55]) for sky/foreground gradients (E-019); `radial` (`c`, `r` [0.01,3], `rot` ±180, `feather` 0..100 def 55) for light pools (E-020); `lum` (`lo`/`hi` 0..100, `smooth` 0..100 def 30) for tonal masks (E-018); `color` (`lab` [L 0..1, a/b -0.5..0.5], `tol` 1..100 def 30) for sampled colours (E-034/035); `layer` for an adjustment layer group head.
3. **Apply only `MaskAdj` fields (16 fields):**
   - `exposure` [-4,4], `contrast`/`highlights`/`shadows`/`whites`/`blacks`/`temp`/`tint`/`hue`/`saturation`/`texture`/`clarity`/`dehaze`/`sharpen` [-100,100], `noise`/`blur` [0,100].
   - **No local vibrance, curve, HSL, grade, or Look.** Use `saturation`/`hue` for local colour; use `type: "layer"` groups for local tone with boolean components.
4. **Typical starting ranges (render after each):**
   - **Subject lift (backlit):** `exposure` +0.25..+0.6 (up to +0.8–1.2 for strong backlight per `subjectLift` logic: target ~0.52, backlit EV clamp 0.6–1.5, shadows +22, contrast +8); non-backlit subject +0.1..+0.3, contrast +5..+10, clarity +4..+8.
   - **Sky control:** `exposure` −0.15..−0.4, `dehaze` +10..+20, `saturation` +5..+15, `highlights` −10..−30 (auto fixRecipe sky: exposure −0.3, dehaze 15, sat 8; with `saturday` Look clamp sky exposure to −0.15).
   - **Background separation:** `exposure` −0.1..−0.3, `blur` 30..60 (start 30–45 for natural falloff; `fs-dev` blends through blur pyramid via smoothstep), `clarity` −5..−15, `saturation` −5..−15, `texture` −5..−10. Keep subject edges clean; avoid cutout halos (E-152 partial).
   - **Radial dodge/burn:** `exposure` ±0.1..±0.3 with high feather (60–85); invert if the effect lands on the wrong side (E-020).
   - **Linear sky/foreground:** sky `exposure` −0.2..−0.5 / `highlights` −15..−30; foreground `exposure` +0.2..+0.5 / `shadows` +10..+30; align gradient with the actual light transition (E-019).
   - **Luminosity masks:** highlights `lo` 55–85, `hi` 100, `smooth` 25–45 for clouds/specular control; shadows `lo` 0–15, `hi` 30–50 for dark-area shaping (E-018).
   - **Mixed lighting zones (E-039):** second-illuminant mask `temp`/`tint` ±5..±25, feather overlap; local skin `temp`/`tint`/`hue`/`saturation` ±3..±15 (E-040, E-066).
   - **Eyes / teeth / facial features:** iris/eye radial or tiny brush `exposure` +0.05..+0.15, `texture` +5..+15, `sharpen` +10..+30 (E-069); eye whites `saturation` −5..−15, small `tint`/`hue` (E-070); teeth `saturation` −10..−25, optional `exposure` +0.05..+0.15 (E-071); under-eye radial `exposure` +0.1..+0.25 high feather (E-067); broad facial dodge/burn ±0.05..0.2 (E-064); micro ±0.03..0.1 (E-063).
   - **Focus separation (E-114, E-152):** subject `sharpen` +10..+30, background `blur` 30..60; check 100% edges and transition.
   - **Landscape single-RAW (E-172):** sky mask + foreground gradient + local dehaze; subtract trees/ridgelines from sky.
5. **Verify each mask:** render with `--mask-overlay <idx:ruby|bw|outline>` and 100% crops on boundaries (hair, glasses, skyline, branches, product edges); toggle masks off/on; check no halo, spill, visible transition, or double-counted adjustment. Check total slot count ≤ 10.

### Key Database Techniques

- **E-017** — Dodge/burn to direct attention and shape form: separate soft brush masks, build exposure in passes, check fit + close.
- **E-018** — Luminosity masks (`lum` `lo`/`hi`/`smooth`) target lights/darks/bands; combine spatially when unrelated areas share tone.
- **E-019/E-020** — Linear gradient for edge-to-edge transitions; feathered radial for off-centre pools of light; avoid narrow stripes/too little feather.
- **E-090/E-091** — Subject/object selection and sky selection via `auto-mask`; inspect overlay for gaps/spill, refine.
- **E-092/E-093/E-094** — Non-destructive masks, edge refinement, hair/fur edge refinement (raster/refine partial).
- **E-097** — Blend-If tonal masking analogue: `lum` mask with smooth falloff.
- **E-035** — Recolour one object with spatial head mask + `int` `color` range component + `MaskAdj.hue`/`saturation`.
- **E-039/E-040** — Mixed lighting by illumination zone; local skin colour without flattening.
- **E-063/E-064/E-067/E-069/E-070/E-071** — Micro/broad dodge-burn, under-eye, iris/catchlight, eye-white, teeth via small masks.
- **E-140/E-141** — Darkroom dodging/burning analogues: feathered mask exposure up/down; don't hard-mask soft transitions or burn every corner.
- **E-152/E-159** — Synthetic depth of field (`MaskAdj.blur`, partial) and depth-aware relighting (subject/background masks + exposure, partial).
- **E-157** — AI-assisted masking with manual refinement; verify each synced mask individually.
- **E-172** — Single-RAW landscape local tonal control: sky mask + gradient + local dehaze; watch ridge halos.
- **E-198** — Figure-ground separation via local tone/focus; fix bright mergers instead of just blurring.

### Common Mistakes to Guard Against

- "Drawing obvious streaks with a hard or full-strength stroke." / "Brightening shadows in a way that contradicts the scene's light direction." (E-017)
- "Expecting a brightness-based mask to recognize objects." / "Narrowing the mask so much that its falloff becomes visible." (E-018)
- "Making the fade so narrow that it looks like a stripe." / "Darkening trees or buildings just because they extend into the sky." (E-019)
- "Using too little feathering." / "Applying the effect to the wrong side of the ellipse." (E-020)
- "Treating the overlay as proof that the selection is accurate." / "Amplifying a small edge error with a large exposure change." / "Assuming a synced mask works on every frame." (E-157)
- "Assuming the detected subject is the one the client intended." / "Missing background trapped between limbs, handles, or spokes." (E-090)
- "Darkening the sky enough to expose halos along the skyline." / "Missing sky visible between branches or through openings." (E-091)
- "Softening a hard object edge until it becomes visibly transparent." / "Painting on the pixel layer by accident." (E-092)
- "Judging the edge from marching ants alone." / "Using global Feather to hide a problem confined to one corner." (E-093)
- "Brushing well inside solid hair and making it transparent." / "Confusing background color spill with missing strands." (E-094)
- "Leaving a visible transition at the mask boundary." / "Sharpening the whole subject instead of the intended features." (E-114)
- "Darkening the sky enough to expose halos along the skyline." / "Creating halos along a ridge." / "Lifting all shadows to the same brightness." (E-172)
- "Brightening every pore shadow." / "Retouching only with the check layer on." / "Lifting the subject's overall skin tone instead of correcting local spots." (E-063)
- "Forcing both sides of the face to match." / "Erasing the natural nose or cheek shadow." / "Brightening dark skin toward an unrelated reference." (E-064)
- "Making a bright stripe under the eye." / "Using cheek texture to replace the lower lid." / "Forcing identical correction on both eyes." (E-067)
- "Sharpening the entire eye socket." / "Turning the pupil gray." / "Making both eyes equally bright despite directional light." (E-069)
- "Painting white over the sclera." / "Desaturating the tear duct and lids." / "Removing all veins and shading." (E-070)
- "Whitening gums and gaps." / "Making teeth blue-gray." / "Making every tooth the same brightness." (E-071)
- "Using one reference hue for several people." / "Uniforming natural cheek color away." / "Letting the mask spill onto lips or blond hair." (E-066)
- "Blurring every background object by the same amount." / "Leaving cutout halos around hair." / "Adding conspicuous bokeh to a scene with no plausible bright sources." (E-152)
- "Brightening the subject while leaving incompatible reflections or shadows." / "Ignoring a visible depth boundary." / "Using relighting to disguise missing capture detail." (E-159)
- "Blurring the background without fixing a bright merger." / "Adding a visible halo while trying to separate the subject." (E-198)
- "Setting a global compromise that leaves the subject wrong." / "Drawing a sharp boundary through a gradual light transition." (E-039)
- "Holding the darkroom paddle still." / "Using a hard digital mask on a soft lighting transition." / "Lifting shadows until noise dominates." (E-140)
- "Leaving a dark line at a horizon." / "Burning every corner by habit." / "Expecting a featureless clipped highlight to regain texture." (E-141)

### Sub-Iteration & Rollback Protocol

- One mask per attempt: create head → inspect overlay → refine edges → apply small `adj` → render + inspect. Never add two masks and then adjust both blindly.
- If an edge error is visible at 100%, fix the mask (`--refine`, `edgeShift`, `edgeFeather`, `sub`/`int` component) **before** increasing the adjustment; large exposure deltas amplify small mask errors.
- If a sky/ridge halo appears, lower `dehaze`/`exposure` deltas or subtract foliage/buildings; if it persists after 2–3 attempts, roll back and accept the global Pass 2 result.
- If the slot budget is full, simplify: merge roles (e.g. one subject mask carrying exposure + clarity), remove masks that don't visibly earn their slot, or choose a linear/radial gradient instead of a raster mask.
- If two attempts with one mask type fail, switch type (radial ↔ brush ↔ lum ↔ linear) rather than pushing the same mask; roll back to checkpoint if local light starts contradicting the scene's light direction.
- Keep the Pass 4 checkpoint; Pass 5 spots/retouch and Pass 6 grading build on it.

### Exit Gate Criteria

- [ ] Focal subject reads first at fit view and thumbnail; local light follows the scene's light direction.
- [ ] Background/focus separation is natural; no visible mask edges, halos, spill, or cutout rings at 100%.
- [ ] Every mask is on and earns its slot; total slots ≤ 10 (including boolean components).
- [ ] Overlay inspected for each mask (`--mask-overlay`); sky/hair/glasses/ridge boundaries clean.
- [ ] Local colour/skin corrections plausible; no local adjustment exceeding ±1 EV without backlit rationale (mask `exposure` max ±4 allowed but justify).
- [ ] No local contrast/clarity/dehaze artefacts; rendered PNG inspected at fit + 100% crops.

---

## Pass 5 — Cleanup & Subject Retouching

### Goal & Why This Order

Remove **transient distractions** and refine the subject **without changing identity or documentary content**. Spots run in `fs-geom` before NR and develop, so they are tone-matched to the source pixels (`g` 0.5–2; `c: 1` hard clone); masks in Pass 4 already established the final local light, so skin/eye/teeth adjustments here sit in the right lighting context. E-058 triage governs what may be touched; E-082–E-085 and E-162 govern consent/disclosure. Photograph has no Liquify, frequency separation, generative fill, or AI retouch — those are external-only (E-065, E-076, E-079–E-081, E-086–E-089, E-169, E-175).

### Pre-Edit Inspection Checklist

1. **Render 100% crops of critical areas:**
   ```bash
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p5_face.png --crop-100 0.35,0.25,0.3
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p5_sky.png --crop-100 0.6,0.05,0.25
   node scripts/photograph_cli.mjs inspect <photo> --recipe recipe.json
   ```
   Check face/skin, eyes, teeth, hair edges, product labels, sky/corners for sensor dust, and background for small distractions.
2. **Triage every mark (E-058):** transient blemish/dust/litter vs permanent freckle/mole/scar/expression line vs meaningful documentary detail. Remove only what distracts from expression/intended focal point; keep likeness.
3. **Ethics/consent check:** is retouching permitted by the brief/use class? Documentary/editorial limits (E-085), cosmetic claims (E-084), disclosure thresholds (E-083), approval for material changes (E-082, E-162).
4. **Spot budget:** count needed spots (≤ 48). Choose donors on the same plane, texture scale, lighting, and edge direction.

### Step-by-Step Photograph Controls & Starting Ranges

1. **Small blemishes / dust / spots — `spots` (E-059–E-061):**
   - Each spot: `{x, y, r, dx, dy, g, c?}` — `x,y` 0..1 source coords; `r` 0.003–0.2 (just larger than the mark); `dx,dy` offset to donor (typically 0.02–0.08); `g` 0.5–2 tone match (start 1.0; adjust ±0.05–0.2 if patch is darker/lighter); `c: 1` for hard clone (seams/outlines/edges), omit `c` for tone-matched heal (skin/dust/smooth areas).
   - One dab/spot per defect; don't paint over a whole cheek or group of spots with one oversized spot; resample donor for adjacent spots to avoid repeating texture.
   - Verify each spot at 100% (`--crop-100` around the location); if tone/texture/edge mismatches, delete the spot and choose a new donor or switch heal↔clone.
2. **Skin texture/tone refinement via masks (after Pass 4 subject/skin mask):**
   - Softening (use sparingly, never plastic): skin mask `texture` −5..−20, `clarity` −3..−10, `noise` 5..20 (edge-aware local NR), `blur` 0..15 (only if needed; high risk of plastic look). Keep pores/expression; check at 100% and delivery size.
   - Even tone / colour: skin mask `temp`/`tint` ±3..±10, `hue` ±3..±10, `saturation` ±5..±15 (E-066, E-040); exclude lips/eyes/hair; preserve blush and per-person variation.
   - Facial form dodge/burn: broad radial/brush `exposure` ±0.05..±0.2 (E-064); micro `exposure` ±0.03..±0.1 on tiny spots (E-063); under-eye radial `exposure` +0.1..+0.25 high feather (E-067).
3. **Facial details:**
   - Eyes/iris (E-069): small radial/brush mask on iris, `exposure` +0.05..+0.15, `texture` +5..+15, `sharpen` +10..+30; keep catchlight position and lit/shaded difference.
   - Eye whites (E-070): brush mask excluding iris/lids/tear duct, `saturation` −5..−15, small `tint`/`hue`, optional `exposure` +0.05..+0.1; keep curvature/shading.
   - Teeth (E-071): brush mask excluding gums/lips/gaps, `saturation` −10..−25, optional `exposure` +0.05..+0.15; keep warm notes and tooth-to-tooth differences.
4. **Wrinkles, lips, flyaways, makeup (E-068, E-072–E-074, partial):**
   - Use small healed/cloned `spots` on the most distracting segments only; preserve expression lines, lip ridges, hair silhouette, makeup shimmer/finish. Don't remove permanent features without approval.
   - Hair gaps/locks (E-075), donor blink repair (E-169), frequency separation (E-065), Liquify (E-076), generative/Content-Aware (E-086–E-089), AI/PortraitPro/scripted panels (E-079–E-081) are **external-only**.
5. **Simple distraction removal:** cables/litter/small marks can be healed/cloned with `spots` only when a clean donor exists; otherwise state that removal needs an external editor (and check documentary rules).
6. **Check counts:** spots ≤ 48, masks ≤ 10 slots; all edits remain in recipe JSON; original untouched.

### Key Database Techniques

- **E-058** — Blemish triage and texture preservation: pores, freckles, scars, moles, expression lines can be part of appearance; heal discrete blemishes, dodge/burn small tonal shadows when texture is fine.
- **E-059** — Automatic spot healing analogue: `spots` with `g` heal, small radius; don't repeat failed dabs; switch donor/tool when edge pulls in.
- **E-060** — Sampled healing analogue: explicit `dx`/`dy` donor on comparable texture/plane/scale; short strokes/resample.
- **E-061** — Clone Stamp analogue: `spots` with `c: 1` for edges/patterns; firm edge, resample, match lighting zone.
- **E-062** — Patch repair is partial (circular spots only); avoid patching across lips/hair.
- **E-063/E-064** — Micro and broad dodge/burn for skin luminosity and facial form; preserve light direction.
- **E-066** — Masked skin-tone uniformity: local hue/sat/temp corrections, preserve intentional variation.
- **E-067** — Under-eye shadow softening: feathered partial lift, keep some shadow.
- **E-068** — Partial healing of wrinkles/expression lines: blend back, preserve expression/age cues.
- **E-069–E-071** — Iris/catchlight, eye-white colour, natural teeth whitening: small masks, colour before brightness, keep natural differences.
- **E-072–E-074** — Makeup/lip/flyaway cleanup: same-region donors, preserve finish/texture/silhouette (partial).
- **E-075/E-076/E-079/E-080/E-081/E-086–E-089/E-169** — External-only: hair-gap reconstruction, Liquify, Neural Filters, PortraitPro, scripted panels, Content-Aware/Remove/Generative Fill, blink repair.
- **E-065** — Frequency separation is external-only; masked `texture`/`clarity`/`noise` are restrained alternatives.
- **E-077** — Natural-finish QC at 100% and delivery size.
- **E-078** — Layered high-end beauty workflow: keep baseline, separate cleanup/local/colour/finish, prove before approval (recipe passes approximate).
- **E-168** — Texture-preserving portrait retouch: separate pixel repairs from brightness corrections; toggle retouch.
- **E-082–E-085, E-162** — Consent, disclosure, truthful claims, documentary limits.

### Common Mistakes to Guard Against

- "Treating pores and freckles as noise." / "Removing permanent features by default." / "Making edits visible only at extreme zoom." (E-058)
- "Using one oversized stroke for a group of spots." / "Trying to repair a failed dab by repeatedly painting over it." / "Brushing over a whole cheek." / "Sampling across a hard edge." (E-059)
- "Sampling texture from a different plane or scale." / "Healing across both sides of a high-contrast boundary." / "Reusing one donor repeatedly." (E-060)
- "Reusing the same sample until a pattern becomes obvious." / "Using a soft brush to reconstruct a sharp contour." / "Copying from a different lighting zone." (E-061)
- "Reversing Source and Destination." / "Dragging to smoother skin with mismatched pore detail." / "Patching across lips or hair." (E-062)
- "Brightening every pore shadow." / "Retouching only with the check layer on." / "Lifting the subject's overall skin tone instead of correcting local spots." (E-063)
- "Forcing both sides of the face to match." / "Erasing the natural nose or cheek shadow." / "Brightening dark skin toward an unrelated reference." (E-064)
- "Using the wrong bit-depth recipe." / "Sampling the composite when editing the texture layer." / "Blurring across a feature boundary." / "Using a fixed radius across resolutions." (E-065)
- "Using one reference hue for several people." / "Uniforming natural cheek color away." / "Letting the mask spill onto lips or blond hair." (E-066)
- "Making a bright stripe under the eye." / "Using cheek texture to replace the lower lid." / "Forcing identical correction on both eyes." (E-067)
- "Erasing every crease." / "Using one opacity for unrelated lines." / "Sampling a smooth cheek for fine eyelid texture." (E-068)
- "Sharpening the entire eye socket." / "Turning the pupil gray." / "Making both eyes equally bright despite directional light." (E-069)
- "Painting white over the sclera." / "Desaturating the tear duct and lids." / "Removing all veins and shading." (E-070)
- "Whitening gums and gaps." / "Making teeth blue-gray." / "Making every tooth the same brightness." (E-071)
- "Sharpening a deliberately diffused makeup edge." / "Erasing shimmer as if it were noise." / "Recoloring a campaign product without approval." (E-072)
- "Using cheek texture on the lip." / "Erasing all vertical lip lines." / "Repeating one donor ridge across the mouth." (E-073)
- "Treating every stray strand as a defect." / "Sampling background color into the hairline." / "Leaving short broken stubs after tracing a strand." (E-074)
- "Cloning the same curl several times." / "Filling every opening in the hairstyle." / "Quietly changing the subject's hairline." (E-075)
- "Applying a slimming preset by default." / "Checking only the body and missing warped background lines." / "Assuming approval removes disclosure obligations." (E-076)
- "Keeping the effect on every detected face at the same strength." / "Judging only the filter preview." / "Assuming all Neural Filters process locally." (E-079)
- "Trusting a preset without checking each face." / "Changing proportions unintentionally." (E-080)
- "Running every button as a fixed recipe." / "Failing to verify an automated frequency split." (E-081)
- "Using an AI reconstruction because it looks realistic." / "Treating skin blemishes as equivalent to sensor dust." / "Assuming disclosure makes a prohibited manipulation acceptable." (E-085)
- "Accepting invented letters, reflections, or architectural details." / "Assuming a plausible fill is evidence of what was behind the removed object." (E-089)
- "Erasing permanent features without approval." / "Repeating the same cloned texture." / "Removing natural cheek or eye-socket shading." (E-168)
- "Using a donor with a different head angle." / "Masking too much of the face." / "Missing doubled eyeglass frames." (E-169)
- "Reviewing only at high magnification." / "Assuming visible pores prove the face is not over-retouched." / "Leaving a diagnostic layer enabled." (E-077)
- "Flattening before approval." / "Grading each frame in isolation." / "Making product changes before confirming what the image must represent." (E-078)
- "Softening wrinkles in an eye-cream result image." / "Digitally lengthening lashes for a mascara effect." / "Assuming a disclaimer cures a misleading visual claim." (E-084)

### Sub-Iteration & Rollback Protocol

- Work one region at a time (forehead, under-eye, lip, sky spot). After each spot or small mask change, render a 100% crop around it and inspect.
- If a spot patch mismatches (tone, texture scale, edge), remove that spot and retry with a new donor or switch heal↔clone; never paint over a failed spot repeatedly.
- If skin looks waxy/plastic, roll back `texture`/`clarity`/`noise`/`blur` deltas one step and re-check at delivery size; if a mask spills onto lips/eyes/hair, subtract with a component or shrink/feather the mask.
- If likeness or expression changes (wrinkle removal, hairline, face shape), roll back to checkpoint — identity is protected.
- If the request needs Liquify/frequency separation/generative/AI retouch/blink repair, stop and state the external-only limitation (with consent/disclosure implications).
- Keep the Pass 5 checkpoint; Pass 6 grading must not be used to hide bad retouch artifacts (E-161).

### Exit Gate Criteria

- [ ] Every spot is invisible at 100% and at delivery size; no repeating donor patterns or mismatched edges/tones.
- [ ] Skin retains pores/texture and natural variation; no plastic/waxy smoothing; expression lines/freckles preserved unless explicitly approved.
- [ ] Eyes/teeth/eye whites natural — not glowing, grey, blue, or overpowering the expression.
- [ ] Likeness preserved; no mask spill on lips, eyes, hair, or background.
- [ ] Spots ≤ 48; masks ≤ 10 slots; all edits in recipe JSON; original untouched.
- [ ] Ethics/consent/disclosure satisfied; documentary limits respected.
- [ ] Rendered PNG inspected at 100% crops + fit view.

---

## Pass 6 — Color Grading, HSL & Creative Looks

### Goal & Why This Order

Give the image its **deliberate palette and mood** after correction (Pass 3), local light (Pass 4), and cleanup (Pass 5). In `fs-dev`, grading happens in OKLab after white balance, filmic shoulder, and user/Look curves: Look matrix is applied scene-referred before curves; Look tone tints/mono and `grade` act in OKLab; `hsl` bends 8 hue bands; `saturation`/`vibrance` and `grade` shape chroma. Skin hue is protected inside the Look block (pre-look skin likelihood around 52° ±12°, chroma 0.035–0.17) so Looks mostly change tone/depth rather than turning skin orange/green — but verify visually. One `look` field only: never stack a Look on a Look; check built-in Look `adj` + family `FAM_ADJ` + `fx` before pushing contrast/temp/grain/vignette manually.

### Pre-Edit Inspection Checklist

1. **Inspect current neutral baseline + render:**
   ```bash
   node scripts/photograph_cli.mjs inspect <photo> --recipe recipe.json
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p6_before.png --long 1280
   ```
   Note `chroma`, `mean`, `fracClip`, neutral balance.
2. **Visual read:** palette already present (warm/cool anchors, foliage, sky, skin); what mood does Pass 0 ask for; does a complementary or analogous palette exist naturally (E-043/E-044); what should stay accurate (skin, brand/product colour, neutrals)?
3. **Look selection:** review the Look table below and its built-in `adj`, family `FAM_ADJ`, and `fx`. Prefer a Look that already matches the intent, then adjust `lookAmt`/`lookMood` and HSL/grade rather than fighting its built-in effects.
4. **Clipping check after any saturation/look move:** `render --clip`; check skin and vivid objects for lost detail (E-037).

### Step-by-Step Photograph Controls & Starting Ranges

#### Built-in Looks (28 + `none`) — check built-in effects first

| Look ID | Name | Family / tag | Built-in `adj` (scaled by `lookAmt`) | Family `FAM_ADJ` (scaled) | Built-in `fx` (scaled) | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `none` | None | — | — | — | — | Neutral; grade manually |
| `marigold` | Marigold 64 | Classic / slide | contrast +16, vibrance +8; sat +5%, matrix, curves | — | grain 10/14/30, vignette −10 | Legacy; rich slide |
| `verde` | Verde 400 | Classic / fresh greens | contrast +4, highlights −18, shadows +10; sat −6% | — | grain 24/30/45 | Foliage/nature |
| `pacific` | Pacific 160 | Classic / portrait | contrast −8, highlights −22, shadows +16, vibrance +6; sat −10% | — | grain 12/22/35 | Soft portrait default |
| `lamplight` | Lamplight 800 | Night / blue night | contrast +8, shadows +8, temp −2, exposure −0.15; sat +4% | Night: exposure −0.6, blacks −8 | grain 34/40/55, halation 30, bloom 8 | Night; compensate exposure |
| `postcard` | Postcard 74 | Faded / faded | contrast −16, highlights −14, vibrance −8, temp +10; sat −18% | Faded: blacks +20, contrast −12, sat −3 | grain 30/46/60, vignette −16, bloom 10 | Legacy; faded matte |
| `cyanite` | Cyanite | Cinematic / bleach bypass | contrast +34, highlights −10, clarity +14; sat −52% | Cinematic: contrast +8, clarity +4 | grain 26/30/50 | High contrast mono-ish |
| `rosewater` | Rosewater | Faded / pastel | contrast −10, shadows +20, highlights −10, exposure +0.15; sat −14% | Faded | grain 8/18/30, bloom 12 | Legacy; pastel |
| `crossbath` | Cross Bath | Classic / cross process | contrast +26, vibrance +10; sat +12%, channel curves | — | grain 18/26/50, vignette −14 | Legacy; E-148 analogue |
| `peelapart` | Peel-Apart | Faded / instant | contrast +6, highlights −26, shadows +6; sat −12% | Faded | grain 14/34/40, vignette −22, bloom 20, halation 12 | Legacy; instant film |
| `ashgrove` | Ashgrove 100 | Mono / soft mono | contrast +10; mono weights [.30,.56,.14] | — | grain 14/16/30 | Soft B&W |
| `cinder` | Cinder 400 | Mono / B&W punchy | contrast +36, clarity +12, blacks −8; mono [.48,.44,.08] | — | grain 52/44/70, vignette −12 | Punchy B&W |
| `selenium` | Selenium | Mono / B&W toned | contrast +16, shadows +6; mono [.25,.60,.15]; tone tints ts [0.006,−0.022], th [0.006,0.020] | — | grain 22/26/45 | Toned B&W |
| `amber` | Amberline | Warm / warm print | contrast +8, highlights −12, shadows +8, temp +14, vibrance +6; sat +2% | Warm: temp +10, tint +2 | grain 12/22/35, bloom 8 | Warm print |
| `saturday` | Saturday 64 | Classic / rich colour | contrast +14, highlights −12, shadows +4, vibrance +6; HSL bends (blue/red/green/cyan) | — | grain 10/14/30, vignette −12 | Vivid sky/foliage |
| `apricot` | Apricot 200 | Warm / soft warm | contrast −4, highlights −18, shadows +12, exposure +0.08, temp +6; sat −4%, HSL | Warm | grain 10/22/30, bloom 10 | Soft warm portrait |
| `nordlys` | Nordlys | Cool / crisp cool | contrast +10, highlights −14, shadows +6, temp −8, vibrance +6; HSL | Cool: temp −12, tint −1, vibrance +4 | grain 6/14/25 | Crisp cool |
| `paper` | Paper Moon | Faded / pastel matte | contrast −10, highlights −16, shadows +14, exposure +0.06; sat −10%, HSL | Faded | grain 12/26/35, bloom 8 | Airy matte |
| `goldenhr` | Golden Hour | Warm / late sun | contrast +6, highlights −20, shadows +14, temp +5, tint +1, vibrance +8; sat +4%, HSL | Warm | grain 8/18/30, bloom 8, halation 8 | Golden hour |
| `sienna` | Sienna | Warm / terracotta | contrast +14, highlights −10, temp +4, vibrance +2; sat −4%, HSL | Warm | grain 16/26/40, vignette −10 | Earthy warm |
| `glacier` | Glacier | Cool / clean cool | contrast +10, highlights −10, temp −16, vibrance +4, exposure +0.05; sat −6% | Cool | grain 6/14/25 | Legacy; clean cool |
| `nordic` | Fjord | Cool / muted blue-green | contrast −4, highlights −18, shadows +12, temp −8, vibrance −10; sat −22% | Cool | grain 14/24/40 | Legacy; muted cool |
| `haze` | Overcast | Cool / soft cool | contrast −14, highlights −16, shadows +18, temp −6, exposure +0.1; sat −16% | Cool | grain 10/20/30, bloom 10 | Legacy; soft cool |
| `linen` | Linen | Faded / airy matte | contrast −18, highlights −8, shadows +22, exposure +0.18, vibrance −12, temp +6; sat −20% | Faded | grain 10/22/30, bloom 8 | Legacy; airy matte |
| `tealhour` | Teal Hour | Cinematic / teal and orange | contrast +16, highlights −14, shadows +4, vibrance +4; HSL strong blue/cyan/green bends | Cinematic | grain 12/24/40, vignette −14, halation 8 | Teal-orange |
| `dusk` | Dusk Reel | Night / tungsten night | contrast +12, highlights −20, shadows −4, temp −18, tint +6; sat −4% | Night | grain 30/36/50, halation 40, bloom 14, vignette −18 | Tungsten night |
| `neon` | Neon Rain | Night / night city | contrast +22, highlights −16, shadows −6, blacks −14, vibrance +14; HSL | Night | grain 18/30/45, halation 35, bloom 14, glow 4, vignette −16 | Neon city |
| `sodium` | Sodium | Night / street light | contrast +14, highlights −22, blacks −10, temp +1; sat −2%, HSL | Night | grain 26/36/55, halation 25, bloom 10, vignette −20 | Street lamps |
| `noir` | Noir | Mono / hard mono | contrast +48, clarity +18, blacks −16, highlights −12; mono [.40,.50,.10] | — | grain 30/30/60, vignette −26 | Hard B&W |

Look controls:
- `look`: one of the IDs above (or `none`). `lookAmt` [0,100] default 70 scales `adj`, `FAM_ADJ`, `fx`, matrix, curves, sat, HSL, tone tints; `lookAmt: 0` disables. Mono Looks stay monochrome at any nonzero `lookAmt` (strength blends tone only).
- `lookMood` [-100,100] adds family deltas: Classic (up Punchier: contrast +26, clarity +10, vibrance +10, highlights −6, blacks −8 / down Softer); Warm (temp +20, tint +3, vibrance +4 / Cooler); Cool (temp −18, tint −2, contrast +6 / Milder); Faded (blacks +26, contrast −16, saturation −10 / Less faded); Cinematic (contrast +16, vibrance +16, clarity +6 / Subtler); Night (exposure +0.35, shadows +16, bloom +14 / Darker); Mono (contrast +32, clarity +14, blacks −12 / Softer).
- **Family signatures:** Warm temp +10/tint +2; Cool temp −12/tint −1/vibrance +4; Faded blacks +20/contrast −12/sat −3; Cinematic contrast +8/clarity +4; Night exposure −0.6/blacks −8.

#### Manual colour controls

1. **HSL mixer (E-033):** `hsl` = 8 bands `[hue, sat, lum]`, each [-100,100], centres 28/58/100/142/196/256/304/340 (red/orange/yellow/green/aqua/blue/purple/magenta); hue ±100 = ±36°.
   - Skin/orange: `sat` −5..−15, `lum` +5..+10 when needed; always check skin when touching orange (band weights overlap).
   - Sky/blue: `lum` −10..−25, `sat` −10..−20 to deepen sky without banding; aqua `hue`/`sat` for cyan skies.
   - Foliage/green: `hue` +10..+20 toward yellow or −10..−20 toward aqua, `sat` −15..−30 for calm greens, `lum` ±5..15.
   - Keep deltas moderate; inspect smooth gradients for banding; remember one band affects all objects of that hue (E-033).
2. **Vibrance vs Saturation (E-037):** `vibrance` [-100,100] boosts muted colours more and protects skin (`fs-dev` weights by low chroma × skin factor); `saturation` [-100,100] is global. Typical `vibrance` +5..+25; `saturation` −10..−20 for muted/faded or +5..+15 for vivid. Don't stack both aggressively; chroma rolls off above C 0.14 in shader to limit clipping.
3. **Three-way grade (E-041):** `grade.sh` / `mid` / `hi` = `[hue 0..360, sat 0..100, lum -100..100]`, `blend` [0,100] def 50 (overlap of zones; higher = broader overlap), `balance` [-100,100] def 0 (shifts zone boundary).
   - Start with sat 5–15 on shadows and highlights, mid zero unless needed; e.g. cool shadows hue 200–220 sat 8–15, warm highlights hue 35–50 sat 6–12; lum ±5..±15 only if needed.
   - Legacy split toning: `blend: 100`, mid zero, wheel lum 0, shadow/highlight hue+sat plus `balance` (E-041). Don't confuse `balance` with `blend`; don't push both wheels to high saturation; don't let midtone tint overwhelm skin.
4. **Curves for looks (E-009, E-148, E-149):**
   - `curve.rgb`: matte/faded lifted black (move lower-left point up, add anchor above deepest shadows so midtones don't lift — E-149), filmic contrast S-curve (E-012), gentle fade (lower white output).
   - `curve.r`/`g`/`b`: cross-process colour shifts (E-148; or `crossbath` Look), tone-dependent casts (E-038); keep smooth and check channel clipping.
5. **Palette strategies:**
   - Complementary (E-043): warm subject vs cool surroundings (teal/orange via `tealhour`/`cyanite` or grade + HSL); one hue dominant, other accent; don't push skin orange.
   - Analogous (E-044): unify neighbouring hues via HSL; differentiate subject by luminance/saturation/texture.
   - Restrained cinematic (E-150): correct exposure/WB first; choose dominant bias + accent from scene colours; protect skin/neutrals.
   - Monochrome/toning (E-051, E-055, E-144): mono Looks (`ashgrove`/`cinder`/`selenium`/`noir`) or `saturation: -100`; restrained shadow/highlight tints via `grade`; no chemical toning in Photograph (E-143 external-only).
   - Gradient map / duotone (E-057, partial): mono Look + `grade` tints or `curve.r/g/b`; avoid flattening tonal separation.
   - Saturation by luminance (E-056, partial): use `grade` lum or masks with `MaskAdj.saturation`; no Lum-vs-Sat curve.
6. **Suggested sub-order:** Look (if any) at 50–80 → HSL corrections → vibrance/saturation → grade → curves → recheck skin/whites/clipping.

### Key Database Techniques

- **E-033/E-034/E-035** — HSL mixer, sampled colour range, object recolour with spatial mask + colour range (`hsl`, `color` mask + `int`, `MaskAdj.hue`/`saturation`).
- **E-036** — Selective Color (CMYK component sliders) is external-only; approximate with HSL bands/grade.
- **E-037** — Vibrance vs Saturation: vibrance for muted colours/skin gentleness; saturation for whole-palette change; inspect skin/vivid objects.
- **E-041** — Three-way colour grading and legacy split toning (`grade`, `blend`, `balance`); correct WB/exposure first.
- **E-042** — Creative 3D LUT is external-only; Photograph applies built-in Look LUTs only.
- **E-043/E-044** — Complementary and analogous palette principles; steer existing colours, keep dominance and subject separation.
- **E-051/E-055** — B&W conversion with digital colour filters / RGB channel mixer: mono Looks use fixed channel weights; no custom hue-family B&W mixer.
- **E-056/E-057** — Saturation by luminance and gradient map are partial (grade/masks/curves).
- **E-144** — Digital monochrome toning via mono Looks + restrained `grade` shadow/highlight tints.
- **E-146** — Film-stock/print emulation: start clean, choose a film-inspired Look, tune skin/shadows/colors, add grain/halation only if it supports the reference.
- **E-148** — Cross-processing digital analogue via `curve.r/g/b` or `crossbath`; no universal channel recipe.
- **E-149** — Matte blacks/faded curves: lift lower-left point up (not right), anchor above deepest shadows; or `paper`/`linen`/`postcard`.
- **E-150** — Cinematic grading with restrained palette: dominant bias + accent from scene, protect skin/neutrals.
- **E-151** — Profiles/presets as starting points: `look` + `lookAmt`/`lookMood`; save recipe JSON as reusable preset; don't bake scene-specific exposure/crop/WB.
- **E-201** — Palette harmony vs accent contrast: similar hues harmonize; stronger hue contrast makes a figure stand out; check lightness contrast too.
- **E-202** — Color-emotion associations are contextual; compare neutral vs graded with subject/context; no universal hue-emotion chart.
- **E-143** — Chemical toning is external-only darkroom; simulate tone digitally only.
- **E-146/E-155** — Film grain/halation built into several Looks; check effective values before adding more in Pass 7.

### Common Mistakes to Guard Against

- "Assuming an object contains only one hue." / "Darkening blue so heavily that a sky becomes uneven." / "Changing orange without checking skin." (E-033)
- "Sampling an atypical highlight." / "Narrowing the range so much that the edit looks patchy." / "Confusing a colour selection with an object selection." (E-034)
- "Using a global hue change for a single object." / "Missing coloured reflections on nearby surfaces." / "Leaving hard mask edges on soft or translucent boundaries." (E-035)
- "Converting to CMYK just to use the adjustment." / "Mistaking Absolute and Relative for equivalent settings." / "Assuming the Neutrals range affects only perfectly grey pixels." (E-036)
- "Stacking both controls aggressively." / "Treating Vibrance as a perfect skin mask." / "Trying to solve low tonal contrast with saturation alone." (E-037)
- "Using both wheels at high saturation by default." / "Confusing Balance with Blending." / "Allowing a midtone tint to overwhelm skin." (E-041)
- "Assuming the .cube extension specifies a colour space." / "Stacking LUTs without checking their domains." / "Expecting a LUT to correct exposure or white balance individually for each frame." (E-042)
- "Making every shadow cyan and every highlight orange." / "Pushing skin orange to fit the palette." / "Giving both hues equal intensity regardless of subject." (E-043)
- "Forcing unrelated colours into the palette." / "Making adjacent hues equally bright and saturated so the subject blends into the background." (E-044)
- "Discarding colour channels before mixing." / "Darkening skies until noise or halos show." / "Forgetting that a colour slider affects all objects of similar original hue." / "Discarding the color data before choosing the mix." (E-051)
- "Relying on the noisiest channel for the entire result." / "Using extreme or negative weights without checking edge artefacts and clipping." / "Confusing RGB channel weights with hue-family sliders." / "Giving a noisy channel too much weight." (E-055)
- "Removing colour from every dark area, including intentional coloured light." / "Making a steep transition that causes a visible change across a gradient." / "Using global desaturation to solve a tonal-range problem." (E-056)
- "Confusing Gradient Map with Gradient Fill." / "Selecting stops that flatten important tonal separation." / "Keeping full opacity when the original subject colour matters." (E-057)
- "Reversing gradient stops unintentionally." / "Making both ends so saturated that the image no longer reads as monochrome." (E-144)
- "Moving the black input right, which can clip shadows instead of lifting them." / "Flattening every shadow into the same gray." / "Using the identical curve on every frame." (E-149)
- "Grading before correcting inconsistent base exposures." / "Pushing complementary hues equally hard." / "Judging each frame in isolation." (E-150)
- "Applying the same heavy look to every lighting condition." / "Stacking strong looks without checking the input rendering." / "Assuming a named profile exactly matches every scan or print of that stock." (E-146)
- "Assuming presets and profiles do the same thing." / "Saving scene-specific exposure or crop in a general-purpose look." / "Skipping checks on a second camera or lighting setup." (E-151)
- "Expecting every stock to produce the same cast." / "Crushing one color channel." / "Treating a digital look as chemically equivalent." (E-148)
- "Treating color harmony and overall preference as interchangeable." / "Increasing saturation across the whole frame to emphasize one accent." (E-201)
- "Using a universal chart such as 'blue means calm'." / "Mistaking strong saturation for a clearer emotional message." (E-202)
- "Assuming all papers shift to the same hue." / "Evaluating only the wet print." / "Treating toner as a substitute for proper fixing and washing." (E-143)

### Sub-Iteration & Rollback Protocol

- If using a Look: set `look` and `lookAmt` first (start 50–70), render, and inspect skin, whites, and shadows. Adjust `lookMood` or `lookAmt` before adding HSL/grade on top; remember Look `fx` already adds grain/vignette/halation/bloom.
- One colour family per HSL attempt; render after each. If sky banding or skin hue drift appears, roll back that band delta.
- If saturation/clipping appears on skin/vivid objects, lower `lookAmt`/`saturation`/`vibrance` or reduce the HSL sat move; check `render --clip`.
- If a grade tint overwhelms skin/neutrals, reduce grade sat or shift hue away from skin; if two attempts fail, roll back the grade and keep only a Look or HSL solution.
- If the Look's built-in grain/vignette/contrast feels heavy, lower `lookAmt` instead of cancelling with negative grain/vignette sliders (which can't go below 0 for grain and fights the Look).
- If an intended film/cross-process/toning result needs more than Photograph offers (chemical toning, custom LUT, gradient map stops), state the external-only limitation and approximate conservatively.
- Keep the Pass 6 checkpoint; Pass 7 detail/finishing should be evaluated on the final grade.

### Exit Gate Criteria

- [ ] Palette is coherent and supports the Pass 0 intent; subject still separates from background by hue/lightness/saturation.
- [ ] Skin hue/saturation plausible under the Look/grade for all people; no orange/green/magenta skin.
- [ ] Whites/neutrals believable or intentionally toned; no channel clipping (`--clip` + `fracClip` checked).
- [ ] No banding/patchiness in sky/gradients; no muddy shadows or crushed highlights from the grade.
- [ ] Look effects accounted for (no double grain/vignette/contrast/temp); only one Look; `lookAmt`/`lookMood` intentional.
- [ ] `validate` still passes; rendered PNG inspected at fit + 100% on skin/sky.

---

## Pass 7 — Detail, Noise, Sharpness & Finishing

### Goal & Why This Order

Finalize **texture, sharpness, noise, and analog/optical finish at output size**. Noise reduction runs in `fs-nr` before develop, so it affects detail and sharpening; sharpening runs in `fs-dev` with a Gaussian radius scaled to output pixels; finishing runs in `fs-fin` after develop — output sharpening, tilt/motion, diffusion/glow, halation/bloom (bright-pass pyramid), **post-crop vignette**, light leak, dust/scratches, grain, dither. Doing this after the grade means grain/vignette/halation are judged against final colours, and Look `fx` values are already visible in `effective()` — don't double-push them. Judge at the dimensions the viewer will see (E-147, E-208).

### Pre-Edit Inspection Checklist

1. **Render 100% detail crops and a delivery-size preview:**
   ```bash
   node scripts/photograph_cli.mjs inspect <photo> --recipe recipe.json
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p7_fit.png --long 1280
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p7_shadow.png --crop-100 0.1,0.6,0.25
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p7_detail.png --crop-100 0.4,0.35,0.2
   ```
2. **Inspect:**
   - Flat shadow/high-ISO areas for luminance grain and colour speckles; hair/feathers/fabric for lost texture; edges for sharpening halos or halation red fringes.
   - Fit view and delivery-size render for grain size/strength, vignette corners, glow/bloom/leak/dust subtlety.
   - Check effective values: Look `fx` may already supply grain/vignette/halation/bloom/clarity (e.g., `cinder` grain 52, `noir` vignette −26, `neon` halation 35 + bloom 14 + glow 4). Don't stack on top blindly.
3. **Decide finish intent:** clean documentary/commercial vs filmic/analog (Pass 0); note destination size (grain and sharpening depend on output scale).

### Step-by-Step Photograph Controls & Starting Ranges

Apply in this order, rendering after each bounded change:

1. **Noise reduction (E-116, E-117):**
   - `nr` [0,100] luminance: start 0–15 low ISO/clean, 20–40 high ISO/night; check flat shadows + hair/fabric at 100%.
   - `nrColor` [0,100] chroma: start 20–50 high ISO/night (auto fixRecipe night: `nr: 35`, `nrColor: 50`); check small legitimate colour accents / narrow edges.
   - Don't stack strong sharpening to undo softness (brings noise back); don't treat coloured edge fringes as random noise (E-118).
2. **Sharpening (E-113, E-114, E-132, E-208):**
   - `sharpen` [0,150]: start 15–35 moderate, 40–70 crisp subject/product, 0 for soft/intentional blur; avoid aggressive on noisy/already sharpened files.
   - `sharpRadius` [0.5,3] def 1: start 0.8–1.2 for fine detail; 0.5–0.7 for low-ISO fine detail (E-132); larger radius for coarser edges risks halos.
   - `sharpDetail` [0,100] def 25: low values sharpen real edges only and hold halos; high values bring out fine texture (and noise).
   - `sharpMask` [0,100]: start 25–60 to restrict sharpening to edges and protect sky/skin/noise (smoothstep edge gate).
   - Creative local sharpening (E-114): small mask (subject/object/brush/radial) `MaskAdj.sharpen` +10..+30 (and `texture` +5..+15) on eyes, product lettering, focal textures; subtract from skin/bokeh if spill.
3. **Revisit presence if needed:** `texture` ±5..±15, `clarity` ±5..±15 (negative for dreamy finish); inspect halos/noise.
4. **Vignette (post-crop — E-026):**
   - `vignette` [-100,100]: negative darkens edges, positive lightens; start −8..−20 subtle, −20..−35 moody, 0 for clean product/catalogue.
   - `vigMid` [0,100] def 50 (midpoint: 0.15 + mid/100×0.7), `vigRound` [-100,100] def 0 (positive = round, negative = more rectangular), `vigFeather` [0,100] def 50 (softness: 0.04 + feather/100×0.5).
   - Apply only after final crop (Pass 1); check corners not muddy, no visible ring, no crushed edge highlights.
5. **Film grain (E-147):**
   - `grain` [0,100]: start 8–20 subtle, 20–40 film/B&W, 0 for clean/commercial; `grainSize` [0,100] def 25 (cell 0.7 + size/100×2.8 px), `grainRough` [0,100] def 50 (mix fine/coarse/clump).
   - Judge at intended output size, not only 100%; grain is luminance-dominant (small chroma) and responds less in deep shadows/highlights; don't confuse with colour noise.
6. **Halation & bloom (E-155):**
   - `halation` [0,100]: start 10–35 around bright sources (backlit, speculars, night lamps); highlight-driven red-orange tight scatter; check skin/outlines for red fringe; works when min(w,h) ≥ 48.
   - `bloom` [0,100]: start 5–20 wide neutral glow; subtle; don't use broad bloom as a substitute for localized halation.
7. **Diffusion / glow:**
   - `diffuse` [0,100]: start 5–20 for filmic highlight softening (mix with blur pyramid + slight lift); `glow` [0,100]: start 5–15 for dreamy screen glow; avoid hiding detail/geometry errors.
8. **Light leak (E-154):**
   - `leak` [0,100]: start 8–25 subtle; `leakType` [0,5] (0 edge wash, 1 corner burn/glow, 2 rainbow band, 3 corner glow, 4 film burn edge, 5 double edge), `leakRot` [0,360], `leakMode` [0,2] (0 screen, 1 add, 2 soft-light-like); `fxSeed` [0,999] def 7. Keep off faces/lettering; vary shape/seed across a series.
9. **Dust / scratches (optional analog):**
   - `dust` [0,100], `scratches` [0,100], `fxSeed` [0,999]; start 5–15 only for intentional analog styling; avoid on clean commercial/editorial.
10. **Creative blur (only if intended):**
    - `tilt` [0,100], `tiltPos` [0,100] def 50, `tiltWidth` [0,100] def 30, `tiltAngle` [-90,90]; `motion` [0,100], `motionAngle` [0,180] (global; can't mask off a sharp anchor — partial E-153). Skip unless Pass 0 intent calls for it.
11. **Output sharpening** is applied at export (`--sharp 0..3`) in Pass 9; if judging delivery sharpening now, render at the export long edge. Never sharpen then resize (E-115, E-120).

### Key Database Techniques

- **E-113** — Capture sharpening: restrained baseline on well-focused RAW; radius for edge scale; edge mask keeps flat areas quiet; won't rescue missed focus.
- **E-114** — Creative sharpening with a subject mask: eyes/lettering/textured focal points; subtract from skin/bokeh/spill.
- **E-115** — Output sharpening at final pixel size and medium; omit on reusable master or if lab/publication sharpens.
- **E-116/E-117** — Luminance NR (keeps texture) and colour NR (random speckles, not edge fringes); recheck sharpening and final size.
- **E-132/E-133/E-134** — Unsharp mask (`sharpen`/`sharpRadius`/`sharpDetail`/`sharpMask`); Smart Sharpen/high-pass are partial (no blur model/layer); RL deconvolution is external-only (E-135).
- **E-136** — AI denoise is external-only; conventional `nr`/`nrColor` only, and judge at 100% for texture loss.
- **E-138/E-139** — Moiré is external-only; banding/dither is partial (gl16 pipeline + `fs-fin` dither, 8-bit exports).
- **E-147** — Output-aware film grain: judge Amount/Size/Roughness at intended output size; don't bury skin/fine fabric.
- **E-152/E-153** — Synthetic DOF via mask `blur` (Pass 4, partial); directional motion blur via `motion`/`motionAngle` (global, partial).
- **E-154/E-155** — Light-leak simulation and highlight-driven halation; subtle, edge/source-linked, don't hide information.
- **E-026** — Post-crop vignette: after crop, soft transition, don't muddy corners/highlights.
- **E-208** — Sharpen for perceived detail and output size; not a substitute for focus; judge at delivery size.
- **E-132/E-208** — Radius small for fine details; threshold/mask protects low-contrast skin/sky/noise.
- **E-161** — Naturalness review: inspect at 100% and delivery size; reject implausible texture/edges.

### Common Mistakes to Guard Against

- "Smoothing until surface texture disappears." / "Using strong sharpening to undo the softness and bringing the noise back." (E-116)
- "Treating colored edge fringes as random noise." / "Removing small legitimate color accents along with speckles." (E-117)
- "Sharpening noisy shadows along with real edges." / "Stacking strong camera and editor sharpening." (E-113)
- "Sharpening the whole subject instead of the intended features." / "Leaving a visible transition at the mask boundary." (E-114)
- "Using a large radius for small details." / "Setting the threshold so high that wanted low-contrast texture receives no sharpening." (E-132)
- "Picking Motion Blur for general softness." / "Turning up Amount before matching the radius to the actual blur." (E-133)
- "Choosing a radius that produces wide halos." / "Leaving the full layer strength on grain, pores or bokeh." (E-134)
- "Assuming more iterations always recover more usable detail." / "Using a Gaussian model for obvious directional blur." (E-135)
- "Stacking strong conventional denoise on top of AI denoise without checking texture." / "Batching one intensity across images with very different noise." / "Judging only smooth patches." / "Mistaking denoised texture for recovered fact." / "Applying identical strength to every frame regardless of noise." (E-136)
- "Treating preview-only aliasing as a defect in the file." / "Assuming a chroma correction will remove every brightness pattern." (E-138)
- "Expecting conversion of an already posterized 8-bit file to 16-bit to restore lost tones." / "Adding enough dither to create obvious grain." (E-139)
- "Judging grain only at 100%." / "Making grain compete with skin or fine fabric." / "Mistaking colored sensor noise for added film grain." (E-147)
- "Blurring every background object by the same amount." / "Leaving cutout halos around hair." / "Adding conspicuous bokeh to a scene with no plausible bright sources." (E-152)
- "Choosing a streak direction inconsistent with the action." / "Blurring the sharp anchor as heavily as the moving area." (E-153)
- "Applying an opaque orange stripe." / "Using the identical shape on consecutive images." / "Confusing a leak with highlight-triggered halation." (E-154)
- "Applying a uniform orange glow." / "Using broad bloom as a substitute for a localized halo." / "Adding the same strength to diffuse and specular highlights." (E-155)
- "Finishing a crop-relative vignette before choosing the crop." / "Leaving a dark ring or muddying small edge highlights." (E-026)
- "Sharpening for delivery and then resizing again." / "Sharpening an export and applying a second output pass in the print workflow." (E-115)
- "Judging solely at high zoom." / "Sharpening noise, skin, and background as strongly as the intended detail." / "Accepting halos as evidence of sharpness." (E-208)
- "Sharpening a deliberately diffused makeup edge." / "Erasing shimmer as if it were noise." (E-072)
- "Smoothing until surface texture disappears." (E-116)
- "Oversharpening edges to compensate for heavy denoise." (E-180)
- "Smoothing away feather or fur texture." (E-180)
- "Approving a thumbnail without checking the edges." / "Trying to hide bad geometry with grain or blur." (E-161)

### Sub-Iteration & Rollback Protocol

- Order: NR → sharpening (radius first, then amount, then detail/mask) → vignette → grain/halation/bloom/other finish, one control per attempt.
- If texture becomes waxy/plastic, reduce `nr`/`nrColor` first; if sharpening halos appear, lower `sharpen` or `sharpRadius`, raise `sharpMask`, or lower `sharpDetail`; if noise returns, don't raise sharpening — roll back.
- If grain looks right at 100% but gritty at delivery size, lower `grain`/`grainSize` and re-render at export long edge; if halation produces red fringes on skin, lower `halation` or note that it is source-thresholded only by bright-pass pyramid.
- If vignette muddies corners, lower magnitude/raise `vigFeather`; if a Look already added vignette/grain/halation/bloom, reduce `lookAmt` or lower the manual addition rather than stacking.
- After 2–3 failed attempts on a finish effect, revert to checkpoint and either drop the effect or accept a cleaner finish.
- Keep the Pass 7 checkpoint for Pass 8 comparison; don't let finishing hide geometry/mask errors (E-161).

### Exit Gate Criteria

- [ ] Detail reads crisp at delivery size without halos; radius/amount/mask balanced; 100% and fit view both hold.
- [ ] Noise controlled in shadows/skin without waxy texture loss; colour speckles gone without killing small colour accents.
- [ ] Grain/leak/halation/bloom/dust subtle at intended output size and consistent with intent; not hiding information.
- [ ] Vignette follows final crop, soft transition, corners not muddy or crushed.
- [ ] Effective values don't double-count Look `fx`; no sharpening-before-resize conflict.
- [ ] Rendered PNG inspected at fit, 100%, and delivery-size long edge; telemetry/clipping still healthy.

---

## Pass 8 — Holistic Aesthetic QA, Before/After Critique & Series Sync

### Goal & Why This Order

Step back and judge the **whole picture and the whole set**, not the slider stack. Pass 8 runs the T-008 aesthetic checklist, verifies before/after honesty, checks naturalness of retouch/masks/effects, and — for multi-photo jobs — matches every frame to an anchor through `match-vibe` plus per-frame checks (E-045, E-046, E-165). It is the last chance to catch a wrong focal point, overdone grade, plastic skin, mask halo, or series drift before committing sidecar/exports. Any weakness found here becomes a **bounded mini-loop** back to the owning pass, never an ad-hoc global pile-on.

### Pre-Edit Inspection Checklist

1. **Render before/after and final views:**
   ```bash
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p8_pair.png --long 1280 --pair
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p8_split.png --long 1280 --split
   node scripts/photograph_cli.mjs render <photo> --recipe recipe.json --out p8_final.png --long 1280
   node scripts/photograph_cli.mjs inspect <photo> --recipe recipe.json
   ```
2. **Thumbnail test:** at small size, what do you notice first? Does it match the Pass 0 point of interest? Is the figure-ground contour readable? Is any bright/dark edge competing?
3. **Aesthetic checklist (T-008):** focal point/hierarchy (E-186), composition (E-192–E-200, E-207, E-217), tonal range/key (E-024/025, E-145, E-203), colour palette harmony vs accent (E-201), colour-emotion context (E-202), light consistency (E-187/188/190/191), story/emotion/relationships (E-204–E-206), processing fluency (E-211), naturalness vs preference (E-212), pattern/repetition (E-213).
4. **Technical/naturalness QA:** 100% crops of mask edges, skin, eyes, hair, skyline, product labels; before/after honesty — did the edit improve or just add contrast/saturation? E-161 naturalness review; E-077 natural-finish QC.
5. **Series check (if multiple photos):** group by lighting/camera/profile (E-045); identify anchor frame (cleanest, most typical exposure — not an unusual one); compare every target against anchor at fit + faces/sky 100%; maintain a compact per-frame ledger (file, group, anchor?, recipe path, status, issue).

### Step-by-Step Photograph Controls & Starting Ranges

1. **Before/after critique:**
   - Render `--pair` and `--split`; toggle clip overlays (`--clip`). Verify changes are visible at fit view, serve the Pass 0 intent, and didn't introduce halos/banding/plastic skin/colour casts.
   - Ask: "What did the edit fix? What did it damage? Is any remaining weakness intentional or acceptable?" If damage: roll back to the last-good pass checkpoint (or a specific pass checkpoint) and redo with a bounded mini-loop.
   - Naturalness review (E-161): at 100% check mask edges, skin/fabric texture, repeated patterns, text, anatomy; at fit check perspective, light direction, contact shadows, reflections; reduce strength/refine mask/revert.
   - Natural-finish QC (E-077): toggle diagnostic/mask overlays off; at 100% inspect repeated texture, halos, abrupt smooth patches, broken hair; at delivery size check skin depth and that teeth/eyes/makeup don't overpower expression.
2. **Mini-loop routing if an issue is found:**
   - Focal point/crop/composition → Pass 1 (bounded crop/angle change; re-check Pass 7 vignette since it is post-crop).
   - Tonal hierarchy/highlights/shadows → Pass 2 (small exposure/curve/highlights change; recheck clipping).
   - Cast/neutrals/skin hue → Pass 3 (global) or Pass 4 (local mask).
   - Local light/focus separation/mask edge → Pass 4 (refine mask/edge shift or reduce delta).
   - Blemish/retouch/skin texture/eyes/teeth → Pass 5 (undo offending spot/mask delta).
   - Palette/skin under Look/saturation → Pass 6 (lower `lookAmt`, adjust HSL/grade).
   - Halos/grain/vignette/effects → Pass 7 (reduce sharpen/halation/grain/vignette).
   - Keep a checkpoint before each mini-loop; max 2–3 attempts; if still unresolved, accept and document the limitation.
3. **Series sync workflow (E-045, E-046, E-165):**
   - **Group** frames by lighting setup and camera/profile; do not sync WB across lighting changes without checking.
   - **Anchor:** edit the anchor fully through Passes 0–7; save its recipe JSON as the group reference.
   - **Transfer:** for each target frame:
     ```bash
     node scripts/photograph_cli.mjs match-vibe <anchor-photo> <target-photo> \
       --recipe <target-recipe.json> --out-recipe <target-matched.json>
     ```
     `match-vibe` merges develop keys only (tone curve, three-way grade, saturation, HSL bends, grain, vignette); geometry, masks, spots, frame, and text stay as they were in the target recipe. It is a starting point, not a substitute for looking.
   - **Per-frame correction:** re-check/adjust exposure and white balance per frame/lighting change; apply anchor's crop/aspect, lens corrections, mask layout only where scene structure matches; choose Look per frame if lighting differs; fix mask fit if subject sits elsewhere.
   - **Verify every frame individually:** render each; check faces, sky, neutrals, crop edges, mask fit, grain/vignette; fix outliers with a bounded mini-loop, not by dragging the group.
   - **Reference/preset hygiene (E-151, E-165):** save only reusable controls (Look/lookAmt/grade/curves/grain) as preset; never bake one scene's exposure, WB, or crop into a general-purpose preset; test on bright/dark/mixed-light examples.
   - **Team headshots (E-167):** match eye line, head scale, headroom, background/contrast to reference; correct skin individually; never equalize complexions; review as a grid for outliers.
4. **Audience/empirical tests (optional, E-209–E-216):**
   - One variable at a time, matched presentation size; collect individual ratings/pairwise choices before discussing; report spread/comments, not just mean (E-209).
   - Eye tracking measures attention (first fixation/time/dwell), not liking; check center bias/task effects (E-210).
   - Keep meaningful complexity if it rewards a longer look (E-211); naturalness ≠ preference (E-212); fractal-like repetition is descriptive, not a target constant (E-213); AVA/AADB are research datasets, not universal standards (E-214/215); validate symbolism/colour meaning with intended audience (E-216).

### Key Database Techniques

- **E-045** — Anchor frames + selective synchronisation: group by lighting/camera, edit representative, sync only shared settings, leave crop/repairs/frame-specific masks unchecked, verify exceptions.
- **E-046** — Match rendered images with colour statistics is partial (`match-vibe`); don't accept automatic match as measured colour; check subject colour and mask away unwanted changes.
- **E-054** — Measured-patch chromaticity matching is external-only; use per-frame WB checks.
- **E-077** — Natural-finish QC at 100% and delivery size.
- **E-161** — Naturalness review for edits/composites: toggle before/after, inspect 100% + fit, reduce/refine/revert; visual plausibility ≠ fidelity.
- **E-165** — Reusable look presets with reference-frame matching: save reusable parts, test on bright/dark/mixed-light, correct exposure/WB per lighting group.
- **E-167** — Consistent team headshots with crop template: eye line, head scale, headroom, background/contrast; individual skin.
- **E-168** — Texture-preserving portrait retouch QC: toggle retouch at full view and 100%.
- **E-170** — Chronological wedding gallery edit: reconcile camera clocks, cull by chapter, anchor per lighting setup, review transitions/coverage.
- **E-171** — Deadline-first event editing: priority set first, verify names/details, batch remaining by room/lighting block.
- **E-180/E-181** — Wildlife/sports selection and authenticity QC (choose behaviour/timing; verify identities/captions).
- **E-183/E-184** — Proofing/versioned revisions and destination-specific delivery verification.
- **E-186** — Give the frame a point of interest.
- **E-192–E-200** — Composition: thirds option, leading lines, frame-within-frame, symmetry, visual weight, negative space, figure-ground, simplify, depth planes.
- **E-201/E-202** — Palette harmony vs accent contrast; colour-emotion in context.
- **E-203** — Shape tonal range around the subject.
- **E-204–E-206** — Decisive moment, visible emotion, story through relationships.
- **E-207** — Direct vs averted gaze.
- **E-209–E-216** — Empirical aesthetics: test judgments, eye tracking ≠ beauty, processing fluency, natural-scene preference, fractal-like repetition, AVA/AADB caveats, audience validation.
- **E-217** — Golden ratio as a crop test, not a law.

### Common Mistakes to Guard Against

- "Syncing every setting by default." / "Using an unusual exposure as the anchor frame." / "Comparing individual frames but never reviewing the series together." / "Copying from the wrong active frame." / "Applying identical exposure corrections to changing light." / "Leaving Auto Sync enabled during individual fixes." (E-045)
- "Matching subject colour from unrelated whole-image averages." / "Running the command on the only copy of the target layer." / "Accepting the automatic result as a measured colour match." (E-046)
- "Using a preset instead of correcting color casts." / "Testing on only one frame." / "Expecting different camera profiles to match automatically." (E-165)
- "Matching headroom but not head scale." / "Equalizing different complexions." / "Checking files only one at a time." (E-167)
- "Approving a thumbnail without checking the edges." / "Trying to hide bad geometry with grain or blur." / "Mistaking visual plausibility for fidelity." (E-161)
- "Reviewing only at high magnification." / "Assuming visible pores prove the face is not over-retouched." / "Leaving a diagnostic layer enabled." (E-077)
- "Grading each frame in isolation." / "Pushing complementary hues equally hard." / "Judging each frame in isolation." (E-150)
- "Leaving second-camera clocks out of sync." / "Removing a unique moment because it is technically imperfect." / "Applying ceremony white balance to the dance floor." (E-170)
- "Finishing the whole gallery before sending priority images." / "Reusing a caption with the wrong speaker name." / "Omitting required sponsor or venue coverage." (E-171)
- "Picking sharpness over the best behavior by default." / "Smoothing away feather or fur texture." / "Oversharpening edges to compensate for heavy denoise." (E-180)
- "Trusting a roster shortcut without verification." / "Applying cosmetic or content edits to news images." / "Missing reactions while selecting only peak action." (E-181)
- "Changing framing, exposure, and color at once." / "Explaining the intended answer before showing the images." / "Reporting the average as if everyone agreed." (E-209)
- "Reading a heat map as a universal scan path." / "Treating longer dwell as liking rather than possible difficulty or interest." / "Ignoring how the viewing task influences gaze." (E-210)
- "Treating simplicity as a synonym for beauty." / "Removing all ambiguity to make an image immediately legible." (E-211)
- "Comparing well-lit nature photographs with poorly lit urban ones." / "Confusing perceived naturalness with preference." (E-212)
- "Calling any regular pattern a fractal." / "Treating an experimental preference peak as a universal design constant." (E-213)
- "Treating the mean as ground truth for personal taste." / "Concluding that a feature causes beauty because it predicts ratings." (E-214)
- "Treating attributes such as good lighting or interesting content as objective facts." / "Inferring that changing one correlated attribute will raise everyone's rating." (E-215)
- "Turning a group average into a stereotype." / "Assuming an attention difference is an aesthetic preference." / "Treating linguistic and national categories as interchangeable." (E-216)
- "Confusing a golden rectangle with subject placement on a spiral." / "Rotating and resizing overlays until some detail happens to fit." / "Interpreting a descriptive fit as causal evidence." (E-217)
- "Assuming the largest object must be the subject." / "Brightening the subject without checking brighter edges or distractions." (E-186)
- "Treating a grid intersection as mandatory." / "Cropping away useful context to meet the grid." (E-192)
- "Assuming viewers will follow the same route." / "Giving a bright line more visual weight than its destination." (E-193)
- "Making the foreground frame brighter or busier than the subject." / "Creating awkward tangencies where the frame touches the subject." (E-194)
- "Using a crop to disguise an off-axis viewpoint that still shows unequal perspective." / "Assuming symmetry and visual balance are the same thing." (E-195)
- "Counting objects instead of judging their prominence." / "Giving the counterweight equal importance and losing the subject." (E-196)
- "Leaving space without considering its shape or purpose." / "Confusing quiet space with a featureless or clipped background." (E-197)
- "Blurring the background without fixing a bright merger." / "Adding a visible halo while trying to separate the subject." (E-198)
- "Stripping away everything that gives the subject context." / "Removing real scene elements in documentary work where that would misrepresent the event." (E-199)
- "Equating background blur with spatial depth." / "Letting a foreground object block the main subject." (E-200)
- "Treating color harmony and overall preference as interchangeable." / "Increasing saturation across the whole frame to emphasize one accent." (E-201)
- "Using a universal chart such as 'blue means calm'." / "Mistaking strong saturation for a clearer emotional message." (E-202)
- "Forcing every histogram to reach both endpoints." / "Confusing deep shadows with accidental clipping." / "Increasing global contrast when only the subject needs it." (E-203)
- "Using burst rate instead of anticipation." / "Choosing the sharpest frame without checking the gesture or relationships." (E-204)
- "Confusing exaggerated expression with authentic emotion." / "Captioning an inferred internal state as fact." (E-205)
- "Assuming an evocative frame explains the event by itself." / "Sequencing similar images that add no information." / "Editing out evidence that changes the meaning." (E-206)
- "Equating attention with liking." / "Cropping away the object or space that makes an averted gaze understandable." (E-207)

### Sub-Iteration & Rollback Protocol

- Before any mini-loop, snapshot the current recipe (`recipe.pass8.pre.json`). Mini-loops are bounded: one issue, one pass, max 2–3 attempts.
- If a mini-loop fix makes another dimension worse (e.g., crop fixes hierarchy but clips the head; lowering exposure fixes highlights but darkens skin), roll back to the snapshot and try a different tool (mask instead of global, different crop) or accept the original state and document the trade-off.
- For series drift: re-run `match-vibe` from the anchor, then fix only the drifting frame's exposure/WB/crop/mask fit; don't re-sync the whole group from an outlier.
- If the edit still feels overdone after two attempts, compare to original and roll back the last pass (Pass 7 or Pass 6 checkpoint) — a simpler edit that serves intent beats a stacked one.
- If an unresolved weakness is external-only (missing bracket, focus stack, perspective beyond crop, reshape, ICC print), stop and document the limitation in the handback.

### Exit Gate Criteria

- [ ] T-008 checklist passed: focal point clear, hierarchy supports it, figure-ground readable, light direction consistent, tonal range matches key, colour supports intent, story/emotion legible.
- [ ] Before/after pair/split inspected; edit improves the intended qualities rather than just adding contrast/saturation; no new defects.
- [ ] 100% detail crops and thumbnail both hold up; naturalness/finish QC passed (no plastic skin, halos, repeated texture, overdone effects).
- [ ] Series (if any): every frame rendered and verified individually; consistent with anchor on shared look; per-frame WB/exposure/crop/mask fit corrected; outliers resolved or documented.
- [ ] Any remaining limitation explicitly accepted and recorded.
- [ ] Final recipe checkpoint saved; `validate` passes before Pass 9.

---

## Pass 9 — Non-Destructive Sidecar Save & Output Delivery

### Goal & Why This Order

Persist the recipe **non-destructively** and deliver files that match destination specs. Originals are never modified; the portable sidecar `<photo>.vignette.json` (`app: "Photograph"`, `v: 2`, ≤24 MB, masks stored as base64 768×768 rasters) preserves edits next to a supported regular non-symlink photo. Exports are rendered from the recipe at final size with destination format/quality/output sharpening/metadata rules. This is last because export sharpening, sizing, sidecar saving, and delivery verification must reflect the final approved edit (E-027, E-115, E-121, E-184).

### Pre-Edit Inspection Checklist

1. **Validate the recipe and inspect final state:**
   ```bash
   node scripts/photograph_cli.mjs validate recipe.json
   node scripts/photograph_cli.mjs inspect <photo> --recipe recipe.json
   ```
   Confirm no sanitizer changes surprise you (crop bounds, curve points 2–12, masks ≤ 10 slots, spots ≤ 48, look ID valid, ranges in bounds).
2. **Confirm destination specs from Pass 0:**
   - Web/social: sRGB JPEG, pixel dimensions/long edge, quality/file-size budget, placement crop (`--target post` = 1080×1350; `--target story` = 1080×1920), output sharpening level (`--sharp 0..3`), metadata/privacy (`--no-exif`; GPS stripped by default), frame/text on or off (`--no-frame`).
   - Print: final pixel dimensions for effective PPI (E-122), lossless PNG if no lab profile needed, print sharpening, lab/publisher colour-space requirement (Photograph exports sRGB only — external conversion for Adobe RGB/Display P3/CMYK/ICC — E-048/E-049/E-123/E-124).
   - Client/archive: original + recipe JSON + sidecar; 3-2-1 backup (E-126); metadata/privacy (E-125); C2PA external (E-163).
   - Product/e-commerce: channel-specific dimensions/background/framing rules; SKU/variant/view naming; current marketplace rules (E-175).
   - Editorial/sports: IPTC captions external; `--artist`/`--copyright` supported; no content edits; outlet specs (E-181).
3. **Check sidecar ownership:** target photo must be a supported regular non-symlink file; never overwrite an unrecognized sidecar; legacy suffixes (`.photograph.json`, `.brightloom.json`, `.lumens.json`, `.safelight.json`) are read-only fallbacks; `--force` only to overwrite a Photograph-owned sidecar with user approval.
4. **Original integrity:** record original file hash/mtime before saving sidecar/exporting; verify unchanged afterward.

### Step-by-Step Photograph Controls & Starting Ranges

1. **Validate:**
   ```bash
   node scripts/photograph_cli.mjs validate recipe.json
   ```
   Fix any reported issues in the recipe and re-render (never hand-edit around validation silently).
2. **Save sidecar (when non-destructive edits should persist):**
   ```bash
   node scripts/photograph_cli.mjs save-sidecar <photo> --recipe recipe.json
   ```
   - Writes `<photo>.vignette.json` (app `Photograph`, v2, ≤24 MB; rasters base64 768×768).
   - Re-validate the saved sidecar by loading it (`validate` / inspect with recipe) and confirming edits reappear.
   - Use `--force` only for an existing Photograph-owned sidecar the user agreed to replace.
3. **Export delivery files:**
   ```bash
   node scripts/photograph_cli.mjs export <photo> --recipe recipe.json --out <file> \
     --fmt jpg --q 92 --long <px> --sharp 1 [--target post|story] [--layout pair|split] [--no-exif] [--no-frame]
   ```
   - **Screen/web/social (E-121):** `--fmt jpg --q 85..95` (default 92), `--long` per placement (e.g., 2048–4096 portfolio, 1080–1600 social), `--target post` (1080×1350) or `--target story` (1080×1920) for vertical placements, `--sharp 1` (Standard screen) typically; verify actual uploaded appearance because platforms recompress (E-121). Keep separate presets per aspect/placement; don't use screen presets for print/archive.
   - **Print (E-115, E-122–E-124):** export from the full-resolution master; compute effective PPI = final crop pixels ÷ print inches (e.g., 300 PPI × 8×10 in = 2400×3000 px; lab spec wins if different); use lossless PNG if accepted; `--sharp` conservatively (print sharpening medium-dependent); ICC/soft-proof/paper proofing external-only. Don't sharpen then resize; don't apply two output sharpening passes (E-115).
   - **JPEG delivery (E-127):** always export from master/recipe; choose lowest quality meeting visual needs at delivery size; inspect gradients/saturated edges/textures; never repeatedly resave a JPEG.
   - **Lossless PNG / WebP:** PNG for lossless 8-bit delivery; WebP via `--fmt webp` for web; TIFF/PSD/AVIF/HEIF export are external-only (E-128/129/131).
   - **Frames/text:** `frame` and `text` in recipe are rendered unless `--no-frame`; verify frame style/size/color/aspect/date and text at delivery size.
   - **Pair/split sheets:** `--layout pair|split` for before/after proof sheets; verify labels and that both sides match the intended versions.
   - **Metadata/privacy (E-125):** exports rebuild EXIF from camera fields only and strip GPS by default; `--no-exif` strips EXIF entirely; `--artist`/`--copyright` when supported; no IPTC editor — use external tool for captions/credit fields.
   - **Product/e-commerce (E-175):** export by SKU/variant/view/channel; verify dimensions, file size, allowed content, correct variant, listing preview; current rules (the KB cites Amazon's public guide saying product fills at least 85% of the frame and Google Merchant Center's announced 500×500 px minimum from Jan 31, 2027 with ~1500×1500+ recommended — verify current rules for the listing's region/category).
   - **Client proofing/delivery (E-183/E-184):** stable filenames/IDs, numbered revisions, deliver only approved versions, test delivery links/downloads as recipient, no proof watermarks on finals.
4. **Verify every export:**
   - Reopen the exported file (image viewer / script) and check dimensions, format, file size, colour (sRGB profile/tag), sharpening halos at 100%, frame/text legibility, no missing content.
   - Check `inspect`/hash of original: original untouched (mtime/hash unchanged).
   - Verify sidecar content reloads to the same recipe.
   - Archive approved set + export specs; back up original + sidecar + deliverables (E-126: 3 copies, 2 media, 1 offsite; test restore).
5. **Handback report:** state what changed (passes/sliders/masks/spots/Look), final recipe/sidecar paths, exported files and specs, what you visually verified, and any limitations/research gaps (`query_kb.py gaps`).

### Key Database Techniques

- **E-027** — Reversible master: original + editable recipe/sidecar; export separate copies per destination.
- **E-047/E-048/E-049** — Wide-gamut master, delivery colour space, Assign vs Convert: Photograph exports sRGB JPEG/PNG/WebP only; external conversion/embedding for Adobe RGB/Display P3/CMYK.
- **E-050** — Soft-proof to printer/paper profile is partial (matte-paper view preview only); proof copy/edits external.
- **E-115** — Output sharpening at final size/medium; separate versions for screen/matte/glossy; omit on master or if lab sharpens.
- **E-120** — Conventional resizing/resampling: export `--long`/`--target`; one resize from full-size master, not a chain; PPI tag alone doesn't change pixels.
- **E-121** — SDR export for web/social: destination dimensions, sRGB tagged JPEG, quality to budget, inspect actual upload.
- **E-122** — Print sizing from effective PPI (final crop pixels ÷ printed inches; not sheet size, not ink-dot DPI).
- **E-123/E-124** — Single ICC conversion for printing, paper selection/physical proofing: external-only.
- **E-125** — Metadata retention/privacy: keep rights/credit in master; exclude GPS/sensitive fields on public copies; inspect exported file.
- **E-126** — Verified 3-2-1 backup and restore: originals + sidecars/recipes + deliverables; test restore.
- **E-127** — JPEG delivery from master; quality scale differs by app.
- **E-128/E-129/E-130/E-131** — TIFF/PSD/HEIF/AVIF: PNG/JPEG/WebP only; keep originals; external conversions for TIFF/PSD/AVIF; HEIF keep original/export JPEG.
- **E-163** — Content Credentials and post-export verification: external-only; verify distributed copy; readable disclosure.
- **E-166** — Non-destructive catalog/file organization: originals, working files/sidecars, exports separate; stable names.
- **E-175** — Marketplace-specific export and listing QA.
- **E-181** — Sports selects/IPTC captions/deadline transmission: metadata/transmission external; permitted tonal corrections only.
- **E-183/E-184** — Client proofing/versioned revisions; destination-specific final delivery and verification.
- **E-185** — Per-image benchmarks: quote/schedule from actual tier timings.

### Common Mistakes to Guard Against

- "Expecting RAW to recover detail never recorded by the sensor." / "Repeatedly saving an edited JPEG over the previous JPEG." (E-001)
- "Flattening the only master or failing to back up the catalog or sidecars." (E-027)
- "Assigning the destination profile instead of converting." / "Removing the embedded profile." / "Assuming all apps or platforms preserve Display P3." / "Assigning sRGB to wide-gamut pixel values instead of converting." / "Converting correctly but omitting the tag." (E-048)
- "Assigning sRGB to an Adobe RGB document to make a web copy." / "Guessing an unknown source profile with no reference." / "Expecting a narrower destination to preserve every saturated colour exactly." (E-049)
- "Choosing a large gamut but saving the editing master at low precision." / "Confusing the monitor profile with the document profile." / "Converting an already clipped sRGB file to ProPhoto and expecting lost colours to return." (E-047)
- "Using a profile for a different paper." / "Desaturating every gamut warning regardless of visual impact." / "Editing the master to compensate for one paper." / "Treating every gamut warning as a defect." (E-050)
- "Using a 72-PPI tag to try to change browser display size." / "Assuming a preferred export setting prevents a social platform from recompressing the file." (E-121)
- "Using the sheet dimensions when the print has margins." / "Treating ink-dot DPI as required image PPI." (E-122)
- "Leaving driver color correction on when the application manages color." / "Substituting the monitor profile for the printer profile." (E-123)
- "Comparing papers under different lights." / "Reusing the previous paper's profile or driver media setting." (E-124)
- "Assuming a website preserves embedded credits." / "Checking the catalog metadata instead of the exported file." (E-125)
- "Backing up only the Lightroom catalog." / "Keeping every copy on one drive or at one location." / "Never testing restoration." / "Mistaking a catalog backup for a backup of the photos." (E-126)
- "Repeatedly resaving a JPEG to make revisions." / "Treating quality numbers as equivalent across applications." (E-127)
- "Assuming every TIFF compression option is lossless." / "Assuming another editor will reconstruct Photoshop-specific layers." (E-128)
- "Flattening or overwriting the only editable revision." / "Sending a PSD without the linked assets needed to reopen it correctly." (E-129)
- "Renaming the extension rather than converting the file." / "Archiving only the automatically converted transfer copy." (E-130)
- "Comparing the same quality number across codecs instead of comparing the images." / "Providing no fallback for unsupported clients." (E-131)
- "Changing only PPI when the brief specifies pixel dimensions." / "Sharpening for a smaller size before the last reduction." (E-120)
- "Sharpening for delivery and then resizing again." / "Sharpening an export and applying a second output pass in the print workflow." (E-115)
- "Assuming a valid signature proves the scene happened as depicted." / "Assuming missing credentials prove AI use." / "Verifying only the local export and not the distributed copy." (E-163)
- "Assuming the catalog contains referenced RAW files." / "Renaming files outside the catalog without relinking." / "Mixing finals and masters." (E-166)
- "Using the wrong product variant." / "Reusing a promotional alternate as a regulated main image." / "Assuming one platform's size guidance applies everywhere." (E-175)
- "Trusting a roster shortcut without verification." / "Applying cosmetic or content edits to news images." / "Missing reactions while selecting only peak action." (E-181)
- "Renaming frames after proofs are sent." / "Accepting conflicting instructions from multiple reviewers." / "Overwriting a prior proof without tracking the replacement." (E-183)
- "Confusing pixel dimensions with PPI metadata." / "Leaving proof watermarks on finals." / "Sending a gallery link without testing downloads." (E-184)
- "Using a generic caption in place of a required label." / "Assuming consent or a small edit makes disclosure unnecessary." / "Letting a platform crop conceal the label." (E-083)
- "Sending a virtual dusk file as if it were captured at dusk." (E-179)
- "Assuming disclosure overrides a rule." / "Describing a composite only as 'enhanced'." / "Using strong tonal adjustments to remove relevant information without altering objects." (E-162)
- "Using the wrong product variant." (E-175)

### Sub-Iteration & Rollback Protocol

- If `validate` fails or clamps a value, fix the recipe in JSON and re-render/re-validate; never bypass validation.
- If export dimensions/file size/artifacts miss spec, adjust `--long`, `--q`, `--sharp`, or `--target` and re-export from the master/recipe — never resave the JPEG (E-127).
- If `save-sidecar` refuses (existing unrecognized sidecar, symlink, unsupported file), stop and report; use `--force` only for a Photograph-owned sidecar with user approval.
- If the destination requires an unsupported format/profile (TIFF/PSD/AVIF, Adobe RGB/Display P3/CMYK, ICC soft-proof, C2PA), stop at the Photograph export (sRGB PNG/JPEG) and use an external tool, documenting the step.
- If verification finds original modified, wrong recipe, stale export, or wrong variant, discard the export and redo from the checkpoint.

### Exit Gate Criteria

- [ ] `validate` passes on the final recipe.
- [ ] Sidecar saved (if requested) and re-loads to the same recipe; ownership rules respected; original file untouched (hash/mtime verified).
- [ ] Every export reopened and inspected: dimensions, format, size, sRGB colour, output sharpening (no halos), frame/text, pair/split labels, metadata/privacy (GPS stripped or `--no-exif`).
- [ ] Destination specs met (placement dimensions/aspect/quality budget; print PPI/format notes; channel/variant naming).
- [ ] Backups/archive considered (original + sidecar/recipe + exports); proofing/version rules respected.
- [ ] Handback report written: what changed, recipe/sidecar paths, exports, verified checks, limitations/research gaps.

---

## Cross-pass troubleshooting quick table

| Symptom | First suspect | Fix / rollback |
| --- | --- | --- |
| Subject still dark against bright background | Global exposure limited by highlights | Pass 4 subject mask `exposure`/`shadows` (E-005/E-017); don't blow background |
| Sky looks grey or flat after highlight recovery | No remaining highlight data | Roll back `highlights`; accept clip; check RAW vs JPEG (E-004/E-001) |
| Coloured halo around trees/skyline | `dehaze`/`clarity`/sky mask overreach | Lower delta; subtract trees/ridge component; check 100% (E-091/E-172) |
| Plastic skin | `texture`/`clarity`/`noise`/`blur` on skin mask too strong | Roll back skin deltas; keep pores; compare delivery size (E-058/E-077) |
| Repeated texture around retouch | Same donor reused | Move `dx`/`dy` or switch heal↔clone; remove spot (E-060/E-061) |
| Skin orange/green under Look | Grade/HSL/Look stacked | Lower `lookAmt`, reduce grade sat, check orange band/HSL; skin protection is not absolute |
| Banding in sky gradient | HSL blue lum too strong / 8-bit JPEG | Reduce HSL/contrast deltas; use PNG for master; check gl16 pipeline (E-139) |
| Grain too strong at delivery size | Judged only at 100% / Look fx | Lower `grain`/`grainSize` or `lookAmt`; re-render at export long edge (E-147) |
| Sharpening halos / red fringes | `sharpen`/`radius`/`halation` too high | Lower amount/radius, raise `sharpMask`, lower `halation` (E-113/E-155) |
| Series drift | Different lighting/WB/masks per frame | Re-run `match-vibe` from anchor; fix per-frame WB/exposure/crop/mask (E-045) |
| Export wrong dimensions or PPI confusion | `--long` vs `--target` vs PPI tag | Set pixel dimensions explicitly; compute effective PPI externally (E-120/E-122) |
| Sidecar refused | Unrecognized existing sidecar/symlink | Stop and report; never `--force` without approval |
