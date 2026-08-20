import assert from "node:assert/strict";
import test from "node:test";
import { mapFindingsToVisualEffects } from "../app/lib/clinical-rules-engine.ts";
import { auditRawReport, extractClinicalInferences, parseSegmentFromText } from "../app/lib/report-auditor.ts";

test("Standard LFT elevation maps to liver parenchyma", () => {
  const report = auditRawReport({
    source: "manual",
    uploadStatus: "processing",
    records: [{
      id: "1",
      fileName: "manual",
      fileType: "manual",
      uploadTimestamp: new Date().toISOString(),
      rawText: "ALT is 150 U/L",
      confidenceScore: 0.95,
    }],
  });
  const effects = mapFindingsToVisualEffects(report);
  assert.ok(effects.some((effect) => effect.targetIds.includes("liver.parenchyma")));
});

test("Cholestatic pattern maps to biliary tree target", () => {
  const report = auditRawReport({
    source: "text_pdf",
    uploadStatus: "processing",
    records: [{
      id: "2",
      fileName: "report.txt",
      fileType: "text/plain",
      uploadTimestamp: new Date().toISOString(),
      rawText: "ALP 350 U/L and Bilirubin 3.2 mg/dL",
      confidenceScore: 0.9,
    }],
  });
  const effects = mapFindingsToVisualEffects(report);
  assert.ok(effects.some((effect) => effect.targetIds.includes("liver.biliary-tree")));
});

test("Segment VIII lesion maps to segment target and focal marker", () => {
  const report = auditRawReport({
    source: "text_pdf",
    uploadStatus: "processing",
    records: [{
      id: "3",
      fileName: "usg.txt",
      fileType: "text/plain",
      uploadTimestamp: new Date().toISOString(),
      rawText: "Focal lesion in Segment VIII",
      confidenceScore: 0.83,
    }],
  });
  const effects = mapFindingsToVisualEffects(report);
  assert.ok(effects.some((effect) => effect.effect === "focal-marker"));
  assert.ok(effects.some((effect) => effect.targetIds.includes("liver.segment.8")));
});

test("Malformed/out-of-range input triggers review fallback", () => {
  const report = auditRawReport({
    source: "image_ocr",
    uploadStatus: "processing",
    records: [{
      id: "4",
      fileName: "ocr.txt",
      fileType: "text/plain",
      uploadTimestamp: new Date().toISOString(),
      rawText: "ALT is 9000 u/l and random text",
      confidenceScore: 0.4,
    }],
  });
  assert.equal(report.requiresUserReview, true);
  const effects = mapFindingsToVisualEffects(report);
  assert.ok(effects.length > 0);
});

test("Fatty liver plus ALT elevation creates multiple effects", () => {
  const report = auditRawReport({
    source: "text_pdf",
    uploadStatus: "processing",
    records: [{
      id: "5",
      fileName: "mix.txt",
      fileType: "text/plain",
      uploadTimestamp: new Date().toISOString(),
      rawText: "Grade 2 fatty liver. ALT is 180 U/L",
      confidenceScore: 0.86,
    }],
  });
  const effects = mapFindingsToVisualEffects(report);
  assert.ok(effects.some((effect) => effect.effect === "segment-overlay"));
  assert.ok(effects.some((effect) => effect.effect === "diffuse-tint"));
  assert.equal(report.recommendedSegment, "Diffuse");
  assert.equal(report.recommendedImagingNote, "Grade II Diffuse Fatty Infiltration");
  assert.equal(report.inferenceConfidence, "high");
});

test("extractClinicalInferences maps Arabic, Roman, and S-code Couinaud segments", () => {
  assert.equal(extractClinicalInferences("lesion in segment 6").recommendedSegment, "Segment VI");
  assert.equal(extractClinicalInferences("seg VI hyperechoic nodule").recommendedSegment, "Segment VI");
  assert.equal(extractClinicalInferences("S6 solitary mass").recommendedSegment, "Segment VI");
  assert.equal(extractClinicalInferences("right lobe segment VI lesion").recommendedSegment, "Segment VI");
  assert.equal(extractClinicalInferences("lesion in segment IVa").recommendedSegment, "Segment IVa");
  assert.equal(extractClinicalInferences("left lateral segment").recommendedSegment, "Segment II");
  assert.equal(parseSegmentFromText("Focal lesion in Segment VIII"), "liver.segment.8");
  assert.equal(parseSegmentFromText("S6"), "liver.segment.6");
});

test("extractClinicalInferences maps fatty liver grades to diffuse notes", () => {
  const grade1 = extractClinicalInferences("hepatic steatosis grade 1");
  assert.equal(grade1.recommendedSegment, "Diffuse");
  assert.equal(grade1.recommendedImagingNote, "Grade I Diffuse Fatty Infiltration");
  assert.equal(grade1.inferenceConfidence, "high");

  const grade2 = extractClinicalInferences("Grade II fatty liver");
  assert.equal(grade2.recommendedImagingNote, "Grade II Diffuse Fatty Infiltration");

  const grade3 = extractClinicalInferences("severe fatty infiltration");
  assert.equal(grade3.recommendedImagingNote, "Grade III Diffuse Fatty Infiltration");
});

