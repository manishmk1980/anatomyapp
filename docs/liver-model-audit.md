# Liver Model Audit — Phase L1

**Date:** 2026-08-17  
**Scope:** Liver only. Read-only audit; no model or runtime changes.  
**Source assets:** `public/models/liver.glb` (unmodified)  
**Audit tool:** `scripts/audit-liver-glb.py` → `docs/liver-glb-inventory.json`

---

## 1. Current liver GLB summary

| Property | Value |
|---|---|
| File path | `public/models/liver.glb` |
| File size | 2,660,384 bytes (~2.54 MiB) |
| GLB version | 2 |
| glTF version | 2.0 |
| Generator | glTF-Transform v4.4.2 |
| Scenes | 1 |
| Nodes | 1 |
| Meshes | 1 |
| Primitives | 1 |
| Materials | 1 |
| Textures / images | 1 / 1 |
| Animations / skins | 0 / 0 |
| Accessors / bufferViews / buffers | 4 / 5 / 2 |
| Vertex count (POSITION accessor) | 214,401 |
| Application extras | **None** |

The asset is a **single Tripo-generated monolithic mesh** with auto-generated UUID-style names. There is no semantic segmentation, no named anatomical sub-meshes, and no custom metadata in `extras`.

**Coordinate note:** The POSITION accessor uses `componentType: 5122` (signed 16-bit integer), with declared bounds approximately `[-32547, -32767, -16790]` to `[32547, 32767, 16790]`. At runtime, `AnatomyAssetManager` normalises every organ into a `FIT_SIZE = 3.8` unit cube centred on the origin (`app/lib/three/loaders.ts`). Hotspot coordinates in `anatomy-data.ts` are authored in that normalised pivot space, not in raw GLB units.

---

## 2. Scene graph inventory

```
scene[0] (unnamed)
└── node[0] tripo_node_1c7e641c-603f-41bd-b81d-f90f99063845
    └── mesh[0] meshes[0]
        └── primitive[0]  material=0  attributes=[NORMAL, POSITION, TEXCOORD_0]  mode=TRIANGLES
```

| Index | Type | Name | Notes |
|---|---|---|---|
| 0 | Scene | *(unnamed)* | Root node list: `[0]` |
| 0 | Node | `tripo_node_1c7e641c-603f-41bd-b81d-f90f99063845` | Only node; holds mesh 0 |
| 0 | Mesh | `meshes[0]` | Generic placeholder name |
| 0 | Material | `tripo_material_1c7e641c-603f-41bd-b81d-f90f99063845` | Textured PBR material |
| 0 | Texture / image | *(unnamed)* | Single albedo (or combined PBR) map |

There are **no child nodes**, no instancing, and no scene hierarchy beyond a flat root → mesh relationship.

---

## 3. Mesh and material inventory

### Meshes

| Mesh index | Name | Primitives | Material | Attributes |
|---|---|---|---|---|
| 0 | `meshes[0]` | 1 | 0 | NORMAL, POSITION, TEXCOORD_0 |

The entire liver — parenchyma, surface detail, and any incidental geometry — is one continuous triangle soup. **No sub-mesh can be targeted by name or index for a specific anatomical structure.**

### Materials

| Material index | Name | alphaMode | doubleSided | extras |
|---|---|---|---|---|
| 0 | `tripo_material_1c7e641c-603f-41bd-b81d-f90f99063845` | OPAQUE (default) | default | none |

At load time the viewer applies uniform material tuning (roughness clamp, anisotropy, normal scale 0.62×, no metalness). The liver uses **one shared material** for the whole organ.

**Targeting implication:** Per-structure tint, isolate, or hide requires either (a) a rebuilt/segmented model with per-structure materials, or (b) vertex-colour / texture-mask approaches not present in the current asset.

---

## 4. Existing liver hotspot inventory

Hotspots are defined in `app/lib/anatomy-data.ts` and labelled via locale files (e.g. `app/i18n/organs/en.ts`) keyed by hotspot `id`. Positions are in normalised pivot space (`FIT_SIZE = 3.8`).

