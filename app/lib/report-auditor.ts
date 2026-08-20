import type {
  AuditedClinicalReport,
  AuditedClinicalWarning,
  ImagingFinding,
  InferenceConfidence,
  IngestionSource,
  LabFinding,
  LabFindingStatus,
  LabParameter,
  RawIngestionInput,
} from "./types/clinical-report";

const LAB_BOUNDS: Record<LabParameter, { min: number; max: number }> = {
  ALT: { min: 0, max: 5000 },
  AST: { min: 0, max: 5000 },
  ALP: { min: 0, max: 3000 },
  GGT: { min: 0, max: 3000 },
  Bilirubin: { min: 0, max: 80 },
  Albumin: { min: 0, max: 10 },
  PT_INR: { min: 0.5, max: 15 },
};

const DEFAULT_RANGES: Record<LabParameter, { min: number; max: number; unit: string }> = {
  ALT: { min: 7, max: 55, unit: "U/L" },
  AST: { min: 8, max: 48, unit: "U/L" },
  ALP: { min: 44, max: 147, unit: "U/L" },
  GGT: { min: 9, max: 48, unit: "U/L" },
  Bilirubin: { min: 0.1, max: 1.2, unit: "mg/dL" },
  Albumin: { min: 3.5, max: 5.2, unit: "g/dL" },
  PT_INR: { min: 0.8, max: 1.2, unit: "INR" },
};

const BILLIRUBIN_UMOL_TO_MGDL = 0.0585;

export function convertBilirubinToMgDl(value: number, unit: string): number {
  const normalized = unit.trim().toLowerCase();
  if (normalized === "μmol/l" || normalized === "umol/l" || normalized === "µmol/l") {
    return round(value * BILLIRUBIN_UMOL_TO_MGDL, 3);
  }
  return value;
}

export function convertEnzymeToUL(value: number, unit: string): number {
  const normalized = unit.trim().toLowerCase();
  if (normalized === "u/l") return value;
  if (normalized === "iu/l") return value;
  return value;
}

function round(value: number, decimals: number): number {
  const multiplier = 10 ** decimals;
  return Math.round(value * multiplier) / multiplier;
}

function inferStatus(value: number, min: number, max: number): LabFindingStatus {
  if (value < min) return "low";
  if (value > max * 3 || value < min * 0.25) return "critical";
  if (value > max) return "elevated";
  return "normal";
}

export const CANONICAL_SEGMENTS = [
  "Segment I",
  "Segment II",
  "Segment III",
  "Segment IVa",
  "Segment IVb",
  "Segment V",
  "Segment VI",
  "Segment VII",
  "Segment VIII",
  "Diffuse",
] as const;

export type CanonicalSegment = (typeof CANONICAL_SEGMENTS)[number];

export type ClinicalInference = {
  recommendedSegment: string;
  recommendedImagingNote: string;
  inferenceConfidence: InferenceConfidence;
};

const TOKEN_TO_CANONICAL: Record<string, CanonicalSegment> = {
  i: "Segment I",
  "1": "Segment I",
  ii: "Segment II",
  "2": "Segment II",
  iii: "Segment III",
  "3": "Segment III",
  iv: "Segment IVa",
  iva: "Segment IVa",
  "4": "Segment IVa",
  "4a": "Segment IVa",
  ivb: "Segment IVb",
  "4b": "Segment IVb",
  v: "Segment V",
  "5": "Segment V",
  vi: "Segment VI",
  "6": "Segment VI",
  vii: "Segment VII",
  "7": "Segment VII",
  viii: "Segment VIII",
  "8": "Segment VIII",
};

const CANONICAL_TO_STRUCTURE_ID: Record<string, string> = {
  "Segment I": "liver.segment.1",
  "Segment II": "liver.segment.2",
  "Segment III": "liver.segment.3",
  "Segment IVa": "liver.segment.4a",
  "Segment IVb": "liver.segment.4b",
  "Segment V": "liver.segment.5",
  "Segment VI": "liver.segment.6",
  "Segment VII": "liver.segment.7",
  "Segment VIII": "liver.segment.8",
};

