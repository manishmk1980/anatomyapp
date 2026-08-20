import { auditRawReport } from "../app/lib/report-auditor.ts";
import { mapFindingsToVisualEffects } from "../app/lib/clinical-rules-engine.ts";

const CASES: [string, string][] = [
  ["Pure LFT elevation", "ALT is 180 U/L"],
  ["Pure Cholestatic pattern", "ALP 350 U/L, GGT 180 U/L, Bilirubin 3.2 mg/dL"],
  ["Segment VI lesion", "Lesion in Segment VI"],
  ["Fatty liver ultrasound", "Grade 2 fatty liver"],
  ["Normal report", "ALT 22 U/L AST 30 U/L ALP 90 U/L Bilirubin 0.8 mg/dL Albumin 4.2 g/dL PT_INR 1.0"],
];

for (const [name, rawText] of CASES) {
  const report = auditRawReport({
    source: "manual",
    uploadStatus: "processing",
    records: [
      {
        id: name,
        fileName: "mock.txt",
        fileType: "text/plain",
        uploadTimestamp: new Date().toISOString(),
        rawText,
        confidenceScore: 0.9,
      },
    ],
  });
  const effects = mapFindingsToVisualEffects(report);
  const summary = effects.map((e) => `${e.effect}:[${e.targetIds.join("|")}]`).join(", ");
  console.log(`[${name}] => ${summary || "(no effects)"}`);
}
