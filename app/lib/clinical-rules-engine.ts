import type {
  AuditedClinicalReport,
  ClinicalVisualEffect,
  ImagingFinding,
  LabFinding,
} from "./types/clinical-report";

function intensityFromMultiplier(multiplier: number): 0 | 1 | 2 | 3 {
  if (multiplier >= 3) return 3;
  if (multiplier >= 2) return 2;
  if (multiplier > 1) return 1;
  return 0;
}

function makeEffect(partial: Omit<ClinicalVisualEffect, "id" | "organId">, idSuffix: string): ClinicalVisualEffect {
  return {
    id: `clinical-effect-${idSuffix}`,
    organId: "liver",
    ...partial,
  };
}

function mapLabFindings(labs: LabFinding[], confidence: number): ClinicalVisualEffect[] {
  const effects: ClinicalVisualEffect[] = [];
  const altAst = labs.filter((finding) => (finding.parameter === "ALT" || finding.parameter === "AST") && finding.value > finding.referenceRange.max);
  if (altAst.length > 0) {
    const multiplier = Math.max(...altAst.map((finding) => finding.value / finding.referenceRange.max));
    effects.push(
      makeEffect(
        {
          targetIds: ["liver.parenchyma"],
          effect: "diffuse-tint",
          intensity: intensityFromMultiplier(multiplier),
          source: "laboratory",
          localization: "diffuse",
          confidence,
          explanation: "ALT/AST elevation suggests diffuse parenchymal stress pattern.",
        },
        "alt-ast-diffuse-tint",
      ),
    );
  }

  const cholestatic = labs.filter((finding) =>
    ["ALP", "GGT", "Bilirubin"].includes(finding.parameter) && finding.value > finding.referenceRange.max);
  if (cholestatic.length > 0) {
    effects.push(
      makeEffect(
        {
          targetIds: ["liver.biliary-tree", "liver.landmark.porta-hepatis"],
          effect: "flow-animation",
          intensity: 2,
          source: "laboratory",
          localization: "system",
          confidence,
          explanation: "Cholestatic pattern visualized as biliary flow disturbance.",
        },
        "cholestatic-flow",
      ),
    );
    effects.push(
      makeEffect(
        {
          targetIds: ["liver.biliary-tree", "liver.landmark.porta-hepatis"],
          effect: "structure-highlight",
          intensity: 2,
          source: "laboratory",
          localization: "system",
          confidence,
          explanation: "Biliary system highlighted due to elevated ALP/GGT/Bilirubin.",
        },
        "cholestatic-highlight",
      ),
    );
  }

  const lowAlbumin = labs.some((finding) => finding.parameter === "Albumin" && finding.value < finding.referenceRange.min);
  const highInr = labs.some((finding) => finding.parameter === "PT_INR" && finding.value > finding.referenceRange.max);
  if (lowAlbumin || highInr) {
    effects.push(
      makeEffect(
        {
          targetIds: ["liver.function.synthetic", "liver.parenchyma"],
          effect: "function-badge",
          intensity: lowAlbumin && highInr ? 3 : 2,
          source: "laboratory",
          localization: "diffuse",
          confidence,
          explanation: "Synthetic function concern from low Albumin and/or elevated PT-INR.",
        },
        "synthetic-function",
      ),
    );
    effects.push(
      makeEffect(
        {
          targetIds: ["liver.parenchyma"],
          effect: "diffuse-tint",
          intensity: 1,
          source: "laboratory",
          localization: "diffuse",
          confidence,
          explanation: "Whole-organ pulse analog for synthetic dysfunction emphasis.",
        },
        "synthetic-pulse",
      ),
    );
  }
  return effects;
}

function mapImagingFinding(finding: ImagingFinding, confidence: number): ClinicalVisualEffect[] {
  if (finding.findingType === "fatty_liver") {
    return [
      makeEffect(
        {
          targetIds: ["liver.parenchyma"],
          effect: "segment-overlay",
          intensity: finding.severity === "severe" ? 3 : finding.severity === "moderate" ? 2 : 1,
          source: "ultrasound",
          localization: "diffuse",
          confidence,
          explanation: "Diffuse steatosis mapped with granular texture overlay.",
        },
        "fatty-liver-overlay",
      ),
    ];
  }

  if (finding.findingType === "focal_lesion") {
    const targetSegment = finding.localizedSegment ?? "liver.parenchyma";
    return [
      makeEffect(
        {
          targetIds: [targetSegment],
          effect: "focal-marker",
          intensity: 2,
          source: "ultrasound",
          localization: "focal",
          confidence,
          explanation: "Focal lesion marker with camera preset posterior-right.",
        },
        "focal-lesion-marker",
      ),
      makeEffect(
        {
          targetIds: [targetSegment],
          effect: "segment-overlay",
          intensity: 2,
          source: "ultrasound",
          localization: "segment",
          confidence,
          explanation: "Segment overlay accompanying focal lesion indication.",
        },
        "focal-lesion-overlay",
      ),
    ];
  }

  if (finding.findingType === "biliary_dilation") {
    return [
      makeEffect(
        {
          targetIds: ["liver.biliary-tree"],
          effect: "structure-highlight",
          intensity: 2,
          source: "ultrasound",
          localization: "system",
          confidence,
          explanation: "Biliary dilation highlighted at system level.",
        },
        "biliary-dilation-highlight",
      ),
    ];
  }

  if (finding.findingType === "hepatomegaly") {
    return [
      makeEffect(
        {
          targetIds: ["liver.parenchyma"],
          effect: "structure-highlight",
          intensity: 2,
          source: "ultrasound",
          localization: "diffuse",
          confidence,
          explanation: "Hepatomegaly mapped as whole-organ structural emphasis.",
        },
        "hepatomegaly-highlight",
      ),
    ];
  }

  return [];
}

export function mapFindingsToVisualEffects(findings: AuditedClinicalReport): ClinicalVisualEffect[] {
  const confidence = findings.confidenceScore;
  const effects = [
    ...mapLabFindings(findings.labs, confidence),
    ...findings.imagingFindings.flatMap((finding) => mapImagingFinding(finding, confidence)),
  ];

  if (effects.length > 0) return effects;

  if (findings.requiresUserReview || confidence < 0.65) {
    return [
      makeEffect(
        {
          targetIds: ["liver.parenchyma"],
          effect: "function-badge",
          intensity: 1,
          source: "manual",
          localization: "diffuse",
          confidence,
          explanation: "Ambiguous/low-confidence findings: fallback review state shown.",
        },
        "fallback-review",
      ),
    ];
  }

  return [
    makeEffect(
      {
        targetIds: ["liver.parenchyma"],
        effect: "structure-highlight",
        intensity: 0,
        source: "manual",
        localization: "diffuse",
        confidence: 1,
        explanation: "No abnormal findings mapped. Baseline educational state maintained.",
      },
      "fallback-normal",
    ),
  ];
}
