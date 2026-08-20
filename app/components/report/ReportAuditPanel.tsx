"use client";

import { useMemo, useState } from "react";
import { Info } from "lucide-react";
import {
  canonicalSegmentToStructureId,
  parseSegmentFromText,
  summarizeExtractionOutcome,
} from "../../lib/report-auditor";
import type {
  AuditedClinicalReport,
  ImagingFinding,
  ImagingFindingType,
  ImagingSeverity,
  LabFinding,
} from "../../lib/types/clinical-report";

type Props = {
  report: AuditedClinicalReport;
  onChange: (next: AuditedClinicalReport) => void;
  onApply: (next: AuditedClinicalReport) => void;
  onRevealReportTab?: () => void;
};

const INPUT_CLASS =
  "w-full bg-white border border-stone-300 rounded-lg px-3 py-2 font-sans text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-700/20 focus:border-amber-700 placeholder:text-stone-400 transition-all";

const PRIMARY_BTN = "clinical-report-primary-btn font-sans text-sm";
const SECONDARY_BTN = "clinical-report-secondary-btn font-sans text-sm";

const PRESET_CHIP_CLASS =
  "bg-stone-100 hover:bg-amber-50 text-stone-700 hover:text-amber-900 border border-stone-200 hover:border-amber-300 font-sans text-xs px-2.5 py-1 rounded-md transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-700/20";

const AUTO_BADGE_CLASS =
  "bg-amber-100 text-amber-900 border border-amber-300/80 font-sans text-[11px] font-semibold px-2.5 py-0.5 rounded-full shadow-sm";

const OVERRIDE_BADGE_CLASS =
  "bg-stone-100 text-stone-700 border border-stone-300 font-sans text-[11px] font-medium px-2.5 py-0.5 rounded-full";

const IMAGING_HINT =
  "Auto-populated based on report NLP analysis. Adjust parameters below if needed before applying to the 3D model.";

const SEGMENT_OPTIONS = [
  { value: "", label: "Select Segment (1-8) / Diffuse" },
  { value: "Diffuse", label: "Diffuse" },
  { value: "Segment I", label: "Segment I" },
  { value: "Segment II", label: "Segment II" },
  { value: "Segment III", label: "Segment III" },
  { value: "Segment IVa", label: "Segment IVa" },
  { value: "Segment IVb", label: "Segment IVb" },
  { value: "Segment V", label: "Segment V" },
  { value: "Segment VI", label: "Segment VI" },
  { value: "Segment VII", label: "Segment VII" },
  { value: "Segment VIII", label: "Segment VIII" },
] as const;

const FINDING_PRESETS = [
  { label: "Fatty Liver Grade 1", text: "Fatty Liver Grade 1", segment: "Diffuse" },
  { label: "Fatty Liver Grade 2", text: "Fatty Liver Grade 2", segment: "Diffuse" },
  { label: "Segment VI Lesion", text: "Segment VI Lesion", segment: "Segment VI" },
  { label: "Hepatomegaly", text: "Hepatomegaly", segment: "Diffuse" },
] as const;

function nextLabStatus(value: number, min: number, max: number): LabFinding["status"] {
  if (value < min) return "low";
  if (value > max * 3 || value < min * 0.25) return "critical";
  if (value > max) return "elevated";
  return "normal";
}

function statusTone(status: LabFinding["status"]): string {
  if (status === "normal") return "text-emerald-700";
  if (status === "elevated" || status === "low") return "text-amber-800";
  return "text-red-700";
}

function inferFindingType(text: string): ImagingFindingType {
  if (/\bfatty\s+(?:liver|infiltration)\b|\bsteatosis\b/i.test(text)) return "fatty_liver";
  if (/\bhepatomegaly\b/i.test(text)) return "hepatomegaly";
  if (/\bbiliary\s+dilation\b|\bdilated\s+cbd\b|\bcholelithiasis\b|\bsludge\b|\bcommon\s+bile\s+duct\b/i.test(text)) {
    return "biliary_dilation";
  }
  if (/\bfibrosis\b|\bcirrhosis\b/i.test(text)) return "fibrosis_cirrhosis";
  return "focal_lesion";
}

function inferSeverity(text: string): ImagingSeverity | undefined {
  if (/\bgrade\s*(?:3|iii)\b|\bsevere\b/i.test(text)) return "severe";
  if (/\bgrade\s*(?:2|ii)\b|\bmoderate\b/i.test(text)) return "moderate";
  if (/\bgrade\s*(?:1|i)\b|\bmild\b/i.test(text)) return "mild";
  return undefined;
}

function resolveLocalizedSegment(text: string, selectedSegment: string): string | undefined {
  if (selectedSegment && selectedSegment !== "Diffuse") {
    return canonicalSegmentToStructureId(selectedSegment);
  }
  return parseSegmentFromText(text);
}

