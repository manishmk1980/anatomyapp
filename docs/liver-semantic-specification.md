# Liver Semantic Specification — Phase L1

**Date:** 2026-08-17  
**Status:** Planning document for Phase L2+  
**Companion audit:** `docs/liver-model-audit.md`  
**GLB inventory:** `docs/liver-glb-inventory.json`

This document defines the target semantic structure list for a layer-based liver viewer. It does not implement runtime behaviour.

**Legend — available in current model**

| Value | Meaning |
|---|---|
| yes | Separate mesh or reliably identifiable geometry exists today |
| no | Not present in current GLB or codebase |
| uncertain | Gross shape may be implied by texture/silhouette only; needs visual confirmation |

**Legend — expected target type**

| Type | Meaning |
|---|---|
| mesh | Selectable/highlightable geometry segment |
| marker | Authorised pivot-space billboard when mesh unavailable |

**Legend — implementation priority**

| Priority | Meaning |
|---|---|
| P0 | Required for Phase L2 MVP |
| P1 | Next slice after L2 |
| P2 | Requires model enhancement or medical review |
| P3 | Couinaud / advanced; defer |

**Legend — medical-review status**

| Status | Meaning |
|---|---|
| approved | Clinically reviewed label and placement |
| draft | Engineering placeholder; not clinically verified |
| deferred | Needs specialist review before exposure |

---

## Overview structures

| semantic id | display label | category | target type | available | proposed camera view | report tags | priority | medical-review |
|---|---|---|---|---|---|---|---|---|
| `liver.lobe.right` | Right Lobe | overview | marker → mesh | uncertain | Oblique anterior-right, elevation +15° | — | P0 | draft |
| `liver.lobe.left` | Left Lobe | overview | marker → mesh | uncertain | Oblique anterior-left, elevation +15° | — | P0 | draft |
| `liver.lobe.caudate` | Caudate Lobe | overview | marker | no | Posterior-superior, near midline | — | P2 | deferred |
| `liver.lobe.quadrate` | Quadrate Lobe | overview | marker | no | Inferior anterior, porta adjacency | — | P2 | deferred |
| `liver.surface.diaphragmatic` | Diaphragmatic Surface | overview | mesh | uncertain | Superior oblique looking down | — | P1 | draft |
| `liver.surface.visceral` | Visceral Surface | overview | mesh | uncertain | Inferior anterior oblique | — | P1 | draft |
| `liver.landmark.porta-hepatis` | Porta Hepatis | overview | marker | uncertain | Anterior-inferior, centred on hilum | bile-flow | P0 | draft |
| `liver.ligament.falciform` | Falciform Ligament | overview | marker | no | Anterior midline sagittal oblique | — | P2 | deferred |
| `liver.organ.gallbladder` | Gallbladder | overview | marker | no | Inferior surface, right of midline | bile-flow | P2 | deferred |

### Notes — overview

- `liver.lobe.right` and `liver.lobe.left` map to existing hotspots `right-lobe` and `left-lobe`.
- `liver.landmark.porta-hepatis` maps to existing hotspot `portal`.
- Lobes are **uncertain** as meshes: visible as sculpted regions on the monolith but not separately addressable.

---

## Vascular structures

| semantic id | display label | category | target type | available | proposed camera view | report tags | priority | medical-review |
|---|---|---|---|---|---|---|---|---|
| `liver.vessel.portal.main` | Main Portal Vein | vascular | marker | no | Porta hepatis close-up, anterior-inferior | bile-flow | P0 | draft |
| `liver.vessel.portal.right` | Right Portal Vein | vascular | marker | no | Right hilum, depth +10° | — | P2 | deferred |
| `liver.vessel.portal.left` | Left Portal Vein | vascular | marker | no | Left hilum, depth +10° | — | P2 | deferred |
| `liver.vessel.hepatic-artery` | Hepatic Artery | vascular | marker | no | Porta hepatis close-up, slightly lateral | — | P2 | deferred |
| `liver.vessel.hepatic.right` | Right Hepatic Vein | vascular | marker | no | Posterior-superior, right | — | P2 | deferred |
| `liver.vessel.hepatic.middle` | Middle Hepatic Vein | vascular | marker | no | Posterior-superior, midline | — | P2 | deferred |
| `liver.vessel.hepatic.left` | Left Hepatic Vein | vascular | marker | no | Posterior-superior, left | — | P2 | deferred |
| `liver.vessel.ivc` | Inferior Vena Cava | vascular | marker | no | Posterior groove view | — | P2 | deferred |

