import type { HotspotStructure } from "./anatomy-data";
import type { Hotspot } from "../i18n/merge";

/** Stable semantic identifiers from docs/liver-semantic-specification.md */
export type LiverSemanticId = string;

export type LiverStructureCategory = "overview" | "vascular" | "biliary" | "segment" | "report";

export type LiverStructureAvailability = "mesh" | "marker" | "planned";

export type LiverStructurePriority = "P0" | "P1" | "P2" | "P3";

export type LiverMedicalReviewStatus = "approved" | "draft" | "deferred";

export type LiverReportTag = "tissue" | "bile-flow" | "function";

export type LiverEducationalLayer = "overview" | "vascular" | "biliary";

export type LiverCameraPresetId =
  | "liver-anterior-right"
  | "liver-anterior-left"
  | "liver-porta-region"
  | "liver-posterior-right";

export type LiverCameraPreset = {
  id: LiverCameraPresetId;
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
};

export type LiverStructureTarget =
  | { kind: "mesh"; meshName: string }
  | { kind: "marker"; hotspotId: string; position: [number, number, number]; color: string; ta: string }
  | { kind: "planned" };

export type LiverStructure = {
  id: LiverSemanticId;
  /** English draft label — localized copy comes from locale hotspot keys when available. */
  label: string;
  category: LiverStructureCategory;
  availability: LiverStructureAvailability;
  target: LiverStructureTarget;
  cameraPreset: LiverCameraPresetId | null;
  priority: LiverStructurePriority;
  reportTags: LiverReportTag[];
  medicalReviewStatus: LiverMedicalReviewStatus;
  /** Existing locale hotspot id when this structure maps to a learn-mode marker. */
  localeHotspotId?: string;
};

/** Monolithic liver mesh node from docs/liver-glb-inventory.json */
export const LIVER_MESH_NODE = "tripo_node_1c7e641c-603f-41bd-b81d-f90f99063845";

/** Authorised pivot-space coordinates — single source for learn-mode markers. */
const HOTSPOT_COORDS = {
  "right-lobe": {
    position: [-0.75, 0.35, 0.75] as [number, number, number],
    color: "#ee7c6a",
    ta: "Lobus hepatis dexter",
  },
  "left-lobe": {
    position: [0.85, 0.25, 0.75] as [number, number, number],
    color: "#f2a33b",
    ta: "Lobus hepatis sinister",
  },
  portal: {
    position: [0.1, -0.3, 0.82] as [number, number, number],
    color: "#6393d8",
    ta: "Vena portae hepatis",
  },
} as const;

export type LiverHotspotId = keyof typeof HOTSPOT_COORDS;

export const LIVER_CAMERA_PRESETS: Record<LiverCameraPresetId, LiverCameraPreset> = {
  "liver-anterior-right": {
    id: "liver-anterior-right",
    position: { x: -1.8, y: 0.55, z: 7.2 },
    target: { x: -0.75, y: 0.35, z: 0 },
  },
  "liver-anterior-left": {
    id: "liver-anterior-left",
    position: { x: 1.8, y: 0.45, z: 7.2 },
    target: { x: 0.85, y: 0.25, z: 0 },
  },
  "liver-porta-region": {
    id: "liver-porta-region",
    position: { x: 0.45, y: -0.55, z: 7.0 },
    target: { x: 0.1, y: -0.3, z: 0 },
  },
  "liver-posterior-right": {
    id: "liver-posterior-right",
    position: { x: -3.1, y: 1.35, z: -5.6 },
    target: { x: -0.95, y: 0.08, z: -0.12 },
  },
};

function markerTarget(hotspotId: LiverHotspotId): LiverStructureTarget {
  const coords = HOTSPOT_COORDS[hotspotId];
  return {
    kind: "marker",
    hotspotId,
    position: coords.position,
    color: coords.color,
    ta: coords.ta,
  };
}

