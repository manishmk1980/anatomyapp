export const INGESTION_SOURCES = ["manual", "text_pdf", "image_ocr"] as const;
export type IngestionSource = (typeof INGESTION_SOURCES)[number];

export const UPLOAD_STATUSES = ["idle", "processing", "auditing", "verified", "error"] as const;
export type UploadStatus = (typeof UPLOAD_STATUSES)[number];

export type RawRecord = {
  id: string;
  fileName: string;
  fileType: string;
  uploadTimestamp: string;
  rawText: string;
  confidenceScore: number;
};

export type RawIngestionInput = {
  source: IngestionSource;
  uploadStatus: UploadStatus;
  records: RawRecord[];
};

export const LAB_PARAMETERS = ["ALT", "AST", "ALP", "GGT", "Bilirubin", "Albumin", "PT_INR"] as const;
export type LabParameter = (typeof LAB_PARAMETERS)[number];

export const LAB_STATUSES = ["normal", "elevated", "low", "critical"] as const;
export type LabFindingStatus = (typeof LAB_STATUSES)[number];

export type LabFinding = {
  parameter: LabParameter;
  value: number;
  unit: string;
  referenceRange: { min: number; max: number };
  status: LabFindingStatus;
};

export const IMAGING_FINDING_TYPES = [
  "fatty_liver",
  "focal_lesion",
  "biliary_dilation",
  "hepatomegaly",
  "fibrosis_cirrhosis",
] as const;
export type ImagingFindingType = (typeof IMAGING_FINDING_TYPES)[number];

export const IMAGING_SEVERITIES = ["mild", "moderate", "severe"] as const;
export type ImagingSeverity = (typeof IMAGING_SEVERITIES)[number];

export type ImagingFinding = {
  findingType: ImagingFindingType;
  localizedSegment?: string;
  severity?: ImagingSeverity;
  description: string;
};

export const VISUAL_EFFECT_TYPES = [
  "diffuse-tint",
  "structure-highlight",
  "flow-animation",
  "segment-overlay",
  "function-badge",
  "focal-marker",
] as const;
export type ClinicalVisualEffectType = (typeof VISUAL_EFFECT_TYPES)[number];

export const VISUAL_EFFECT_SOURCES = ["laboratory", "ultrasound", "ct", "mri", "manual"] as const;
export type ClinicalVisualEffectSource = (typeof VISUAL_EFFECT_SOURCES)[number];

export const VISUAL_LOCALIZATION_TYPES = ["diffuse", "system", "segment", "focal"] as const;
export type ClinicalLocalization = (typeof VISUAL_LOCALIZATION_TYPES)[number];

export type ClinicalVisualEffect = {
  id: string;
  organId: "liver";
  targetIds: string[];
  effect: ClinicalVisualEffectType;
  intensity: 0 | 1 | 2 | 3;
  source: ClinicalVisualEffectSource;
  localization: ClinicalLocalization;
  confidence: number;
  explanation: string;
};

export type AuditedClinicalWarningCode =
  | "requires_user_review"
  | "out_of_physiological_range"
  | "low_confidence_extraction"
  | "ambiguous_finding";

export type AuditedClinicalWarning = {
  code: AuditedClinicalWarningCode;
  message: string;
  relatedParameter?: LabParameter;
  relatedTargetIds?: string[];
};

export const INFERENCE_CONFIDENCE_LEVELS = ["high", "medium", "low"] as const;
export type InferenceConfidence = (typeof INFERENCE_CONFIDENCE_LEVELS)[number];