### Learn-mode hotspots (anatomy-data)

| id | Label source | TA term (canonical) | Position `[x, y, z]` | Colour | Purpose | Classification |
|---|---|---|---|---|---|---|
| `right-lobe` | Locale `hotspots.right-lobe.label` → "Right Lobe" | `Lobus hepatis dexter` | `[-0.75, 0.35, 0.75]` | `#ee7c6a` | Educational callout for the largest hepatic lobe; quiz target | **Gross anatomy** |
| `left-lobe` | Locale `hotspots.left-lobe.label` → "Left Lobe" | `Lobus hepatis sinister` | `[0.85, 0.25, 0.75]` | `#f2a33b` | Educational callout for left lobe crossing midline; quiz target | **Gross anatomy** |
| `portal` | Locale `hotspots.portal.label` → "Portal Vein" | `Vena portae hepatis` | `[0.1, -0.3, 0.82]` | `#6393d8` | Educational callout for portal inflow region; quiz target | **Vessel / landmark** |

Hotspots are rendered by `HotspotLayer` (`app/lib/three/hotspots.ts`), which snaps authored coordinates onto the nearest mesh vertex using directional cones from the organ centre. They are **screen-space billboard markers**, not mesh-attached semantic objects.

### Report-linked markers (liver-report-visual.ts)

These are **not** in `anatomy-data.ts`; they are injected at runtime when LFT report values are out of range.

| id | Label source | Position `[x, y, z]` | Colour | Purpose | Classification |
|---|---|---|---|---|---|
| `report-tissue` | Hard-coded in `liver-report-visual.ts` → "Liver-cell related marker" | `[-0.75, 0.35, 0.75]` | `#d7963a` | Non-diagnostic indicator when ALT/AST out of range; **same coordinates as `right-lobe`** | **Report-linked marker** |
| `report-bile-flow` | Hard-coded → "Bile-flow related marker" | `[0.1, -0.3, 0.82]` | `#c97b2b` | Non-diagnostic indicator when ALP/GGT/bilirubin out of range; **same coordinates as `portal`** | **Report-linked marker** |

Report markers use a separate `HotspotLayer` variant (`variant: "report"`) in `AnatomyViewer` (`app/lib/three/viewer.ts`).

### Coordinate overlap map

| Pivot position | Learn hotspot | Report marker |
|---|---|---|
| `[-0.75, 0.35, 0.75]` | `right-lobe` | `report-tissue` |
| `[0.1, -0.3, 0.82]` | `portal` | `report-bile-flow` |
| `[0.85, 0.25, 0.75]` | `left-lobe` | — |

---

## 5. Existing report-linked visual behaviour

Implemented in `app/lib/liver-report-visual.ts` and `AnatomyViewer` report section.

| Feature | Trigger | Visual effect | Scope |
|---|---|---|---|
| Tissue alert marker | ALT or AST out of range | Report-layer dot at `report-tissue` position | Marker only |
| Bile-flow alert marker | ALP, GGT, total/direct bilirubin out of range | Report-layer dot at `report-bile-flow` position | Marker only |
| Function alert flag | Albumin, total protein, or PT/INR out of range | Legend item only (`functionAlert: true`); **no 3D marker or tint** | UI legend |
| Tissue tint | `tissueAlert && reportViewEnabled` | All `MeshStandardMaterial` instances: colour lerp 20% toward `#d4a24a`, emissive `#c4923a` at intensity 0.16 | **Whole organ** |
| Report view toggle | Liver + report applied | Switches between standard anatomy hotspots and report-linked layer | UI (`OrganViewer.tsx`) |

**Important constraints for Phase L2:**

- Report markers must be preserved at their current coordinates.
- Tissue tint currently affects **every** liver material — there is only one.
- No structure-specific report mapping exists beyond the two fixed marker positions.

---

## 6. Structures that can be directly targeted

Given the current GLB, **only the whole organ mesh** can be targeted programmatically:

| Target | Mesh / material | Method |
|---|---|---|
| Entire liver shell | `meshes[0]` / material 0 | Raycast, wireframe toggle, cross-section, whole-organ emissive tint |
| Whole-organ report tint | material 0 | Existing `applyTissueTint()` |