/** All liver structures from the semantic specification. */
export const LIVER_STRUCTURES: readonly LiverStructure[] = [
  // --- Overview ---
  {
    id: "liver.lobe.right",
    label: "Right Lobe",
    category: "overview",
    availability: "marker",
    target: markerTarget("right-lobe"),
    cameraPreset: "liver-anterior-right",
    priority: "P0",
    reportTags: [],
    medicalReviewStatus: "draft",
    localeHotspotId: "right-lobe",
  },
  {
    id: "liver.lobe.left",
    label: "Left Lobe",
    category: "overview",
    availability: "marker",
    target: markerTarget("left-lobe"),
    cameraPreset: "liver-anterior-left",
    priority: "P0",
    reportTags: [],
    medicalReviewStatus: "draft",
    localeHotspotId: "left-lobe",
  },
  {
    id: "liver.lobe.caudate",
    label: "Caudate Lobe",
    category: "overview",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.lobe.quadrate",
    label: "Quadrate Lobe",
    category: "overview",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.surface.diaphragmatic",
    label: "Diaphragmatic Surface",
    category: "overview",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P1",
    reportTags: [],
    medicalReviewStatus: "draft",
  },
  {
    id: "liver.surface.visceral",
    label: "Visceral Surface",
    category: "overview",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P1",
    reportTags: [],
    medicalReviewStatus: "draft",
  },
  {
    id: "liver.landmark.porta-hepatis",
    label: "Porta Hepatis",
    category: "overview",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: "liver-porta-region",
    priority: "P0",
    reportTags: ["bile-flow"],
    medicalReviewStatus: "draft",
    localeHotspotId: "portal",
  },
  {
    id: "liver.ligament.falciform",
    label: "Falciform Ligament",
    category: "overview",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.organ.gallbladder",
    label: "Gallbladder",
    category: "overview",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: ["bile-flow"],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.parenchyma",
    label: "Hepatic Parenchyma",
    category: "overview",
    availability: "mesh",
    target: { kind: "mesh", meshName: LIVER_MESH_NODE },
    cameraPreset: null,
    priority: "P0",
    reportTags: [],
    medicalReviewStatus: "draft",
  },

  // --- Vascular ---
  {
    id: "liver.vessel.portal.main",
    label: "Main Portal Vein",
    category: "vascular",
    availability: "marker",
    target: markerTarget("portal"),
    cameraPreset: "liver-porta-region",
    priority: "P0",
    reportTags: ["bile-flow"],
    medicalReviewStatus: "draft",
    localeHotspotId: "portal",
  },
  {
    id: "liver.vessel.portal.right",
    label: "Right Portal Vein",
    category: "vascular",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.vessel.portal.left",
    label: "Left Portal Vein",
    category: "vascular",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.vessel.hepatic-artery",
    label: "Hepatic Artery",
    category: "vascular",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.vessel.hepatic.right",
    label: "Right Hepatic Vein",
    category: "vascular",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.vessel.hepatic.middle",
    label: "Middle Hepatic Vein",
    category: "vascular",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.vessel.hepatic.left",
    label: "Left Hepatic Vein",
    category: "vascular",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.vessel.ivc",
    label: "Inferior Vena Cava",
    category: "vascular",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },

  // --- Biliary ---
  {
    id: "liver.biliary.duct.hepatic.right",
    label: "Right Hepatic Duct",
    category: "biliary",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: ["bile-flow"],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.biliary.duct.hepatic.left",
    label: "Left Hepatic Duct",
    category: "biliary",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: ["bile-flow"],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.biliary.duct.common-hepatic",
    label: "Common Hepatic Duct",
    category: "biliary",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P1",
    reportTags: ["bile-flow"],
    medicalReviewStatus: "draft",
  },
  {
    id: "liver.biliary.duct.cystic",
    label: "Cystic Duct",
    category: "biliary",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: ["bile-flow"],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.biliary.duct.common",
    label: "Common Bile Duct",
    category: "biliary",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P1",
    reportTags: ["bile-flow"],
    medicalReviewStatus: "draft",
  },
  {
    id: "liver.biliary.tree.intrahepatic",
    label: "Intrahepatic Biliary Tree",
    category: "biliary",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P3",
    reportTags: ["bile-flow"],
    medicalReviewStatus: "deferred",
  },

  // --- Couinaud segments ---
  {
    id: "liver.segment.1",
    label: "Segment I (Caudate)",
    category: "segment",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: "liver-porta-region",
    priority: "P3",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.segment.2",
    label: "Segment II",
    category: "segment",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: "liver-anterior-left",
    priority: "P3",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.segment.3",
    label: "Segment III",
    category: "segment",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: "liver-anterior-left",
    priority: "P3",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.segment.4a",
    label: "Segment IVa",
    category: "segment",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: "liver-anterior-left",
    priority: "P3",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.segment.4b",
    label: "Segment IVb",
    category: "segment",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: "liver-anterior-left",
    priority: "P3",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.segment.5",
    label: "Segment V",
    category: "segment",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: "liver-anterior-right",
    priority: "P3",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.segment.6",
    label: "Segment VI",
    category: "segment",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: "liver-posterior-right",
    priority: "P3",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.segment.7",
    label: "Segment VII",
    category: "segment",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: "liver-posterior-right",
    priority: "P3",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },
  {
    id: "liver.segment.8",
    label: "Segment VIII",
    category: "segment",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: "liver-anterior-right",
    priority: "P3",
    reportTags: [],
    medicalReviewStatus: "deferred",
  },

  // --- Report-linked (preserved independently of educational layers) ---
  {
    id: "liver.report.tissue",
    label: "Liver-cell related marker",
    category: "report",
    availability: "marker",
    target: {
      kind: "marker",
      hotspotId: "report-tissue",
      position: HOTSPOT_COORDS["right-lobe"].position,
      color: "#d7963a",
      ta: "Liver-cell related marker",
    },
    cameraPreset: "liver-anterior-right",
    priority: "P0",
    reportTags: ["tissue"],
    medicalReviewStatus: "draft",
  },
  {
    id: "liver.report.bile-flow",
    label: "Bile-flow related marker",
    category: "report",
    availability: "marker",
    target: {
      kind: "marker",
      hotspotId: "report-bile-flow",
      position: HOTSPOT_COORDS.portal.position,
      color: "#c97b2b",
      ta: "Bile-flow related marker",
    },
    cameraPreset: "liver-porta-region",
    priority: "P0",
    reportTags: ["bile-flow"],
    medicalReviewStatus: "draft",
  },
  {
    id: "liver.report.function",
    label: "Function alert",
    category: "report",
    availability: "planned",
    target: { kind: "planned" },
    cameraPreset: null,
    priority: "P2",
    reportTags: ["function"],
    medicalReviewStatus: "deferred",
  },
] as const;