const SEGMENT_TOKEN = "iva|ivb|viii|vii|vi|iv|iii|ii|v|i|8|7|6|5|4a|4b|4|3|2|1";

type SegmentMention = {
  canonical: CanonicalSegment;
  index: number;
  source: "numeral" | "scode" | "alias";
};

function normalizeSegmentToken(raw: string): CanonicalSegment | undefined {
  const key = raw.replace(/[\s.\-]/g, "").toLowerCase();
  return TOKEN_TO_CANONICAL[key];
}

function collectSegmentMentions(text: string): SegmentMention[] {
  const mentions: SegmentMention[] = [];
  const numbered = new RegExp(
    `\\b(?:(?:right|left)\\s+lobe\\s+)?(?:couinaud\\s+)?(?:segment|seg\\.?)\\s*(${SEGMENT_TOKEN})\\b`,
    "gi",
  );
  const sCode = /\bS\s*[-.]?\s*(8|7|6|5|4a|4b|4|3|2|1)\b/gi;
  const aliases: Array<{ pattern: RegExp; canonical: CanonicalSegment }> = [
    { pattern: /\bcaudate(?:\s+lobe)?\b/gi, canonical: "Segment I" },
    { pattern: /\bleft\s+lateral\s+superior\b/gi, canonical: "Segment II" },
    { pattern: /\bleft\s+lateral\s+inferior\b/gi, canonical: "Segment III" },
    { pattern: /\bleft\s+lateral(?:\s+segment)?\b/gi, canonical: "Segment II" },
    { pattern: /\bleft\s+medial\s+superior\b/gi, canonical: "Segment IVa" },
    { pattern: /\bleft\s+medial\s+inferior\b/gi, canonical: "Segment IVb" },
    { pattern: /\bleft\s+medial(?:\s+segment)?\b/gi, canonical: "Segment IVa" },
    { pattern: /\bright\s+anterior\s+inferior\b/gi, canonical: "Segment V" },
    { pattern: /\bright\s+posterior\s+inferior\b/gi, canonical: "Segment VI" },
    { pattern: /\bright\s+posterior\s+superior\b/gi, canonical: "Segment VII" },
    { pattern: /\bright\s+anterior\s+superior\b/gi, canonical: "Segment VIII" },
  ];

  for (const match of text.matchAll(numbered)) {
    const canonical = normalizeSegmentToken(match[1] ?? "");
    if (canonical) {
      mentions.push({ canonical, index: match.index ?? 0, source: "numeral" });
    }
  }
  for (const match of text.matchAll(sCode)) {
    const canonical = normalizeSegmentToken(match[1] ?? "");
    if (canonical) {
      mentions.push({ canonical, index: match.index ?? 0, source: "scode" });
    }
  }
  for (const alias of aliases) {
    for (const match of text.matchAll(alias.pattern)) {
      mentions.push({ canonical: alias.canonical, index: match.index ?? 0, source: "alias" });
    }
  }

  mentions.sort((a, b) => a.index - b.index);
  return mentions;
}

export function canonicalSegmentToStructureId(canonical: string): string | undefined {
  if (!canonical || canonical === "Diffuse") return undefined;
  return CANONICAL_TO_STRUCTURE_ID[canonical];
}

export function structureIdToCanonicalSegment(structureId: string): CanonicalSegment | "" {
  const entry = Object.entries(CANONICAL_TO_STRUCTURE_ID).find(([, id]) => id === structureId);
  return (entry?.[0] as CanonicalSegment | undefined) ?? "";
}

/** Map free-text Couinaud mentions onto liver.segment.* structure ids. */
export function parseSegmentFromText(text: string): string | undefined {
  const mention = collectSegmentMentions(text)[0];
  if (!mention) return undefined;
  return canonicalSegmentToStructureId(mention.canonical);
}