**No anatomical sub-structure** (lobe, segment, vessel, duct) exists as a separate mesh, material, primitive, or named node. Any finer targeting today is **marker-only** via fixed pivot coordinates.

---

## 7. Structures that currently require markers

All structure-specific interaction beyond "whole liver" requires authored hotspot coordinates:

| Structure (conceptual) | Current mechanism | Hotspot / marker id |
|---|---|---|
| Right lobe | Learn marker | `right-lobe` |
| Left lobe | Learn marker | `left-lobe` |
| Portal vein region | Learn marker | `portal` |
| Liver-cell report context | Report marker (overlaps right lobe) | `report-tissue` |
| Bile-flow report context | Report marker (overlaps portal) | `report-bile-flow` |

Every other liver structure listed in the semantic specification (segments, individual veins, ducts, surfaces, ligaments) has **no representation** in code or model today.

---

## 8. Structures missing from the model

The following are **not present** as geometry, materials, or metadata in `liver.glb`:

- Anatomical lobes as separate meshes (right, left, caudate, quadrate)
- Surfaces (diaphragmatic, visceral) as distinguishable geometry
- Porta hepatis as a defined opening/landmark mesh
- Falciform ligament
- Gallbladder (often shown with liver in educational models)
- Portal vein, hepatic artery, hepatic veins, IVC as vessel geometry
- Biliary tree (intrahepatic and extrahepatic ducts)
- Couinaud segments I–VIII
- Any semantic IDs, layer tags, or `extras` for automated targeting

Visual confirmation of gross lobe *shape* exists only as painted texture/normal detail on the monolithic mesh — not as addressable geometry.

---

## 9. Risks in applying tint to current materials

| Risk | Detail |
|---|---|
| Whole-organ side effects | `applyTissueTint()` modifies **all** materials on the organ. With one material this tints the entire liver uniformly — cannot highlight a lobe or segment. |
| Report vs learn conflict | Tissue tint runs globally while report markers sit at fixed points; users may infer localised damage from a global colour change. |
| Material snapshot coupling | Tint restores from snapshots on report clear; layer toggles or future per-mesh materials must integrate with `reportSnapshots` to avoid stale colours. |
| Texture preservation | Lerp on `material.color` shifts the albedo multiplier; heavy tint may reduce perceived texture detail and make educational labels harder to read. |
| Emissive stacking | Report emissive (0.16) is applied on top of tuned base materials; combined with future layer highlights, emissive values could clip or look inconsistent across organs. |
| Wireframe / cross-section interaction | `toggleLayers()` and clipping planes operate on the same single material; tinted wireframe may look muddy. |
| No rollback per structure | Without per-structure materials, selective untint is impossible. |

---

## 10. Risks in using fixed marker coordinates

| Risk | Detail |
|---|---|
| Mesh-authoring drift | Hotspots snap to nearest surface vertex (`snapToSurface`). If `liver.glb` is replaced without re-authoring coordinates, markers may jump to wrong surface regions. |
| Monolithic mesh ambiguity | Directional cone snapping from organ centre can attach a marker to geometrically nearest but anatomically wrong triangle on a smooth shell. |
| Coordinate reuse | `report-tissue` shares `right-lobe` position; `report-bile-flow` shares `portal`. Layer system must not duplicate or collide when both learn and report views are active. |
| No vessel geometry anchor | Portal marker indicates a *region*, not a traceable portal vein mesh. |
| Left lobe under-specified | Only one learn marker; caudate/quadrate have no markers at all. |
| Scale normalisation dependency | Coordinates assume `FIT_SIZE = 3.8` normalisation in `loaders.ts`. Changing fit logic breaks all authored positions. |
| Camera-dependent readability | Markers are billboards with view lift; dense future marker sets may overlap on anterior/posterior views. |

---

## 11. Recommendation

### Verdict: **Enhance current model (segmented rebuild of the same asset pipeline)**