function appendFindingText(current: string, preset: string): string {
  const trimmed = current.trim();
  if (!trimmed) return preset;
  if (trimmed.toLowerCase().includes(preset.toLowerCase())) return trimmed;
  return `${trimmed}; ${preset}`;
}

function isPlaceholderNote(text: string): boolean {
  return /normal ultrasound presentation|no focal lesion noted/i.test(text.trim());
}

export function ReportAuditPanel({ report, onChange, onApply, onRevealReportTab }: Props) {
  const [selectedSegment, setSelectedSegment] = useState(report.recommendedSegment ?? "");
  const [imagingNoteInput, setImagingNoteInput] = useState(report.recommendedImagingNote ?? "");
  const [isAutoRecommended, setIsAutoRecommended] = useState(true);
  const [isUserOverridden, setIsUserOverridden] = useState(false);

  const confidenceBadge = useMemo(
    () =>
      report.requiresUserReview
        ? "clinical-report-badge clinical-report-badge-review"
        : "clinical-report-badge clinical-report-badge-verified",
    [report.requiresUserReview],
  );

  const extractionSummary = useMemo(() => summarizeExtractionOutcome(report), [report]);

  const markOverridden = () => {
    setIsAutoRecommended(false);
    setIsUserOverridden(true);
  };

  const onSegmentChange = (value: string) => {
    setSelectedSegment(value);
    markOverridden();
  };

  const onImagingNoteChange = (value: string) => {
    setImagingNoteInput(value);
    markOverridden();
  };

  const commitControlsToReport = (): AuditedClinicalReport => {
    const note = imagingNoteInput.trim();
    const localizedSegment = resolveLocalizedSegment(note, selectedSegment);
    let imagingFindings = [...report.imagingFindings];

    if (note && !isPlaceholderNote(note)) {
      const finding: ImagingFinding = {
        findingType: inferFindingType(note),
        localizedSegment,
        severity: inferSeverity(note),
        description: note,
      };
      const existingIndex = imagingFindings.findIndex(
        (entry) => entry.description.trim().toLowerCase() === note.toLowerCase(),
      );
      if (existingIndex >= 0) {
        imagingFindings[existingIndex] = { ...imagingFindings[existingIndex], ...finding };
      } else {
        imagingFindings.push(finding);
      }
    }

    if (localizedSegment) {
      imagingFindings = imagingFindings.map((finding) =>
        finding.findingType === "focal_lesion" ? { ...finding, localizedSegment } : finding,
      );
    }

    const next: AuditedClinicalReport = {
      ...report,
      imagingFindings,
      recommendedSegment: selectedSegment,
      recommendedImagingNote: imagingNoteInput,
    };
    onChange(next);
    return next;
  };

  const addFinding = () => {
    const entry = imagingNoteInput.trim();
    if (!entry) return;
    const finding: ImagingFinding = {
      findingType: inferFindingType(entry),
      localizedSegment: resolveLocalizedSegment(entry, selectedSegment),
      severity: inferSeverity(entry),
      description: entry,
    };
    onChange({
      ...report,
      imagingFindings: [...report.imagingFindings, finding],
    });
    setImagingNoteInput("");
    setSelectedSegment("");
    markOverridden();
  };

  const applyPreset = (preset: (typeof FINDING_PRESETS)[number]) => {
    setImagingNoteInput((current) => appendFindingText(current, preset.text));
    setSelectedSegment(preset.segment);
    markOverridden();
  };

  return (
    <section className="clinical-report-audit" aria-label="Audit and review">
      <div className="clinical-report-audit-header">
        <h3 className="clinical-report-audit-title">Audit &amp; Review</h3>
        <span className={confidenceBadge}>
          {report.requiresUserReview ? "Review Needed" : "Verified"}
        </span>
      </div>

      {(extractionSummary.level !== "complete" || report.labs.length === 0) && extractionSummary.reasons.length > 0 && (
        <div
          className={`clinical-report-extraction-alert clinical-report-extraction-alert-${extractionSummary.level}`}
          role="alert"
        >
          <p className="clinical-report-extraction-alert-title">{extractionSummary.headline}</p>
          <p className="clinical-report-extraction-alert-lead">Why lab values may be missing:</p>
          <ul className="clinical-report-extraction-reasons">
            {extractionSummary.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="clinical-report-audit-table-wrap">
        <table className="clinical-report-audit-table">
          <thead>
            <tr>
              <th className="px-3 py-2.5">Parameter</th>
              <th className="px-3 py-2.5">Value</th>
              <th className="px-3 py-2.5">Unit</th>
              <th className="px-3 py-2.5">Range</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5" aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {report.labs.length === 0 && (
              <tr>
                <td colSpan={6} className="clinical-report-audit-empty">
                  <p className="clinical-report-audit-empty-title">No lab values extracted yet.</p>
                  {extractionSummary.reasons.length > 0 ? (
                    <p className="clinical-report-audit-empty-hint">{extractionSummary.reasons[0]}</p>
                  ) : (
                    <p className="clinical-report-audit-empty-hint">
                      Enter values manually below or switch to the Manual Form tab.
                    </p>
                  )}
                </td>
              </tr>
            )}
            {report.labs.map((lab, index) => (
              <tr key={`${lab.parameter}-${index}`}>
                <td className="px-3 py-2 font-medium text-stone-800">{lab.parameter}</td>
                <td className="px-3 py-2">
                  <input
                    className={`${INPUT_CLASS} w-20 px-2 py-1`}
                    value={String(lab.value)}
                    aria-label={`${lab.parameter} value`}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      const labs = [...report.labs];
                      labs[index] = {
                        ...lab,
                        value,
                        status: nextLabStatus(value, lab.referenceRange.min, lab.referenceRange.max),
                      };
                      onChange({ ...report, labs });
                    }}
                  />
                </td>
                <td className="px-3 py-2 text-stone-600">{lab.unit}</td>
                <td className="px-3 py-2 text-stone-600">
                  {lab.referenceRange.min} – {lab.referenceRange.max}
                </td>
                <td className={`px-3 py-2 capitalize ${statusTone(lab.status)}`}>{lab.status}</td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    className="font-sans text-xs font-medium text-stone-500 transition-colors hover:text-stone-900"
                    onClick={() => onChange({ ...report, labs: report.labs.filter((_, row) => row !== index) })}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {report.imagingFindings.length > 0 && (
        <ul className="mt-3 space-y-1 rounded-xl border border-stone-200 bg-white px-3 py-2 shadow-sm">
          {report.imagingFindings.map((finding, index) => (
            <li key={`${finding.description}-${index}`} className="font-sans text-sm text-stone-700">
              {finding.description}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 space-y-3">
        <div className="flex items-center gap-1.5">
          <h4 className="font-sans text-sm font-semibold text-stone-900">
            Anatomical &amp; Imaging Pathology Finding
          </h4>
          <span className="group relative inline-flex">
            <button
              type="button"
              className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-stone-300 text-stone-500 transition-colors hover:border-amber-700 hover:text-amber-800 focus:outline-none focus:ring-2 focus:ring-amber-700/20"
              aria-label="About anatomical and imaging pathology findings"
              aria-describedby="imaging-note-tooltip"
            >
              <Info size={12} strokeWidth={2.25} aria-hidden />
            </button>
            <span
              id="imaging-note-tooltip"
              role="tooltip"
              className="pointer-events-none absolute left-0 top-full z-20 mt-1.5 w-64 rounded-lg border border-stone-200 bg-white px-2.5 py-2 font-sans text-xs leading-relaxed text-stone-600 opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
            >
              {IMAGING_HINT}
            </span>
          </span>
        </div>
        <p id="imaging-note-hint" className="font-sans text-xs leading-relaxed text-stone-500">
          Auto-populated based on report NLP analysis. Adjust parameters below if needed before applying to the 3D model.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="imaging-target-segment" className="font-sans text-xs font-medium text-stone-600">
            Target Segment:
          </label>
          <select
            id="imaging-target-segment"
            className={`${INPUT_CLASS} w-auto min-w-[220px] py-1.5 text-xs`}
            value={selectedSegment}
            onChange={(event) => onSegmentChange(event.target.value)}
          >
            {SEGMENT_OPTIONS.map((option) => (
              <option key={option.label} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {isAutoRecommended && (
            <span className={AUTO_BADGE_CLASS} aria-live="polite">
              Auto-Detected Recommendation
            </span>
          )}
          {isUserOverridden && (
            <span className={OVERRIDE_BADGE_CLASS} aria-live="polite">
              User Overridden
            </span>
          )}
        </div>

        <div className="clinical-report-audit-actions clinical-report-imaging-row">
          <textarea
            id="imaging-note"
            className={`${INPUT_CLASS} min-h-[72px] w-full resize-y`}
            aria-label="Imaging and ultrasound findings"
            aria-describedby="imaging-note-hint"
            placeholder="Add imaging note..."
            value={imagingNoteInput}
            onChange={(event) => onImagingNoteChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                addFinding();
              }
            }}
          />
          <button type="button" className={SECONDARY_BTN} onClick={addFinding}>
            Add Finding
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5" aria-label="Quick imaging suggestions">
          {FINDING_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className={PRESET_CHIP_CLASS}
              onClick={() => applyPreset(preset)}
            >
              + {preset.label}
            </button>
          ))}
        </div>

        <div className="clinical-report-audit-actions">
          <button
            type="button"
            className={SECONDARY_BTN}
            onClick={() => {
              onChange({ ...report, labs: [], imagingFindings: [] });
              setSelectedSegment("");
              setImagingNoteInput("");
              markOverridden();
            }}
          >
            Clear All
          </button>
          <button
            type="button"
            className={PRIMARY_BTN}
            onClick={() => {
              onRevealReportTab?.();
              onApply(commitControlsToReport());
            }}
          >
            Apply to 3D Anatomy Model
          </button>
        </div>
      </div>
    </section>
  );
}