function detectFattyLiver(text: string): { note: string; gradeFound: boolean } | null {
  const fattyPattern = /\bfatty\s+liver\b|\bhepatic\s+steatosis\b|\bsteatosis\b|\bfatty\s+infiltration\b/i;
  if (!fattyPattern.test(text)) return null;

  const gradeMatch = text.match(/\bgrade\s*(iii|ii|i|3|2|1)\b/i) ?? text.match(/\b(severe|moderate|mild)\b/i);
  const rawGrade = gradeMatch?.[1]?.toLowerCase();
  let roman = "";
  if (rawGrade === "3" || rawGrade === "iii" || rawGrade === "severe") roman = "III";
  else if (rawGrade === "2" || rawGrade === "ii" || rawGrade === "moderate") roman = "II";
  else if (rawGrade === "1" || rawGrade === "i" || rawGrade === "mild") roman = "I";

  if (roman) {
    return { note: `Grade ${roman} Diffuse Fatty Infiltration`, gradeFound: true };
  }
  return { note: "Diffuse Fatty Infiltration", gradeFound: false };
}

function detectFocalLesion(text: string): { kind: "cyst" | "nodule" | "mass" | "hyperechoic" | "lesion" } | null {
  if (/\bcysts?\b/i.test(text)) return { kind: "cyst" };
  if (/\bnodules?\b/i.test(text)) return { kind: "nodule" };
  if (/\bsolitary\s+mass\b|\bmass(?:es)?\b/i.test(text)) return { kind: "mass" };
  if (/\bhyper[\s-]?echoic\b/i.test(text)) return { kind: "hyperechoic" };
  if (/\blesions?\b/i.test(text)) return { kind: "lesion" };
  return null;
}

function focalLesionNote(kind: NonNullable<ReturnType<typeof detectFocalLesion>>["kind"], segment: string): string {
  const location = segment && segment !== "Diffuse" ? ` in ${segment}` : "";
  if (kind === "cyst") return location ? `Cyst in ${segment}` : "Cyst detected";
  if (kind === "nodule") return location ? `Nodule in ${segment}` : "Nodule detected";
  if (kind === "mass") return location ? `Solitary mass in ${segment}` : "Solitary mass detected";
  if (kind === "hyperechoic") return location ? `Hyperechoic lesion in ${segment}` : "Hyperechoic lesion detected";
  return location ? `Focal lesion in ${segment}` : "Focal lesion detected";
}

function detectBiliaryFinding(text: string): boolean {
  return (
    /\bbiliary\s+dilation\b/i.test(text)
    || /\bdilated\s+cbd\b/i.test(text)
    || /\bsludge\b/i.test(text)
    || /\bcholelithiasis\b/i.test(text)
    || /\bcommon\s+bile\s+duct\b/i.test(text)
    || /\bgallbladder\s+(?:sludge|stone|calculus)\b/i.test(text)
  );
}

function pickPrimarySegment(mentions: SegmentMention[]): CanonicalSegment | "Diffuse" | "" {
  if (mentions.length === 0) return "";
  return mentions[0].canonical;
}

/**
 * NLP/regex inference of the primary Couinaud target and imaging pathology note.
 * Defaults to a diffuse normal presentation when no focal or fatty pattern is found.
 */
