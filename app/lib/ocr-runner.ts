import { auditRawReport } from "./report-auditor";
import { enhanceImageForOcr, preprocessImageForOcr, upscaleImageForOcr } from "./ocr-preprocessor";

export type OcrPassResult = {
  text: string;
  confidence: number;
  pass: string;
};

function scoreOcrCandidate(result: OcrPassResult): number {
  const text = result.text.trim();
  if (!text) return 0;

  const labHits = (text.match(/\b(ALT|AST|ALP|GGT|SGPT|SGOT|BILIRUBIN|ALBUMIN|INR)\b/gi) ?? []).length;
  const numericHits = (text.match(/\b\d{1,4}(?:\.\d+)?\b/g) ?? []).length;
  const auditLabs = auditRawReport({
    source: "image_ocr",
    uploadStatus: "processing",
    records: [{
      id: "score",
      fileName: "score",
      fileType: "image",
      uploadTimestamp: new Date().toISOString(),
      rawText: text,
      confidenceScore: result.confidence / 100,
    }],
  }).labs.length;

  return (
    result.confidence * 0.35
    + text.length * 0.08
    + labHits * 18
    + numericHits * 4
    + auditLabs * 40
  );
}

export function pickBestOcrResult(candidates: OcrPassResult[]): OcrPassResult {
  const ranked = [...candidates].sort((a, b) => scoreOcrCandidate(b) - scoreOcrCandidate(a));
  return ranked[0] ?? { text: "", confidence: 0, pass: "none" };
}

type RecognizeFn = (image: string) => Promise<{ data: { text: string; confidence: number } }>;

export async function runMultiPassOcr(
  imageDataUrl: string,
  recognize: RecognizeFn,
  onStatus?: (message: string) => void,
): Promise<OcrPassResult> {
  onStatus?.("Cleaning and enhancing image contrast...");
  const [enhanced, binarized, upscaled] = await Promise.all([
    enhanceImageForOcr(imageDataUrl),
    preprocessImageForOcr(imageDataUrl),
    upscaleImageForOcr(imageDataUrl),
  ]);

  const passes: Array<{ pass: string; image: string }> = [
    { pass: "enhanced", image: enhanced },
    { pass: "binarized", image: binarized },
    { pass: "upscaled", image: upscaled },
    { pass: "original", image: imageDataUrl },
  ];

  const results: OcrPassResult[] = [];
  for (let index = 0; index < passes.length; index += 1) {
    const entry = passes[index];
    onStatus?.(`Running handwriting & text OCR — pass ${index + 1} of ${passes.length}...`);
    const result = await recognize(entry.image);
    results.push({
      text: result.data.text?.trim() ?? "",
      confidence: result.data.confidence || 0,
      pass: entry.pass,
    });
  }

  return pickBestOcrResult(results);
}