const STRUCTURES_BY_ID = Object.fromEntries(
  LIVER_STRUCTURES.map((structure) => [structure.id, structure]),
) as Record<LiverSemanticId, LiverStructure>;

const VALID_CATEGORIES = new Set<LiverStructureCategory>([
  "overview", "vascular", "biliary", "segment", "report",
]);

/** Semantic ids rendered as educational markers in Phase L2A, keyed by layer. */
const LAYER_RENDERABLE_IDS: Record<LiverEducationalLayer, readonly LiverSemanticId[]> = {
  overview: ["liver.lobe.right", "liver.lobe.left"],
  vascular: ["liver.vessel.portal.main"],
  biliary: [],
};

const REPORT_SEMANTIC_IDS = new Set([
  "liver.report.tissue",
  "liver.report.bile-flow",
  "liver.report.function",
]);

export const LIVER_LAYER_LABELS: Record<LiverEducationalLayer, string> = {
  overview: "Overview",
  vascular: "Vascular",
  biliary: "Biliary",
};

export function getLiverStructure(id: LiverSemanticId): LiverStructure | undefined {
  return STRUCTURES_BY_ID[id];
}

export function getLiverStructuresForLayer(layer: LiverEducationalLayer): LiverStructure[] {
  return LAYER_RENDERABLE_IDS[layer].map((id) => STRUCTURES_BY_ID[id]);
}

