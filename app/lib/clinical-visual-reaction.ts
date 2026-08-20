import type { Hotspot } from "../i18n/merge";
import type {
  AuditedClinicalReport,
  ClinicalVisualEffect,
  LabFindingStatus,
} from "./types/clinical-report";

export const CLINICAL_TINT_STEATOSIS = "#F59E0B";
export const CLINICAL_TINT_STRESS = "#EF4444";
export const CLINICAL_ANNOTATION_ID = "clinical-focus";

type Vec3 = { x: number; y: number; z: number };

export type ClinicalFocusTarget = {
  semanticId: string;
  pin: [number, number, number];
  camera: { position: Vec3; target: Vec3 };
  color: string;
  label: string;
};

const SEGMENT_LABELS: Record<string, string> = {
  "liver.segment.1": "Segment I",
  "liver.segment.2": "Segment II",
  "liver.segment.3": "Segment III",
  "liver.segment.4a": "Segment IVa",
  "liver.segment.4b": "Segment IVb",
  "liver.segment.5": "Segment V",
  "liver.segment.6": "Segment VI",
  "liver.segment.7": "Segment VII",
  "liver.segment.8": "Segment VIII",
  "liver.parenchyma": "Diffuse parenchyma",
  "liver.biliary-tree": "Biliary tree",
  "liver.landmark.porta-hepatis": "Porta hepatis",
  "liver.function.synthetic": "Synthetic function",
};

/** Approximate Couinaud centroids in liver pivot space for camera + HUD pins. */
const FOCUS_PINS: Record<string, [number, number, number]> = {
  "liver.segment.1": [0.05, 0.18, -0.32],
  "liver.segment.2": [0.95, 0.55, 0.42],
  "liver.segment.3": [0.95, -0.12, 0.55],
  "liver.segment.4a": [0.38, 0.52, 0.52],
  "liver.segment.4b": [0.35, -0.18, 0.62],
  "liver.segment.5": [-0.52, -0.12, 0.82],
  "liver.segment.6": [-0.95, 0.08, -0.12],
  "liver.segment.7": [-0.95, 0.55, -0.22],
  "liver.segment.8": [-0.52, 0.62, 0.72],
  "liver.parenchyma": [0, 0.28, 0.52],
  "liver.biliary-tree": [0.1, -0.3, 0.82],
  "liver.landmark.porta-hepatis": [0.1, -0.3, 0.82],
  "liver.function.synthetic": [0, 0.28, 0.52],
};

const CAMERA_PRESETS = {
  "liver-anterior-right": {
    position: { x: -1.8, y: 0.55, z: 7.2 },
    target: { x: -0.75, y: 0.35, z: 0 },
  },
  "liver-anterior-left": {
    position: { x: 1.8, y: 0.45, z: 7.2 },
    target: { x: 0.85, y: 0.25, z: 0 },
  },
  "liver-porta-region": {
    position: { x: 0.45, y: -0.55, z: 7.0 },
    target: { x: 0.1, y: -0.3, z: 0 },
  },
  "liver-posterior-right": {
    position: { x: -3.1, y: 1.35, z: -5.6 },
    target: { x: -0.95, y: 0.08, z: -0.12 },
  },
} as const;

const PRESET_BY_TARGET: Record<string, keyof typeof CAMERA_PRESETS> = {
  "liver.segment.1": "liver-porta-region",
  "liver.segment.2": "liver-anterior-left",
  "liver.segment.3": "liver-anterior-left",
  "liver.segment.4a": "liver-anterior-left",
  "liver.segment.4b": "liver-anterior-left",
  "liver.segment.5": "liver-anterior-right",
  "liver.segment.6": "liver-posterior-right",
  "liver.segment.7": "liver-posterior-right",
  "liver.segment.8": "liver-anterior-right",
  "liver.biliary-tree": "liver-porta-region",
  "liver.landmark.porta-hepatis": "liver-porta-region",
};

const FALLBACK_CAMERA = {
  position: { x: 0, y: 1.05, z: 6.55 },
  target: { x: 0, y: 0.12, z: 0 },
};

function cameraForPin(pin: [number, number, number], semanticId: string) {
  const presetId = PRESET_BY_TARGET[semanticId];
  if (presetId) return CAMERA_PRESETS[presetId];

  if (semanticId.startsWith("liver.segment.2") || semanticId.startsWith("liver.segment.3") || semanticId.startsWith("liver.segment.4")) {
    return {
      position: { x: 2.15, y: pin[1] + 0.45, z: 6.85 },
      target: { x: pin[0] * 0.55, y: pin[1], z: 0 },
    };
  }
  if (semanticId.startsWith("liver.segment.")) {
    return {
      position: { x: -2.35, y: pin[1] + 0.5, z: semanticId === "liver.segment.6" || semanticId === "liver.segment.7" ? -5.4 : 6.7 },
      target: { x: pin[0] * 0.55, y: pin[1], z: pin[2] * 0.2 },
    };
  }
  if (semanticId.includes("biliary") || semanticId.includes("porta")) {
    return CAMERA_PRESETS["liver-porta-region"];
  }
  return FALLBACK_CAMERA;
}

export function segmentLabelForTargetId(targetId: string): string | null {
  return SEGMENT_LABELS[targetId] ?? null;
}