export function extractClinicalInferences(rawText: string): ClinicalInference {
  const text = rawText || "";
  const mentions = collectSegmentMentions(text);
  const detectedSegment = pickPrimarySegment(mentions);
  const fatty = detectFattyLiver(text);
  const lesion = detectFocalLesion(text);
  const biliary = detectBiliaryFinding(text);
  const hasSpecificSegment = Boolean(detectedSegment && detectedSegment !== "Diffuse");

  if (lesion && hasSpecificSegment) {
    const notes = [focalLesionNote(lesion.kind, detectedSegment)];
    if (fatty) notes.unshift(fatty.note);
    return {
      recommendedSegment: detectedSegment,
      recommendedImagingNote: notes.join("; "),
      inferenceConfidence: fatty?.gradeFound || mentions[0]?.source === "numeral" || mentions[0]?.source === "scode"
        ? "high"
        : "medium",
    };
  }

  if (lesion && !hasSpecificSegment) {
    return {
      recommendedSegment: "Diffuse",
      recommendedImagingNote: focalLesionNote(lesion.kind, "Diffuse"),
      inferenceConfidence: "medium",
    };
  }

  if (fatty) {
    return {
      recommendedSegment: "Diffuse",
      recommendedImagingNote: fatty.note,
      inferenceConfidence: fatty.gradeFound ? "high" : "medium",
    };
  }

  if (hasSpecificSegment) {
    return {
      recommendedSegment: detectedSegment,
      recommendedImagingNote: `Finding localized to ${detectedSegment}`,
      inferenceConfidence: mentions[0]?.source === "alias" ? "medium" : "high",
    };
  }

  if (biliary) {
    return {
      recommendedSegment: "Diffuse",
      recommendedImagingNote: "Biliary dilation / Gallbladder finding",
      inferenceConfidence: "medium",
    };
  }

  return {
    recommendedSegment: "Diffuse",
    recommendedImagingNote: "Normal ultrasound presentation / No focal lesion noted",
    inferenceConfidence: "low",
  };
}

const LAB_ALIASES: Record<LabParameter, string[]> = {
  ALT: ["ALT", "SGPT", "ALANINE TRANSAMINASE", "ALANINE AMINOTRANSFERASE"],
  AST: ["AST", "SGOT", "ASPARTATE TRANSAMINASE", "ASPARTATE AMINOTRANSFERASE"],
  ALP: ["ALP", "ALK PHOS", "ALKALINE PHOSPHATASE"],
  GGT: ["GGT", "GAMMA GT", "GAMMA GLUTAMYL TRANSFERASE", "GAMMA-GLUTAMYL TRANSFERASE"],
  Bilirubin: [
    "BILIRUBIN",
    "TOTAL BILIRUBIN",
    "SERUM BILIRUBIN",
    "TOTAL BILI",
    "BILI (T)",
    "T. BILI",
    "T BILI",
  ],
  Albumin: ["ALBUMIN", "ALB", "SERUM ALBUMIN"],
  PT_INR: ["PT/INR", "INR", "PROTHROMBIN TIME INR"],
};