export function isReportStructure(structure: LiverStructure): boolean {
  return structure.category === "report" || REPORT_SEMANTIC_IDS.has(structure.id);
}

export function hasRenderableMarkerPosition(structure: LiverStructure): boolean {
  return structure.target.kind === "marker" && structure.availability === "marker";
}

export function isValidMarkerPosition(position: [number, number, number]): boolean {
  return position.every((value) => Number.isFinite(value));
}

export function structureToHotspotStructure(structure: LiverStructure): HotspotStructure | null {
  if (structure.target.kind !== "marker" || structure.availability !== "marker") return null;
  return {
    id: structure.target.hotspotId,
    ta: structure.target.ta,
    position: structure.target.position,
    color: structure.target.color,
  };
}

/**
 * Builds localized educational hotspots for a liver layer from the registry.
 * Report markers are excluded — they remain on the separate report layer.
 */
export function buildLayerEducationalHotspots(
  layer: LiverEducationalLayer,
  localizedHotspots: Hotspot[],
): Hotspot[] {
  const localeById = Object.fromEntries(localizedHotspots.map((hotspot) => [hotspot.id, hotspot]));

  return getLiverStructuresForLayer(layer).flatMap((structure) => {
    const base = structureToHotspotStructure(structure);
    if (!base) return [];
    const locale = structure.localeHotspotId ? localeById[structure.localeHotspotId] : localeById[base.id];
    return [{
      ...base,
      label: locale?.label ?? structure.label,
      detail: locale?.detail ?? "",
    }];
  });
}

export function getLayerStatusSummary(layer: LiverEducationalLayer): {
  availableCount: number;
  plannedNote: string;
} {
  if (layer === "biliary") {
    return { availableCount: 0, plannedNote: "Semantic model required" };
  }

  const availableCount = LAYER_RENDERABLE_IDS[layer].length;
  const category = layer === "overview" ? "overview" : "vascular";
  const plannedInCategory = LIVER_STRUCTURES.filter(
    (structure) =>
      structure.category === category &&
      !isReportStructure(structure) &&
      structure.availability === "planned",
  ).length;

  return {
    availableCount,
    plannedNote: plannedInCategory > 0 ? "Additional structures planned" : "",
  };
}

/** Maps a learn-mode hotspot id to its semantic id for camera focus. */
export function semanticIdForHotspot(hotspotId: string): LiverSemanticId | null {
  const match = LIVER_STRUCTURES.find(
    (structure) =>
      structure.target.kind === "marker" &&
      structure.target.hotspotId === hotspotId &&
      structure.category !== "report",
  );
  return match?.id ?? null;
}

export function getCameraPresetForSemanticId(id: LiverSemanticId): LiverCameraPreset | null {
  const structure = STRUCTURES_BY_ID[id];
  if (!structure?.cameraPreset) return null;
  return LIVER_CAMERA_PRESETS[structure.cameraPreset];
}

/** Required semantic ids for test validation. */
export const REQUIRED_VASCULAR_IDS = [
  "liver.vessel.portal.main",
  "liver.vessel.portal.right",
  "liver.vessel.portal.left",
  "liver.vessel.hepatic-artery",
  "liver.vessel.hepatic.right",
  "liver.vessel.hepatic.middle",
  "liver.vessel.hepatic.left",
  "liver.vessel.ivc",
] as const;

export const REQUIRED_BILIARY_IDS = [
  "liver.biliary.duct.hepatic.right",
  "liver.biliary.duct.hepatic.left",
  "liver.biliary.duct.common-hepatic",
  "liver.biliary.duct.cystic",
  "liver.biliary.duct.common",
  "liver.biliary.tree.intrahepatic",
] as const;

export const REQUIRED_SEGMENT_IDS = [
  "liver.segment.1",
  "liver.segment.2",
  "liver.segment.3",
  "liver.segment.4a",
  "liver.segment.4b",
  "liver.segment.5",
  "liver.segment.6",
  "liver.segment.7",
  "liver.segment.8",
] as const;

export { VALID_CATEGORIES };