| Option | Assessment |
|---|---|
| **Enhance current model** | **Recommended for Phase L2–L3.** Keep the existing GLB for backward compatibility and report workflow. Produce a **companion semantic GLB** (or in-place artist pass) with named meshes/materials per target structure, stable semantic IDs in `extras`, and preserved normalised bounding box. |
| Partially rebuild | Likely required regardless — the current Tripo monolith must be split in DCC tooling (Blender) or regenerated with explicit part prompts. Texture quality can be retained from the current asset as a reference bake. |
| Replace with semantic segmented model | **Long-term target** for Couinaud segments and vessel tracing. Full replacement is unnecessary for Phase L2 if a dual-asset strategy (legacy + semantic) is used. |

**Rationale:** The current model is adequate as a visual shell but provides **zero machine-readable structure**. Markers cover three gross regions only. Report workflow depends on stable coordinates and whole-organ tint — both must keep working. A segmented rebuild preserving scale and silhouette is lower risk than swapping to an unrelated model that would invalidate hotspot coordinates and user familiarity.

---

## Structure status matrix

Statuses: **Separate mesh** · **Part of combined mesh** · **Marker only** · **Missing** · **Requires visual confirmation**

### Overview

| Structure | Status | Notes |
|---|---|---|
| Right lobe | Marker only | `right-lobe` hotspot; shape visible in texture only |
| Left lobe | Marker only | `left-lobe` hotspot |
| Caudate lobe | Missing | Not labelled or marked |
| Quadrate lobe | Missing | Not labelled or marked |
| Diaphragmatic surface | Part of combined mesh | No separate geometry; **requires visual confirmation** for orientation |
| Visceral surface | Part of combined mesh | **Requires visual confirmation** |
| Porta hepatis | Marker only | Approximated by `portal` hotspot region |
| Falciform ligament | Missing | |
| Gallbladder | Missing | Not in current asset |

### Vascular

| Structure | Status | Notes |
|---|---|---|
| Main portal vein | Marker only | `portal` hotspot; no vessel mesh |
| Right portal vein | Missing | |
| Left portal vein | Missing | |
| Hepatic artery | Missing | |
| Right hepatic vein | Missing | |
| Middle hepatic vein | Missing | |
| Left hepatic vein | Missing | |
| Inferior vena cava | Missing | |

### Biliary

| Structure | Status | Notes |
|---|---|---|
| Right hepatic duct | Missing | |
| Left hepatic duct | Missing | |
| Common hepatic duct | Missing | |
| Cystic duct | Missing | |
| Common bile duct | Missing | |
| Intrahepatic biliary tree | Missing | |

### Segments (Couinaud)

| Structure | Status | Notes |
|---|---|---|
| Segment I (caudate) | Missing | |
| Segment II | Missing | |
| Segment III | Missing | |
| Segment IVa | Missing | |
| Segment IVb | Missing | |
| Segment V | Missing | |
| Segment VI | Missing | |
| Segment VII | Missing | |
| Segment VIII | Missing | |

### Report-linked (non-anatomical)

| Structure | Status | Notes |
|---|---|---|
| Liver-cell related indicator | Marker only | `report-tissue`; overlaps right lobe |
| Bile-flow related indicator | Marker only | `report-bile-flow`; overlaps portal |
| Function alert | Missing (3D) | Legend-only flag; no geometry |

---

## Related files (read-only inspection)

| File | Role |
|---|---|
| `public/models/liver.glb` | 3D asset (unmodified) |
| `app/lib/anatomy-data.ts` | Hotspot definitions |
| `app/lib/three/loaders.ts` | GLB load, FIT_SIZE normalisation |
| `app/lib/three/viewer.ts` | Hotspot layers, report tint, camera |
| `app/lib/three/hotspots.ts` | Surface snap, marker rendering |
| `app/lib/liver-report-visual.ts` | Report marker positions and tint triggers |
| `app/components/OrganViewer.tsx` | Report view UI toggle |
| `app/components/AnatomyApp.tsx` | Liver learn/report panel routing |
| `docs/liver-glb-inventory.json` | Machine-readable GLB inventory |