### Notes — vascular

- `liver.vessel.portal.main` should **alias** the existing `portal` learn hotspot and `report-bile-flow` marker region in Phase L2.
- No vessel geometry exists in the current GLB; all entries are marker-first until model enhancement.

---

## Biliary structures

| semantic id | display label | category | target type | available | proposed camera view | report tags | priority | medical-review |
|---|---|---|---|---|---|---|---|---|
| `liver.biliary.duct.hepatic.right` | Right Hepatic Duct | biliary | marker | no | Porta / hilum inferior oblique | bile-flow | P2 | deferred |
| `liver.biliary.duct.hepatic.left` | Left Hepatic Duct | biliary | marker | no | Porta / hilum inferior oblique | bile-flow | P2 | deferred |
| `liver.biliary.duct.common-hepatic` | Common Hepatic Duct | biliary | marker | no | Inferior porta, zoom +20% | bile-flow | P1 | draft |
| `liver.biliary.duct.cystic` | Cystic Duct | biliary | marker | no | Gallbladder fossa view | bile-flow | P2 | deferred |
| `liver.biliary.duct.common` | Common Bile Duct | biliary | marker | no | Inferior exit from porta | bile-flow | P1 | draft |
| `liver.biliary.tree.intrahepatic` | Intrahepatic Biliary Tree | biliary | marker | no | Parenchyma cross-section or transparent overlay | bile-flow | P3 | deferred |

### Notes — biliary

- Biliary structures tie logically to `bile-flow` report tags (ALP, GGT, bilirubin) but must remain **non-diagnostic** educational overlays.
- No duct geometry in current model.

---

## Couinaud segments

| semantic id | display label | category | target type | available | proposed camera view | report tags | priority | medical-review |
|---|---|---|---|---|---|---|---|---|
| `liver.segment.1` | Segment I (Caudate) | segment | marker | no | Posterior-superior midline | — | P3 | deferred |
| `liver.segment.2` | Segment II | segment | marker | no | Superior-left lateral | — | P3 | deferred |
| `liver.segment.3` | Segment III | segment | marker | no | Inferior-left lateral | — | P3 | deferred |
| `liver.segment.4a` | Segment IVa | segment | marker | no | Superior anterior midline | — | P3 | deferred |
| `liver.segment.4b` | Segment IVb | segment | marker | no | Inferior anterior midline | — | P3 | deferred |
| `liver.segment.5` | Segment V | segment | marker | no | Anterior-right inferior | — | P3 | deferred |
| `liver.segment.6` | Segment VI | segment | marker | no | Posterior-right inferior | — | P3 | deferred |
| `liver.segment.7` | Segment VII | segment | marker | no | Posterior-right superior | — | P3 | deferred |
| `liver.segment.8` | Segment VIII | segment | marker | no | Anterior-right superior | — | P3 | deferred |

### Notes — segments

- **Excluded from Phase L2** per scope: no Couinaud visual simulation yet.
- Segment IDs use stable form `liver.segment.<n>` with `4a` / `4b` suffixes.
- All segments are **missing** from the current GLB; future segmented model should use mesh target type.

---

## Report-linked structures (preserve in all phases)