test("extractClinicalInferences combines focal lesion type with Couinaud segment", () => {
  const lesion = extractClinicalInferences("solitary mass in Segment VI");
  assert.equal(lesion.recommendedSegment, "Segment VI");
  assert.equal(lesion.recommendedImagingNote, "Solitary mass in Segment VI");
  assert.equal(lesion.inferenceConfidence, "high");

  const cyst = extractClinicalInferences("cyst in seg VII");
  assert.equal(cyst.recommendedSegment, "Segment VII");
  assert.equal(cyst.recommendedImagingNote, "Cyst in Segment VII");
});

test("extractClinicalInferences maps biliary phrasing and defaults when imaging is normal", () => {
  const biliary = extractClinicalInferences("biliary dilation with cholelithiasis and sludge in the common bile duct");
  assert.equal(biliary.recommendedSegment, "Diffuse");
  assert.equal(biliary.recommendedImagingNote, "Biliary dilation / Gallbladder finding");
  assert.equal(biliary.inferenceConfidence, "medium");

  const normal = extractClinicalInferences("ALT is 22 U/L AST 30 U/L");
  assert.equal(normal.recommendedSegment, "Diffuse");
  assert.equal(normal.recommendedImagingNote, "Normal ultrasound presentation / No focal lesion noted");
  assert.equal(normal.inferenceConfidence, "low");
});

test("auditRawReport string overload returns inference fields for Segment VI lesion", () => {
  const report = auditRawReport("Focal lesion detected in Segment VI. ALT 140 U/L");
  assert.equal(report.recommendedSegment, "Segment VI");
  assert.match(report.recommendedImagingNote, /Focal lesion in Segment VI/);
  assert.equal(report.inferenceConfidence, "high");
  assert.ok(report.imagingFindings.some((finding) => finding.localizedSegment === "liver.segment.6"));
});

test("clinical visual reaction highlights Segment VI focal findings", async () => {
  const { anatomyPinLabel, visualLayerBanner, resolveClinicalFocus, formatLabPill, pickClinicalTintHex } = await import("../app/lib/clinical-visual-reaction.ts");
  const report = auditRawReport("Focal lesion detected in Segment VI. ALT 140 U/L");
  const effects = mapFindingsToVisualEffects(report);
  assert.equal(anatomyPinLabel(effects), "Segment VI: Focal Finding");
  assert.match(visualLayerBanner(effects), /Diffuse Parenchymal Stress/);
  assert.match(visualLayerBanner(effects), /Segment VI Target/);
  const focus = resolveClinicalFocus(effects);
  assert.equal(focus?.semanticId, "liver.segment.6");
  assert.ok(focus?.camera.position);
  assert.equal(pickClinicalTintHex(effects), "#EF4444");
  assert.equal(formatLabPill("ALT", 74.3, "U/L", "elevated"), "ALT: 74.3 U/L (Elevated)");
  assert.equal(formatLabPill("GGT", 38.62, "U/L", "normal"), "GGT: 38.62 U/L");
});

test("summarizeExtractionOutcome explains missing labs when OCR text has no LFT matches", async () => {
  const { summarizeExtractionOutcome } = await import("../app/lib/report-auditor.ts");
  const report = auditRawReport({
    source: "image_ocr",
    uploadStatus: "processing",
    records: [{
      id: "ocr-1",
      fileName: "report.jpg",
      fileType: "image/jpeg",
      uploadTimestamp: new Date().toISOString(),
      rawText: "Patient name John Doe. Department of Radiology. No acute findings.",
      confidenceScore: 0.42,
    }],
  });
  const summary = summarizeExtractionOutcome(report);
  assert.equal(summary.level, "none");
  assert.match(summary.headline, /no lab values/i);
  assert.ok(summary.reasons.some((reason) => /no liver function test labels/i.test(reason)));
});

test("formatExtractionStatusMessage avoids false success copy when labs are empty", async () => {
  const { formatExtractionStatusMessage } = await import("../app/lib/report-auditor.ts");
  const report = auditRawReport("Patient visit summary without laboratory results.");
  const message = formatExtractionStatusMessage(report);
  assert.doesNotMatch(message, /auto-filled below/i);
  assert.match(message, /no lab values/i);
});

test("clinical visual reaction labels diffuse steatosis in amber", async () => {
  const { anatomyPinLabel, pickClinicalTintHex, resolveClinicalFocus } = await import("../app/lib/clinical-visual-reaction.ts");
  const report = auditRawReport("Grade 2 fatty liver");
  const effects = mapFindingsToVisualEffects(report);
  assert.equal(anatomyPinLabel(effects), "Diffuse Steatosis Pattern");
  assert.equal(pickClinicalTintHex(effects), "#F59E0B");
  assert.equal(resolveClinicalFocus(effects)?.semanticId, "liver.parenchyma");
});