/** Normalize noisy OCR output before lab-value extraction. */
export function normalizeOcrText(text: string): string {
  return text
    .replace(/\r/g, "\n")
    .replace(/[|¦]/g, "I")
    .replace(/[°`´']/g, "")
    .replace(/\bA1T\b/gi, "ALT")
    .replace(/\bA\.LT\b/gi, "ALT")
    .replace(/\bSGFT\b/gi, "SGPT")
    .replace(/\bSG0T\b/gi, "SGOT")
    .replace(/\bAS1\b/gi, "AST")
    .replace(/\bB1LIRUBIN\b/gi, "BILIRUBIN")
    .replace(/\bT0TAL\s+BILI(RUBIN)?\b/gi, "TOTAL BILIRUBIN")
    .replace(/\bALBUM1N\b/gi, "ALBUMIN")
    .replace(/\bG6T\b/gi, "GGT")
    .replace(/\bAL[Pp]\b/g, "ALP")
    .replace(/(\d)\s+(\d)/g, "$1$2")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Fix common handwritten-OCR character swaps before numeric parsing. */
export function sanitizeNumericValue(rawVal: string): string {
  const cleaned = rawVal
    .trim()
    .replace(/[Oo]/g, "0")
    .replace(/[Il|]/g, "1")
    .replace(/[Ss]/g, "5")
    .replace(/[Bb]/g, "8")
    .replace(/[Zz]/g, "2")
    .replace(/[gG]/g, "9")
  // Keep only digits and a single decimal point.
    .replace(/[^0-9.]/g, "");

  const parts = cleaned.split(".");
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join("")}`;
}

const HANDWRITTEN_VALUE_PATTERN = "[0-9OoIl|SBZgG]+(?:\\.[0-9OoIl|SBZgG]+)?";
const LABEL_VALUE_SEPARATORS = "[\\s:()\\-=]{0,32}";

function aliasBoundary(alias: string): string {
  if (alias.length <= 4) return `(?:^|[^A-Z0-9])${alias}(?=$|[^A-Z0-9])`;
  return `\\b${alias}\\b`;
}

function parseSanitizedLabValue(raw: string): number | null {
  if (/^(is|are|of|to|in|at|or|and)$/i.test(raw.trim())) return null;
  const sanitized = sanitizeNumericValue(raw);
  if (!sanitized || sanitized === ".") return null;
  const value = Number(sanitized);
  return Number.isFinite(value) ? value : null;
}

function extractLab(parameter: LabParameter, text: string): { value: number; unit: string } | null {
  const aliases = LAB_ALIASES[parameter] ?? [parameter.replace("_", "/")];
  for (const alias of aliases) {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const boundary = aliasBoundary(escaped);
    const patterns = [
      new RegExp(
        `${boundary}${LABEL_VALUE_SEPARATORS}(${HANDWRITTEN_VALUE_PATTERN})\\s*([a-zA-Zµμ/%]+)?`,
        "i",
      ),
      new RegExp(
        `${boundary}(?:\\s+(?:is|are))?${LABEL_VALUE_SEPARATORS}(${HANDWRITTEN_VALUE_PATTERN})\\s*([a-zA-Zµμ/%]+)?`,
        "i",
      ),
      new RegExp(
        `${boundary}(?:[\\s\\S]{0,160}?)(${HANDWRITTEN_VALUE_PATTERN})\\s*([a-zA-Zµμ/%]+)?`,
        "i",
      ),
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (!match) continue;
      const value = parseSanitizedLabValue(match[1]);
      if (value !== null) {
        return {
          value,
          unit: match[2] ?? DEFAULT_RANGES[parameter].unit,
        };
      }
    }
  }
  return null;
}

function fattySeverity(text: string): ImagingFinding["severity"] {
  if (/\bgrade\s*(?:3|iii)\b|\bsevere\b/i.test(text)) return "severe";
  if (/\bgrade\s*(?:2|ii)\b|\bmoderate\b/i.test(text)) return "moderate";
  return "mild";
}

function extractImagingFindings(text: string): ImagingFinding[] {
  const findings: ImagingFinding[] = [];
  const inference = extractClinicalInferences(text);
  const localizedSegment = canonicalSegmentToStructureId(inference.recommendedSegment);

  if (/\bfatty\s+liver\b|\bhepatic\s+steatosis\b|\bsteatosis\b|\bfatty\s+infiltration\b/i.test(text)) {
    findings.push({
      findingType: "fatty_liver",
      severity: fattySeverity(text),
      description: inference.recommendedImagingNote.includes("Fatty")
        ? inference.recommendedImagingNote.split("; ")[0]
        : "Diffuse fatty liver pattern in text.",
    });
  }
  if (/\blesions?\b|\bcysts?\b|\bnodules?\b|\bhyper[\s-]?echoic\b|\bsolitary\s+mass\b|\bmass(?:es)?\b/i.test(text)) {
    findings.push({
      findingType: "focal_lesion",
      localizedSegment,
      severity: /\bsevere\b/i.test(text) ? "severe" : "moderate",
      description: inference.recommendedImagingNote || "Focal lesion/cyst mention from report text.",
    });
  }
  if (detectBiliaryFinding(text)) {
    findings.push({
      findingType: "biliary_dilation",
      description: "Biliary dilation / Gallbladder finding",
    });
  }
  return findings;
}

function normalizeLabFinding(parameter: LabParameter, value: number, unit: string): LabFinding {
  const defaults = DEFAULT_RANGES[parameter];
  let normalizedValue = value;
  let normalizedUnit = unit || defaults.unit;

  if (parameter === "Bilirubin") {
    normalizedValue = convertBilirubinToMgDl(normalizedValue, normalizedUnit);
    normalizedUnit = "mg/dL";
  } else if (parameter === "ALT" || parameter === "AST" || parameter === "ALP" || parameter === "GGT") {
    normalizedValue = convertEnzymeToUL(normalizedValue, normalizedUnit);
    normalizedUnit = "U/L";
  }

  return {
    parameter,
    value: normalizedValue,
    unit: normalizedUnit,
    referenceRange: { min: defaults.min, max: defaults.max },
    status: inferStatus(normalizedValue, defaults.min, defaults.max),
  };
}

function warning(code: AuditedClinicalWarning["code"], message: string, relatedParameter?: LabParameter): AuditedClinicalWarning {
  return { code, message, relatedParameter };
}

function baseConfidence(source: IngestionSource): number {
  if (source === "manual") return 0.92;
  if (source === "text_pdf") return 0.82;
  return 0.7;
}

function asIngestionInput(input: RawIngestionInput | string): RawIngestionInput {
  if (typeof input !== "string") return input;
  return {
    source: "text_pdf",
    uploadStatus: "processing",
    records: [{
      id: "raw-text",
      fileName: "raw.txt",
      fileType: "text/plain",
      uploadTimestamp: new Date().toISOString(),
      rawText: input,
      confidenceScore: 0.82,
    }],
  };
}

export function auditRawReport(rawText: string): AuditedClinicalReport;
export function auditRawReport(input: RawIngestionInput): AuditedClinicalReport;
export function auditRawReport(input: RawIngestionInput | string): AuditedClinicalReport {
  const resolved = asIngestionInput(input);
  const labs: LabFinding[] = [];
  const imagingFindings: ImagingFinding[] = [];
  const warnings: AuditedClinicalWarning[] = [];

  const combinedText = normalizeOcrText(resolved.records.map((record) => record.rawText).join(" \n "));
  const inference = extractClinicalInferences(combinedText);
  for (const parameter of ["ALT", "AST", "ALP", "GGT", "Bilirubin", "Albumin", "PT_INR"] as const) {
    const extracted = extractLab(parameter, combinedText);
    if (!extracted) continue;
    const finding = normalizeLabFinding(parameter, extracted.value, extracted.unit);
    const bounds = LAB_BOUNDS[parameter];
    if (finding.value < bounds.min || finding.value > bounds.max) {
      warnings.push(warning("out_of_physiological_range", `${parameter} appears outside physiological plausibility.`, parameter));
    }
    labs.push(finding);
  }

  imagingFindings.push(...extractImagingFindings(combinedText));

  const rawConfidence = resolved.records.length
    ? resolved.records.reduce((sum, record) => sum + record.confidenceScore, 0) / resolved.records.length
    : baseConfidence(resolved.source);
  let confidenceScore = Math.min(1, Math.max(0, round((rawConfidence + baseConfidence(resolved.source)) / 2, 3)));

  if (confidenceScore < 0.65) {
    warnings.push(warning("low_confidence_extraction", "Extraction confidence is low. Please review values manually."));
  }
  if (combinedText.length > 0 && !labs.length) {
    warnings.push(
      warning(
        "ambiguous_finding",
        "Text was read from the upload, but no liver function test values could be matched (ALT, AST, ALP, GGT, Bilirubin, Albumin, PT/INR). Labels may be unclear, handwritten, or formatted differently than expected.",
      ),
    );
    confidenceScore = Math.min(confidenceScore, 0.55);
  } else if (!labs.length && !imagingFindings.length) {
    warnings.push(warning("ambiguous_finding", "No clear clinical findings were extracted from the provided text."));
    confidenceScore = Math.min(confidenceScore, 0.5);
  }

  const requiresUserReview = warnings.length > 0;
  if (requiresUserReview) {
    warnings.push(warning("requires_user_review", "One or more findings require user review before visualization."));
  }

  return {
    source: resolved.source,
    uploadStatus: "auditing",
    labs,
    imagingFindings,
    warnings,
    confidenceScore,
    requiresUserReview,
    rawRecords: resolved.records,
    recommendedSegment: inference.recommendedSegment,
    recommendedImagingNote: inference.recommendedImagingNote,
    inferenceConfidence: inference.inferenceConfidence,
  };
}

export type ExtractionSummaryLevel = "complete" | "partial" | "none";

export type ExtractionSummary = {
  level: ExtractionSummaryLevel;
  headline: string;
  reasons: string[];
};

/** Explains why OCR/audit did or did not populate lab rows — shown in the audit UI. */
export function summarizeExtractionOutcome(report: AuditedClinicalReport): ExtractionSummary {
  const extractedText = report.rawRecords.map((record) => record.rawText.trim()).filter(Boolean).join("\n");
  const hasText = extractedText.length > 0;
  const labCount = report.labs.length;
  const imagingCount = report.imagingFindings.length;
  const avgConfidence = report.rawRecords.length
    ? report.rawRecords.reduce((sum, record) => sum + record.confidenceScore, 0) / report.rawRecords.length
    : report.confidenceScore;

  const reasons: string[] = [];
  const actionableWarnings = report.warnings.filter((entry) => entry.code !== "requires_user_review");

  if (labCount === 0 && hasText) {
    reasons.push(
      "OCR recovered text from the file, but no liver function test labels were paired with readable numeric values.",
    );
    if (avgConfidence < 0.55) {
      reasons.push(
        `OCR confidence is low (${Math.round(avgConfidence * 100)}%) — blur, handwriting, glare, or skew may have garbled labels.`,
      );
    }
    if (extractedText.length < 48) {
      reasons.push("Very little text was recovered; the image may be cropped, faint, or low resolution.");
    }
    reasons.push("Try the Manual Form or Text Paste tab, or upload a clearer photo / searchable PDF.");
  } else if (labCount === 0 && !hasText) {
    reasons.push("No readable text was detected in the uploaded file.");
    reasons.push("Use Manual Form entry, paste report text, or upload a sharper image with visible lab rows.");
  }

  for (const entry of actionableWarnings) {
    if (!reasons.includes(entry.message)) reasons.push(entry.message);
  }

  if (labCount > 0 && imagingCount > 0) {
    return {
      level: "complete",
      headline: `Extracted ${labCount} lab value${labCount === 1 ? "" : "s"} and ${imagingCount} imaging finding${imagingCount === 1 ? "" : "s"}. Review before applying.`,
      reasons: [],
    };
  }
  if (labCount > 0) {
    return {
      level: "partial",
      headline: `Extracted ${labCount} lab value${labCount === 1 ? "" : "s"}. Review imaging notes before applying.`,
      reasons,
    };
  }
  if (imagingCount > 0) {
    return {
      level: "partial",
      headline: "Imaging notes detected, but no lab values were extracted.",
      reasons,
    };
  }
  return {
    level: "none",
    headline: hasText
      ? "Text extracted, but no lab values could be parsed."
      : "No clinical data could be extracted from this upload.",
    reasons,
  };
}

export function formatExtractionStatusMessage(report: AuditedClinicalReport): string {
  const summary = summarizeExtractionOutcome(report);
  if (!summary.reasons.length) return summary.headline;
  return `${summary.headline} ${summary.reasons[0]}`;
}