| semantic id | display label | category | target type | available | proposed camera view | report tags | priority | medical-review |
|---|---|---|---|---|---|---|---|---|
| `liver.report.tissue` | Liver-cell related marker | report | marker | yes | Same as right lobe default | tissue (ALT, AST) | P0 | draft |
| `liver.report.bile-flow` | Bile-flow related marker | report | marker | yes | Same as porta default | bile-flow | P0 | draft |
| `liver.report.function` | Function alert | report | marker (UI only today) | no | N/A — legend only | function | P2 | deferred |

**Hard requirement:** Phase L2 must preserve existing coordinates:

- `liver.report.tissue` → `[-0.75, 0.35, 0.75]`
- `liver.report.bile-flow` → `[0.1, -0.3, 0.82]`

Do not relocate or merge these with learn-mode markers without an explicit migration plan.

---

## Camera preset convention (proposed)

Camera presets should be expressed relative to the normalised pivot (`FIT_SIZE = 3.8`, default rotation `{ x: 0.05, y: -0.28, z: 0 }`):

| preset id | intent | camera position (approx) | target |
|---|---|---|---|
| `liver.camera.default` | Home view | `(0, 1.05, 8.2)` | `(0, 0.02, 0)` |
| `liver.camera.anterior` | Anterior overview | `(0, 0.3, 7.5)` | `(0, 0, 0)` |
| `liver.camera.porta` | Porta hepatis | `(0.5, -0.8, 6.8)` | `(0.1, -0.3, 0)` |
| `liver.camera.right-lobe` | Right lobe emphasis | `(-2.2, 0.5, 6.5)` | `(-0.75, 0.35, 0)` |
| `liver.camera.left-lobe` | Left lobe emphasis | `(2.2, 0.4, 6.5)` | `(0.85, 0.25, 0)` |
| `liver.camera.superior` | Diaphragmatic surface | `(0, 4.5, 4.0)` | `(0, 0.2, 0)` |
| `liver.camera.posterior` | Posterior / IVC groove | `(0, 0.5, -7.0)` | `(0, 0, 0)` |

Exact values to be tuned in Phase L2 against the live model.

---

## Layer taxonomy (target UI)

| layer id | display label | structures included |
|---|---|---|
| `liver.layer.overview` | Overview | Lobes, surfaces, porta, ligament, gallbladder |
| `liver.layer.vascular` | Vascular | Portal system, hepatic artery, hepatic veins, IVC |
| `liver.layer.biliary` | Biliary | Hepatic ducts, cystic duct, CBD, intrahepatic tree |
| `liver.layer.segments` | Segments | Couinaud I–VIII *(Phase L3+)* |
| `liver.layer.report` | Report-linked | Existing report markers and whole-organ tissue tint |

Phase L2 implements **Overview**, **Vascular**, **Biliary**, and preserves **Report-linked** behaviour. **Segments** layer is spec-only until L3.

---

## Phase L2 — smallest safe implementation slice

Phase L2 is the first code slice that introduces semantic structure awareness **without** changing report classification, the liver report form, upload workflow, 3D report mappings, other organs, PM2/deployment, production server, or the existing `liver.glb` asset.

### 1. New liver structure registry

Create `app/lib/liver-structure-registry.ts` (name tentative) exporting:

- Stable semantic ids from this document (P0 entries first).
- Mapping to `{ category, displayLabelKey, targetType, hotspotId?, meshName?, reportTag? }`.
- Explicit aliases:
  - `liver.lobe.right` ↔ hotspot `right-lobe`
  - `liver.lobe.left` ↔ hotspot `left-lobe`
  - `liver.landmark.porta-hepatis` ↔ hotspot `portal`
  - `liver.vessel.portal.main` ↔ hotspot `portal`
  - `liver.report.tissue` ↔ report marker `report-tissue`
  - `liver.report.bile-flow` ↔ report marker `report-bile-flow`
- `availableInCurrentModel: boolean` flags driven from audit (mostly `false` for mesh, `true` for existing markers).