export type AuditedClinicalReport = {
  source: IngestionSource;
  uploadStatus: UploadStatus;
  labs: LabFinding[];
  imagingFindings: ImagingFinding[];
  warnings: AuditedClinicalWarning[];
  confidenceScore: number;
  requiresUserReview: boolean;
  rawRecords: RawRecord[];
  recommendedSegment: string;
  recommendedImagingNote: string;
  inferenceConfidence: InferenceConfidence;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isIngestionSource(value: unknown): value is IngestionSource {
  return typeof value === "string" && INGESTION_SOURCES.includes(value as IngestionSource);
}

export function isUploadStatus(value: unknown): value is UploadStatus {
  return typeof value === "string" && UPLOAD_STATUSES.includes(value as UploadStatus);
}

export function isRawRecord(value: unknown): value is RawRecord {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.fileName === "string" &&
    typeof value.fileType === "string" &&
    typeof value.uploadTimestamp === "string" &&
    typeof value.rawText === "string" &&
    typeof value.confidenceScore === "number"
  );
}

export function isRawIngestionInput(value: unknown): value is RawIngestionInput {
  if (!isObject(value)) return false;
  return (
    isIngestionSource(value.source) &&
    isUploadStatus(value.uploadStatus) &&
    Array.isArray(value.records) &&
    value.records.every(isRawRecord)
  );
}

export function isLabFinding(value: unknown): value is LabFinding {
  if (!isObject(value) || !isObject(value.referenceRange)) return false;
  return (
    typeof value.parameter === "string" &&
    LAB_PARAMETERS.includes(value.parameter as LabParameter) &&
    typeof value.value === "number" &&
    typeof value.unit === "string" &&
    typeof value.referenceRange.min === "number" &&
    typeof value.referenceRange.max === "number" &&
    typeof value.status === "string" &&
    LAB_STATUSES.includes(value.status as LabFindingStatus)
  );
}

export function isImagingFinding(value: unknown): value is ImagingFinding {
  if (!isObject(value)) return false;
  const localizedSegmentOk = value.localizedSegment === undefined || typeof value.localizedSegment === "string";
  const severityOk = value.severity === undefined || IMAGING_SEVERITIES.includes(value.severity as ImagingSeverity);
  return (
    typeof value.findingType === "string" &&
    IMAGING_FINDING_TYPES.includes(value.findingType as ImagingFindingType) &&
    localizedSegmentOk &&
    severityOk &&
    typeof value.description === "string"
  );
}

export function isClinicalVisualEffect(value: unknown): value is ClinicalVisualEffect {
  if (!isObject(value)) return false;
  return (
    typeof value.id === "string" &&
    value.organId === "liver" &&
    Array.isArray(value.targetIds) &&
    value.targetIds.every((entry) => typeof entry === "string") &&
    typeof value.effect === "string" &&
    VISUAL_EFFECT_TYPES.includes(value.effect as ClinicalVisualEffectType) &&
    (value.intensity === 0 || value.intensity === 1 || value.intensity === 2 || value.intensity === 3) &&
    typeof value.source === "string" &&
    VISUAL_EFFECT_SOURCES.includes(value.source as ClinicalVisualEffectSource) &&
    typeof value.localization === "string" &&
    VISUAL_LOCALIZATION_TYPES.includes(value.localization as ClinicalLocalization) &&
    typeof value.confidence === "number" &&
    typeof value.explanation === "string"
  );
}

export function isInferenceConfidence(value: unknown): value is InferenceConfidence {
  return typeof value === "string" && INFERENCE_CONFIDENCE_LEVELS.includes(value as InferenceConfidence);
}

export function isAuditedClinicalReport(value: unknown): value is AuditedClinicalReport {
  if (!isObject(value)) return false;
  return (
    isIngestionSource(value.source) &&
    isUploadStatus(value.uploadStatus) &&
    Array.isArray(value.labs) &&
    value.labs.every(isLabFinding) &&
    Array.isArray(value.imagingFindings) &&
    value.imagingFindings.every(isImagingFinding) &&
    Array.isArray(value.warnings) &&
    typeof value.confidenceScore === "number" &&
    typeof value.requiresUserReview === "boolean" &&
    Array.isArray(value.rawRecords) &&
    value.rawRecords.every(isRawRecord) &&
    typeof value.recommendedSegment === "string" &&
    typeof value.recommendedImagingNote === "string" &&
    isInferenceConfidence(value.inferenceConfidence)
  );
}
