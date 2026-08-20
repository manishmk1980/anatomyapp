"use client";

import { useCallback, useId, useMemo, useState, type RefObject } from "react";
import { AlertCircle, ClipboardList, RotateCcw, ScanLine } from "lucide-react";
import {
  buildLiverReportVisualState,
  type LiverReportVisualState,
} from "../lib/liver-report-visual";
import {
  clinicalBannerFromReport,
  formatLabPill,
} from "../lib/clinical-visual-reaction";
import type { AuditedClinicalReport, ClinicalVisualEffect } from "../lib/types/clinical-report";
import { InfoPopover, InfoPopoverProvider } from "./InfoPopover";
import { LiverReportDialog } from "./LiverReportDialog";

export type LiverTestStatus =
  | "within"
  | "above"
  | "below"
  | "incomplete"
  | "invalid-range"
  | "invalid-value";

export type ParsedNumeric = number | null | "invalid";

/** Parses a decimal input. Empty stays empty; malformed values are flagged. */
export function parseNumericInput(value: string): ParsedNumeric {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) return "invalid";
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : "invalid";
}

/** Deterministic classification for one laboratory row. */
export function classifyLiverTest(result: string, minimum: string, maximum: string): LiverTestStatus {
  const parsedResult = parseNumericInput(result);
  const parsedMin = parseNumericInput(minimum);
  const parsedMax = parseNumericInput(maximum);

  if (parsedResult === "invalid" || parsedMin === "invalid" || parsedMax === "invalid") {
    return "invalid-value";
  }
  if (parsedResult === null || parsedMin === null || parsedMax === null) {
    return "incomplete";
  }
  if (parsedMin > parsedMax) {
    return "invalid-range";
  }
  if (parsedResult < parsedMin) return "below";
  if (parsedResult > parsedMax) return "above";
  return "within";
}

type TestGroup = "liver-cell" | "bile-flow" | "production";

type TestDefinition = {
  id: string;
  name: string;
  defaultUnit: string;
  group: TestGroup;
  explanation: string;
};

export const TEST_DEFINITIONS: TestDefinition[] = [
  {
    id: "alt",
    name: "ALT",
    defaultUnit: "U/L",
    group: "liver-cell",
    explanation:
      "ALT is commonly associated with liver-cell activity and is interpreted alongside other tests, symptoms, medicines and medical history.",
  },
  {
    id: "ast",
    name: "AST",
    defaultUnit: "U/L",
    group: "liver-cell",
    explanation:
      "AST reflects enzyme activity that may relate to liver and other tissues; clinicians review it together with related results and your overall picture.",
  },
  {
    id: "alp",
    name: "ALP",
    defaultUnit: "U/L",
    group: "bile-flow",
    explanation:
      "ALP is often discussed in the context of bile flow and bone activity, and is considered with companion tests rather than on its own.",
  },
  {
    id: "ggt",
    name: "GGT",
    defaultUnit: "U/L",
    group: "bile-flow",
    explanation:
      "GGT may be reviewed when bile-flow patterns are being explored, alongside medicines, alcohol use and other laboratory values.",
  },
  {
    id: "total-bilirubin",
    name: "Total bilirubin",
    defaultUnit: "mg/dL",
    group: "bile-flow",
    explanation:
      "Total bilirubin relates to pigment handling in the body and is usually interpreted with direct bilirubin and the clinical context.",
  },
  {
    id: "direct-bilirubin",
    name: "Direct bilirubin",
    defaultUnit: "mg/dL",
    group: "bile-flow",
    explanation:
      "Direct bilirubin can help describe how bilirubin is processed; it is read together with the total value and other findings.",
  },
  {
    id: "albumin",
    name: "Albumin",
    defaultUnit: "g/dL",
    group: "production",
    explanation:
      "Albumin reflects protein production and nutrition status; changes may be considered alongside liver tests, kidney function and overall health.",
  },
  {
    id: "total-protein",
    name: "Total protein",
    defaultUnit: "g/dL",
    group: "production",
    explanation:
      "Total protein includes several blood proteins and is reviewed with albumin and other results to understand broader patterns.",
  },
  {
    id: "pt-inr",
    name: "PT/INR",
    defaultUnit: "INR",
    group: "production",
    explanation:
      "PT/INR relates to clotting pathways that can be influenced by liver function and medicines; timing and clinical context matter when interpreting it.",
  },
];

const GROUP_LABELS: Record<TestGroup, string> = {
  "liver-cell": "Liver-cell related",
  "bile-flow": "Bile-flow related",
  production: "Production and function related",
};

type TestRowState = {
  result: string;
  unit: string;
  minimum: string;
  maximum: string;
};