No changes to `anatomy-data.ts` coordinates in L2.

### 2. Overview / Vascular / Biliary layer controls

- Liver-only UI control (tab group or toggle cluster) in learn mode.
- Selecting a layer filters which structure list / markers are eligible for selection and legend display.
- Layers are **visibility filters**, not geometry splits, until a semantic GLB exists.
- Default layer: Overview.

### 3. Marker fallback for missing meshes

- For every structure with `targetType: marker` or `availableInCurrentModel: false`, render using the existing `HotspotLayer` pipeline.
- New structures without authored coordinates remain **listed but disabled** ("Not available in current model") until coordinates are medically reviewed.
- Do **not** invent coordinates for P1+ structures in L2.

### 4. Camera presets

- Implement `AnatomyViewer.focusStructure(semanticId)` (or liver-specific helper) using the preset table above for P0 structures only.
- Smooth tween consistent with existing `gsap` camera animations in `viewer.ts`.
- Invoked when user selects a structure from the layer panel.

### 5. Explicit exclusions (Phase L2)

| Excluded | Reason |
|---|---|
| Couinaud segment simulation | P3; no model support; deferred to L3+ |
| New medical diagnosis logic | Report classification unchanged |
| Changes to `liver-report-visual.ts` behaviour | Preserve report-linked markers and tissue tint |
| Changes to `liver.glb` | Asset frozen per scope |
| Per-structure mesh tint / isolate | Requires segmented model (L3 or asset pass) |
| Other organs | Liver-only scope |

### 6. Preserve existing report-linked markers

- Report view toggle in `OrganViewer.tsx` remains unchanged.
- `buildLiverReportVisualState()` output continues to drive `reportLayer` and `applyTissueTint()`.
- Semantic registry **references** report ids; does not relocate or duplicate markers when report view is active.
- Layer controls in learn mode must not interfere with report mode tab state (`AnatomyApp.tsx` learn/report panels).

### 7. Suggested L2 file touch list

| File | Change |
|---|---|
| `app/lib/liver-structure-registry.ts` | **New** — semantic ids, layer membership, hotspot aliases |
| `app/components/LiverStructurePanel.tsx` | **New** — layer tabs + structure list (learn mode) |
| `app/components/AnatomyApp.tsx` | Wire panel for liver learn mode only |
| `app/lib/three/viewer.ts` | Add `focusStructure()` / camera preset map for liver |
| `app/i18n/organs/*.ts` | Add translation keys for new structure labels (optional in L2 if English fallback acceptable) |

**Do not modify in L2:** `anatomy-data.ts` (coordinates), `liver-report-visual.ts`, `LiverReportPanel.tsx`, report upload routes, PM2 configs, `public/models/liver.glb`.

### 8. L2 acceptance criteria

- [ ] User can switch Overview / Vascular / Biliary layers in liver learn mode.
- [ ] P0 structures appear in the panel with correct labels and categories.
- [ ] Selecting a P0 structure with an existing hotspot animates the camera and highlights the marker.
- [ ] Structures without markers show a non-destructive " unavailable" state.
- [ ] Report-linked view behaves identically to pre-L2 when LFT report is applied.
- [ ] `npm run lint` and `npm run build:next` pass.
- [ ] No changes to other organs.

---

## Appendix — id cross-reference to existing hotspots

| semantic id | existing id | source file |
|---|---|---|
| `liver.lobe.right` | `right-lobe` | `anatomy-data.ts` |
| `liver.lobe.left` | `left-lobe` | `anatomy-data.ts` |
| `liver.landmark.porta-hepatis` | `portal` | `anatomy-data.ts` |
| `liver.vessel.portal.main` | `portal` | `anatomy-data.ts` (shared) |
| `liver.report.tissue` | `report-tissue` | `liver-report-visual.ts` |
| `liver.report.bile-flow` | `report-bile-flow` | `liver-report-visual.ts` |
