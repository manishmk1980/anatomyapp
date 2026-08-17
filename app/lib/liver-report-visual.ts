export type LiverReportAlertStatus =
  | "within"
  | "above"
  | "below"
  | "incomplete"
  | "invalid-range"
  | "invalid-value";

export type LiverReportMarker = {
  id: string;
  label: string;
  detail: string;
  position: [number, number, number];
  color: string;
  category: "tissue" | "bile-flow";
};

export type LiverReportVisualState = {
  applied: boolean;
  tissueAlert: boolean;
  bileFlowAlert: boolean;
  functionAlert: boolean;
  markers: LiverReportMarker[];
};

export type ClassifiedLiverTest = {
  id: string;
  status: LiverReportAlertStatus;
};

const TISSUE_IDS = new Set(["alt", "ast"]);
const BILE_FLOW_IDS = new Set(["alp", "ggt", "total-bilirubin", "direct-bilirubin"]);
const FUNCTION_IDS = new Set(["albumin", "total-protein", "pt-inr"]);

const TISSUE_POSITION: [number, number, number] = [-0.75, 0.35, 0.75];
const BILE_FLOW_POSITION: [number, number, number] = [0.1, -0.3, 0.82];

const TISSUE_MARKER: LiverReportMarker = {
  id: "report-tissue",
  label: "Liver-cell related marker",
  detail:
    "ALT or AST is outside the reference range entered from the report. This marker represents liver-cell related activity broadly and does not identify one confirmed damaged location.",
  position: TISSUE_POSITION,
  color: "#d7963a",
  category: "tissue",
};

const BILE_FLOW_MARKER: LiverReportMarker = {
  id: "report-bile-flow",
  label: "Bile-flow related marker",
  detail:
    "An entered bile-flow related result is outside range. This marker highlights the portal region for educational reference.",
  position: BILE_FLOW_POSITION,
  color: "#c97b2b",
  category: "bile-flow",
};

export const EMPTY_LIVER_REPORT_VISUAL: LiverReportVisualState = {
  applied: false,
  tissueAlert: false,
  bileFlowAlert: false,
  functionAlert: false,
  markers: [],
};

function isOutOfRange(status: LiverReportAlertStatus) {
  return status === "above" || status === "below";
}

/** Converts classified LFT rows into a deterministic, non-diagnostic visual state. */
export function buildLiverReportVisualState(rows: ClassifiedLiverTest[]): LiverReportVisualState {
  let tissueAlert = false;
  let bileFlowAlert = false;
  let functionAlert = false;

  for (const row of rows) {
    if (!isOutOfRange(row.status)) continue;
    if (TISSUE_IDS.has(row.id)) tissueAlert = true;
    if (BILE_FLOW_IDS.has(row.id)) bileFlowAlert = true;
    if (FUNCTION_IDS.has(row.id)) functionAlert = true;
  }

  const markers: LiverReportMarker[] = [];
  if (tissueAlert) markers.push(TISSUE_MARKER);
  if (bileFlowAlert) markers.push(BILE_FLOW_MARKER);

  return {
    applied: true,
    tissueAlert,
    bileFlowAlert,
    functionAlert,
    markers,
  };
}