export function pickClinicalTintHex(effects: ClinicalVisualEffect[]): string {
  const hasFocal = effects.some((effect) => effect.effect === "focal-marker");
  const hasStress = effects.some((effect) => effect.effect === "diffuse-tint" || effect.effect === "function-badge");
  const hasSteatosis = effects.some(
    (effect) => effect.effect === "segment-overlay" && effect.localization === "diffuse",
  );
  if (hasFocal || hasStress) return CLINICAL_TINT_STRESS;
  if (hasSteatosis) return CLINICAL_TINT_STEATOSIS;
  return CLINICAL_TINT_STRESS;
}

export function resolveClinicalFocus(effects: ClinicalVisualEffect[]): ClinicalFocusTarget | null {
  if (!effects.length) return null;

  const rankedIds = effects
    .flatMap((effect) => effect.targetIds.map((targetId) => ({ targetId, effect })))
    .sort((left, right) => {
      const score = (value: typeof left) => {
        if (value.targetId.startsWith("liver.segment.")) return 4;
        if (value.effect.effect === "focal-marker") return 3;
        if (value.targetId.includes("biliary") || value.targetId.includes("porta")) return 2;
        return 1;
      };
      return score(right) - score(left);
    });

  const chosen = rankedIds[0];
  if (!chosen) return null;

  const semanticId = chosen.targetId;
  const pin = FOCUS_PINS[semanticId] ?? FOCUS_PINS["liver.parenchyma"];
  const color = pickClinicalTintHex(effects);
  return {
    semanticId,
    pin,
    camera: cameraForPin(pin, semanticId),
    color,
    label: anatomyPinLabel(effects),
  };
}

export function anatomyPinLabel(effects: ClinicalVisualEffect[]): string {
  const segmentId = effects
    .flatMap((effect) => effect.targetIds)
    .find((targetId) => targetId.startsWith("liver.segment."));
  const segment = segmentId ? SEGMENT_LABELS[segmentId] : null;
  const focal = effects.some((effect) => effect.effect === "focal-marker");
  const steatosis = effects.some(
    (effect) => effect.effect === "segment-overlay" && effect.localization === "diffuse",
  );

  if (segment && focal) return `${segment}: Focal Finding`;
  if (steatosis) return "Diffuse Steatosis Pattern";
  if (segment) return `${segment}: Clinical Target`;
  if (effects.some((effect) => effect.effect === "diffuse-tint")) return "Diffuse Parenchymal Stress";
  if (effects.some((effect) => effect.targetIds.some((targetId) => targetId.includes("biliary")))) {
    return "Biliary Flow Pattern";
  }
  if (effects.some((effect) => effect.effect === "function-badge")) return "Synthetic Function Alert";
  return "Clinical Visual Layer";
}

export function visualLayerBanner(effects: ClinicalVisualEffect[]): string {
  const parts: string[] = [];
  if (effects.some((effect) => effect.effect === "diffuse-tint")) parts.push("Diffuse Parenchymal Stress");
  if (effects.some((effect) => effect.effect === "segment-overlay" && effect.localization === "diffuse")) {
    parts.push("Diffuse Steatosis Pattern");
  }
  const segmentId = effects
    .flatMap((effect) => effect.targetIds)
    .find((targetId) => targetId.startsWith("liver.segment."));
  if (segmentId) parts.push(`${SEGMENT_LABELS[segmentId] ?? "Segment"} Target`);
  if (effects.some((effect) => effect.effect === "focal-marker") && !segmentId) parts.push("Focal Finding");
  if (effects.some((effect) => effect.targetIds.some((targetId) => targetId.includes("biliary")))) {
    parts.push("Biliary System Highlight");
  }
  if (effects.some((effect) => effect.effect === "function-badge")) parts.push("Synthetic Function");
  const unique = [...new Set(parts)];
  return `[ Active Visual Layer: ${unique.join(" / ") || "Baseline"} ]`;
}

export function labStatusLabel(status: LabFindingStatus): string {
  if (status === "elevated") return "Elevated";
  if (status === "low") return "Low";
  if (status === "critical") return "Critical";
  return "Normal";
}

export function formatLabPill(parameter: string, value: number, unit: string, status: LabFindingStatus): string {
  const shown = Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
  const statusText = status === "normal" ? "" : ` (${labStatusLabel(status)})`;
  return `${parameter}: ${shown} ${unit}${statusText}`;
}

export function buildClinicalAnnotationHotspot(effects: ClinicalVisualEffect[]): Hotspot | null {
  const focus = resolveClinicalFocus(effects);
  if (!focus) return null;
  return {
    id: CLINICAL_ANNOTATION_ID,
    ta: focus.label,
    position: focus.pin,
    color: focus.color,
    label: focus.label,
    detail: effects[0]?.explanation ?? "Applied clinical visual layer.",
  };
}

export function clinicalBannerFromReport(report: AuditedClinicalReport, effects: ClinicalVisualEffect[]): string {
  if (effects.length > 0) return visualLayerBanner(effects);
  if (report.recommendedSegment && report.recommendedSegment !== "Diffuse") {
    return `[ Active Visual Layer: ${report.recommendedSegment} Target ]`;
  }
  return "[ Active Visual Layer: Diffuse Parenchymal Stress ]";
}