function emptyRows(): Record<string, TestRowState> {
  return Object.fromEntries(
    TEST_DEFINITIONS.map((test) => [
      test.id,
      { result: "", unit: test.defaultUnit, minimum: "", maximum: "" },
    ]),
  );
}

const STATUS_LABEL: Record<LiverTestStatus, string> = {
  within: "Within range",
  above: "Above range",
  below: "Below range",
  incomplete: "Incomplete",
  "invalid-range": "Invalid range",
  "invalid-value": "Invalid value",
};

function isCompleteValid(status: LiverTestStatus) {
  return status === "within" || status === "above" || status === "below";
}

export type LiverReportFormState = {
  reportDate: string;
  laboratoryName: string;
  rows: Record<string, TestRowState>;
  verified: boolean;
};

export function useLiverReportForm(onClearVisual: () => void) {
  const [reportDate, setReportDate] = useState("");
  const [laboratoryName, setLaboratoryName] = useState("");
  const [rows, setRows] = useState(emptyRows);
  const [verified, setVerified] = useState(false);

  const clearVerification = useCallback(() => {
    setVerified(false);
    onClearVisual();
  }, [onClearVisual]);

  const updateRow = useCallback(
    (id: string, patch: Partial<TestRowState>) => {
      setRows((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
      clearVerification();
    },
    [clearVerification],
  );

  const resetRow = useCallback(
    (id: string) => {
      const test = TEST_DEFINITIONS.find((entry) => entry.id === id);
      if (!test) return;
      setRows((current) => ({
        ...current,
        [id]: { result: "", unit: test.defaultUnit, minimum: "", maximum: "" },
      }));
      clearVerification();
    },
    [clearVerification],
  );

  const evaluated = useMemo(
    () =>
      TEST_DEFINITIONS.map((test) => {
        const row = rows[test.id];
        const status = classifyLiverTest(row.result, row.minimum, row.maximum);
        return { test, row, status };
      }),
    [rows],
  );

  const summary = useMemo(() => {
    const counts = {
      listed: TEST_DEFINITIONS.length,
      completed: 0,
      above: 0,
      below: 0,
      within: 0,
      incomplete: 0,
    };
    for (const { status } of evaluated) {
      if (isCompleteValid(status)) counts.completed += 1;
      if (status === "above") counts.above += 1;
      else if (status === "below") counts.below += 1;
      else if (status === "within") counts.within += 1;
      else counts.incomplete += 1;
    }
    return counts;
  }, [evaluated]);

  const hasCompleteValid = evaluated.some(({ status }) => isCompleteValid(status));
  const summaryAvailable = verified && hasCompleteValid;
  const hasOutOfRange = evaluated.some(({ status }) => status === "above" || status === "below");

  const abnormalTests = useMemo(
    () =>
      evaluated
        .filter(({ status }) => status === "above" || status === "below")
        .map(({ test, status }) => ({ name: test.name, status })),
    [evaluated],
  );

  const visualFocus = useMemo(() => {
    if (!summaryAvailable) return null;
    const state = buildLiverReportVisualState(
      evaluated.map(({ test, status }) => ({ id: test.id, status })),
    );
    const active: string[] = [];
    if (state.tissueAlert) active.push("liver-cell related marker");
    if (state.bileFlowAlert) active.push("bile-flow related marker");
    if (state.functionAlert) active.push("function alert badge");
    if (!active.length) {
      return "No report-linked indicators — completed values are within the ranges you entered.";
    }
    return `Active visual focus: ${active.join(", ")}.`;
  }, [evaluated, summaryAvailable]);

  const grouped = useMemo(() => {
    const order: TestGroup[] = ["liver-cell", "bile-flow", "production"];
    return order.map((group) => ({
      group,
      label: GROUP_LABELS[group],
      items: evaluated.filter(({ test }) => test.group === group),
    }));
  }, [evaluated]);

  const buildVisualState = useCallback(
    () =>
      buildLiverReportVisualState(
        evaluated.map(({ test, status }) => ({ id: test.id, status })),
      ),
    [evaluated],
  );

  return {
    reportDate,
    setReportDate,
    laboratoryName,
    setLaboratoryName,
    rows,
    verified,
    setVerified,
    clearVerification,
    updateRow,
    resetRow,
    evaluated,
    summary,
    hasCompleteValid,
    summaryAvailable,
    hasOutOfRange,
    abnormalTests,
    visualFocus,
    grouped,
    buildVisualState,
  };
}

function LiverReportFormContent({
  form,
  baseId,
}: {
  form: ReturnType<typeof useLiverReportForm>;
  baseId: string;
}) {
  const {
    reportDate,
    setReportDate,
    laboratoryName,
    setLaboratoryName,
    verified,
    setVerified,
    clearVerification,
    updateRow,
    resetRow,
    grouped,
    summary,
    hasCompleteValid,
    summaryAvailable,
    hasOutOfRange,
    visualFocus,
  } = form;

  return (
    <InfoPopoverProvider>
      <div className="liver-report-panel liver-report-form">
        <div className="liver-report-dialog-copy">
          <p className="liver-report-intro">
            Enter the values and reference ranges exactly as they appear on your laboratory report.
            This educational view compares each result to the ranges you provide.
          </p>
          <p className="liver-report-disclaimer">
            This tool explains values using the reference ranges entered from your report. It does not
            diagnose a condition or replace advice from a qualified healthcare professional.
          </p>
        </div>

        <div className="liver-report-meta">
          <label htmlFor={`${baseId}-date`}>
            Report date
            <input
              id={`${baseId}-date`}
              type="date"
              value={reportDate}
              onChange={(event) => {
                setReportDate(event.target.value);
                clearVerification();
              }}
            />
          </label>
          <label htmlFor={`${baseId}-lab`}>
            Laboratory name <span className="liver-report-optional">(optional)</span>
            <input
              id={`${baseId}-lab`}
              type="text"
              value={laboratoryName}
              placeholder="e.g. City Pathology Lab"
              onChange={(event) => {
                setLaboratoryName(event.target.value);
                clearVerification();
              }}
            />
          </label>
        </div>

        <form className="liver-report-form-table" onSubmit={(event) => event.preventDefault()}>
          {grouped.map(({ group, label, items }) => (
            <section key={group} className="liver-report-group" aria-labelledby={`${baseId}-${group}`}>
              <h3 id={`${baseId}-${group}`}>{label}</h3>
              <div className="liver-report-table" role="group" aria-label={label}>
                <div className="liver-report-row liver-report-row-head" aria-hidden>
                  <span>Test</span>
                  <span>Result</span>
                  <span>Unit</span>
                  <span>Minimum</span>
                  <span>Maximum</span>
                  <span>Status</span>
                  <span>Clear</span>
                </div>
                {items.map(({ test, row, status }) => {
                  const fieldBase = `${baseId}-${test.id}`;
                  return (
                    <div key={test.id} className="liver-report-row">
                      <div className="liver-report-test">
                        <strong>{test.name}</strong>
                        <InfoPopover id={test.id} title={test.name} body={test.explanation} />
                      </div>
                      <label className="sr-only" htmlFor={`${fieldBase}-result`}>
                        {test.name} result
                      </label>
                      <input
                        id={`${fieldBase}-result`}
                        className="liver-report-input-result"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        value={row.result}
                        placeholder="—"
                        aria-invalid={status === "invalid-value"}
                        onChange={(event) => updateRow(test.id, { result: event.target.value })}
                      />
                      <label className="sr-only" htmlFor={`${fieldBase}-unit`}>
                        {test.name} unit
                      </label>
                      <input
                        id={`${fieldBase}-unit`}
                        className="liver-report-input-unit"
                        type="text"
                        value={row.unit}
                        onChange={(event) => updateRow(test.id, { unit: event.target.value })}
                      />
                      <label className="sr-only" htmlFor={`${fieldBase}-min`}>
                        {test.name} minimum range
                      </label>
                      <input
                        id={`${fieldBase}-min`}
                        className="liver-report-input-min"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        value={row.minimum}
                        placeholder="—"
                        aria-invalid={status === "invalid-value" || status === "invalid-range"}
                        onChange={(event) => updateRow(test.id, { minimum: event.target.value })}
                      />
                      <label className="sr-only" htmlFor={`${fieldBase}-max`}>
                        {test.name} maximum range
                      </label>
                      <input
                        id={`${fieldBase}-max`}
                        className="liver-report-input-max"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        value={row.maximum}
                        placeholder="—"
                        aria-invalid={status === "invalid-value" || status === "invalid-range"}
                        onChange={(event) => updateRow(test.id, { maximum: event.target.value })}
                      />
                      <span className={`liver-report-status liver-report-status-${status}`}>
                        {STATUS_LABEL[status]}
                      </span>
                      <button
                        type="button"
                        className="liver-report-clear"
                        onClick={() => resetRow(test.id)}
                        aria-label={`Clear ${test.name}`}
                      >
                        <RotateCcw size={14} aria-hidden />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </form>

        <div className="liver-report-verify">
          <label>
            <input
              type="checkbox"
              checked={verified}
              disabled={!hasCompleteValid}
              onChange={(event) => {
                setVerified(event.target.checked);
                if (!event.target.checked) clearVerification();
              }}
            />
            I have checked that these values and reference ranges match my report.
          </label>
          {!hasCompleteValid && (
            <p className="liver-report-hint">Enter at least one complete test with valid reference ranges.</p>
          )}
        </div>

        <section
          className={`liver-report-summary ${summaryAvailable ? "available" : "locked"}`}
          aria-live="polite"
          aria-hidden={!summaryAvailable}
        >
          <h3>Summary</h3>
          <ul className="liver-report-counts">
            <li className="liver-report-count-total">
              <span className="liver-report-count-value">{summary.listed}</span>
              <span className="liver-report-count-label">tests listed</span>
            </li>
            <li className="liver-report-count-above">
              <span className="liver-report-count-value">{summary.above}</span>
              <span className="liver-report-count-label">above range</span>
            </li>
            <li className="liver-report-count-below">
              <span className="liver-report-count-value">{summary.below}</span>
              <span className="liver-report-count-label">below range</span>
            </li>
            <li className="liver-report-count-within">
              <span className="liver-report-count-value">{summary.within}</span>
              <span className="liver-report-count-label">within range</span>
            </li>
            <li className="liver-report-count-incomplete">
              <span className="liver-report-count-value">{summary.incomplete}</span>
              <span className="liver-report-count-label">incomplete</span>
            </li>
          </ul>
          {visualFocus && <p className="liver-report-visual-focus">{visualFocus}</p>}
          {hasOutOfRange ? (
            <p className="liver-report-message">
              <AlertCircle size={15} aria-hidden />
              Some values are outside the laboratory ranges you entered. These findings do not establish
              a diagnosis and should be reviewed with a qualified healthcare professional.
            </p>
          ) : (
            <p className="liver-report-message">
              The completed values are within the laboratory ranges you entered. This does not rule out
              a medical condition or replace professional interpretation.
            </p>
          )}
        </section>

        <section className="liver-report-questions" aria-hidden={!summaryAvailable}>
          <h3>Questions to discuss with your doctor</h3>
          <ul>
            <li>Which results need follow-up?</li>
            <li>Should these tests be repeated?</li>
            <li>Could medicines or supplements affect these values?</li>
            <li>Are any additional tests appropriate?</li>
          </ul>
        </section>
      </div>
    </InfoPopoverProvider>
  );
}

export function LiverReportEntryDialog({
  open,
  onClose,
  onApply,
  form,
  returnFocusRef,
}: {
  open: boolean;
  onClose: () => void;
  onApply: (state: LiverReportVisualState) => void;
  form: ReturnType<typeof useLiverReportForm>;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const baseId = useId();
  const titleId = `${baseId}-title`;

  const handleApply = () => {
    if (!form.summaryAvailable) return;
    onApply(form.buildVisualState());
    onClose();
  };

  return (
    <LiverReportDialog
      open={open}
      onClose={onClose}
      returnFocusRef={returnFocusRef}
      titleId={titleId}
      header={
        <div className="liver-report-dialog-header-copy">
          <ClipboardList size={18} aria-hidden />
          <div>
            <h2 id={titleId} tabIndex={-1}>My Liver Report</h2>
            <p className="liver-report-dialog-tagline">
              Enter laboratory values and reference ranges exactly as printed on your report.
            </p>
          </div>
        </div>
      }
      footer={
        <>
          <button type="button" className="liver-report-dialog-cancel" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="liver-report-apply-btn liver-report-dialog-apply"
            disabled={!form.summaryAvailable}
            onClick={handleApply}
          >
            Apply report to 3D liver <ScanLine size={16} aria-hidden />
          </button>
        </>
      }
    >
      <LiverReportFormContent form={form} baseId={baseId} />
    </LiverReportDialog>
  );
}

function formatReportDate(value: string) {
  if (!value) return "Not set";
  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function AppliedClinicalAuditSummary({
  report,
  effects,
  onEditAudit,
}: {
  report: AuditedClinicalReport;
  effects: ClinicalVisualEffect[];
  onEditAudit: () => void;
}) {
  const banner = clinicalBannerFromReport(report, effects);
  const pills = report.labs.map((lab) => formatLabPill(lab.parameter, lab.value, lab.unit, lab.status));
  const imaging = report.imagingFindings.map((finding) => finding.description).filter(Boolean);

  return (
    <section className="applied-clinical-summary" aria-label="Applied clinical audit">
      <p className="applied-clinical-banner" role="status">{banner}</p>
      {pills.length > 0 && (
        <ul className="applied-clinical-pills" aria-label="Active laboratory parameters">
          {pills.map((pill) => (
            <li key={pill}>{pill}</li>
          ))}
        </ul>
      )}
      {imaging.length > 0 && (
        <ul className="applied-clinical-findings">
          {imaging.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {report.recommendedImagingNote && !imaging.includes(report.recommendedImagingNote) && (
        <p className="applied-clinical-note">{report.recommendedImagingNote}</p>
      )}
      <button type="button" className="liver-report-open-btn" onClick={onEditAudit}>
        Edit Audit Data
      </button>
    </section>
  );
}

export function LiverReportCompactSummary({
  form,
  visualApplied,
  reportVisual,
  onOpenDialog,
  onClearVisual,
  openDialogRef,
}: {
  form: ReturnType<typeof useLiverReportForm>;
  visualApplied: boolean;
  reportVisual: LiverReportVisualState;
  onOpenDialog: (trigger: HTMLElement) => void;
  onClearVisual: () => void;
  openDialogRef?: RefObject<HTMLButtonElement | null>;
}) {
  const { reportDate, laboratoryName, summary, abnormalTests } = form;

  const activeIndicators: string[] = [];
  if (reportVisual.tissueAlert) activeIndicators.push("Liver-cell related marker");
  if (reportVisual.bileFlowAlert) activeIndicators.push("Bile-flow related marker");
  if (reportVisual.functionAlert) activeIndicators.push("Function alert badge");

  return (
    <div className="liver-report-compact">
      <header className="liver-report-compact-header">
        <div className="liver-report-heading">
          <ClipboardList size={16} aria-hidden />
          <h2>My Liver Report</h2>
        </div>
        {!visualApplied ? (
          <p className="liver-report-compact-intro">
            Enter your laboratory values in the report dialog to compare them with the reference ranges
            on your report and explore educational 3D indicators on the liver model.
          </p>
        ) : (
          <p className="liver-report-compact-intro" role="status">
            Report-linked view is active on the 3D liver. Toggle Standard anatomy in the viewer to
            compare. This is an educational overlay and not a diagnosis.
          </p>
        )}
      </header>

      {!visualApplied ? (
        <div className="liver-report-compact-empty">
          <p className="liver-report-disclaimer">
            This tool explains values using the reference ranges entered from your report. It does not
            diagnose a condition or replace advice from a qualified healthcare professional.
          </p>
          <button
            ref={openDialogRef}
            type="button"
            className="liver-report-open-btn"
            onClick={(event) => onOpenDialog(event.currentTarget)}
          >
            Open liver report <ScanLine size={16} aria-hidden />
          </button>
        </div>
      ) : (
        <div className="liver-report-compact-applied">
          <dl className="liver-report-compact-meta">
            <div>
              <dt>Report date</dt>
              <dd>{formatReportDate(reportDate)}</dd>
            </div>
            <div>
              <dt>Laboratory</dt>
              <dd>{laboratoryName.trim() || "Not provided"}</dd>
            </div>
            <div>
              <dt>Completed tests</dt>
              <dd>{summary.completed}</dd>
            </div>
          </dl>

          <ul className="liver-report-compact-counts">
            <li className="liver-report-count-above">
              <span className="liver-report-count-value">{summary.above}</span>
              <span className="liver-report-count-label">above range</span>
            </li>
            <li className="liver-report-count-below">
              <span className="liver-report-count-value">{summary.below}</span>
              <span className="liver-report-count-label">below range</span>
            </li>
            <li className="liver-report-count-within">
              <span className="liver-report-count-value">{summary.within}</span>
              <span className="liver-report-count-label">within range</span>
            </li>
          </ul>

          {activeIndicators.length > 0 ? (
            <div className="liver-report-compact-indicators">
              <h3>Active visual indicators</h3>
              <ul>
                {activeIndicators.map((label) => (
                  <li key={label}>{label}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="liver-report-compact-quiet">
              No report-linked indicators — completed values are within the ranges you entered.
            </p>
          )}

          {abnormalTests.length > 0 && (
            <div className="liver-report-compact-abnormal">
              <h3>Abnormal results</h3>
              <ul>
                {abnormalTests.map(({ name, status }) => (
                  <li key={name} className={`liver-report-abnormal-${status}`}>
                    <strong>{name}</strong>
                    <span>{STATUS_LABEL[status]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="liver-report-compact-actions">
            <button
              type="button"
              className="liver-report-open-btn"
              onClick={(event) => onOpenDialog(event.currentTarget)}
            >
              Edit report
            </button>
            <button
              type="button"
              className="liver-report-clear-visual"
              onClick={onClearVisual}
            >
              Clear 3D visual
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
