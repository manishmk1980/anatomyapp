"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Upload } from "lucide-react";
import { auditRawReport, formatExtractionStatusMessage, summarizeExtractionOutcome } from "../../lib/report-auditor";
import { mapFindingsToVisualEffects } from "../../lib/clinical-rules-engine";
import { fileToDataUrl } from "../../lib/ocr-preprocessor";
import { runMultiPassOcr } from "../../lib/ocr-runner";
import {
  extractPdfEmbeddedText,
  renderPdfPagesToImages,
  shouldRasterizePdf,
} from "../../lib/pdf-rasterizer";
import type { AuditedClinicalReport, ClinicalVisualEffect, RawIngestionInput, RawRecord } from "../../lib/types/clinical-report";
import { ReportAuditPanel } from "./ReportAuditPanel";

type Props = {
  open: boolean;
  onClose: () => void;
  onApplyEffects: (effects: ClinicalVisualEffect[], report: AuditedClinicalReport) => void;
  onRevealReportTab?: () => void;
  savedReport?: AuditedClinicalReport | null;
};

type UploadPreview = {
  id: string;
  fileName: string;
  fileType: string;
  url: string;
};

const EMPTY_INPUT: RawIngestionInput = { source: "manual", uploadStatus: "idle", records: [] };

const INPUT_CLASS =
  "w-full bg-white border border-stone-300 rounded-lg px-3 py-2 text-sm text-stone-900 font-sans focus:outline-none focus:ring-2 focus:ring-amber-700/20 focus:border-amber-700 placeholder:text-stone-400 transition-all";

const LABEL_CLASS = "block font-sans text-xs font-semibold text-stone-700 uppercase tracking-wider mb-1.5";

const PRIMARY_BTN = "clinical-report-primary-btn";
const SECONDARY_BTN = "clinical-report-secondary-btn";

const TABS = [
  ["file", "File Upload"],
  ["text", "Text Paste"],
  ["manual", "Manual Form"],
] as const;

export function ReportUploadModal({
  open,
  onClose,
  onApplyEffects,
  onRevealReportTab,
  savedReport = null,
}: Props) {
  const [tab, setTab] = useState<"file" | "text" | "manual">("file");
  const [rawInput, setRawInput] = useState<RawIngestionInput>(EMPTY_INPUT);
  const [textInput, setTextInput] = useState("");
  const [manualAlt, setManualAlt] = useState("");
  const [manualAst, setManualAst] = useState("");
  const [manualTotalBilirubin, setManualTotalBilirubin] = useState("");
  const [manualAlp, setManualAlp] = useState("");
  const [manualGgt, setManualGgt] = useState("");
  const [manualAlbumin, setManualAlbumin] = useState("");
  const [manualSegment, setManualSegment] = useState("Segment VI (Right Posterior Inferior)");
  const [manualImpression, setManualImpression] = useState("");
  const [audited, setAudited] = useState<AuditedClinicalReport | null>(null);
  const [auditNonce, setAuditNonce] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isExtractingOcr, setIsExtractingOcr] = useState(false);
  const [ocrMessage, setOcrMessage] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadPreviews, setUploadPreviews] = useState<UploadPreview[]>([]);
  const [expandedPreview, setExpandedPreview] = useState<UploadPreview | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canAudit = useMemo(
    () =>
      rawInput.records.length > 0
      || textInput.trim().length > 0
      || manualAlt.trim().length > 0
      || manualAst.trim().length > 0
      || manualTotalBilirubin.trim().length > 0
      || manualAlp.trim().length > 0
      || manualGgt.trim().length > 0
      || manualAlbumin.trim().length > 0
      || manualImpression.trim().length > 0,
    [
      rawInput.records.length,
      textInput,
      manualAlt,
      manualAst,
      manualTotalBilirubin,
      manualAlp,
      manualGgt,
      manualAlbumin,
      manualImpression,
    ],
  );

  const revokePreviewUrls = (entries: UploadPreview[]) => {
    entries.forEach((entry) => URL.revokeObjectURL(entry.url));
  };

  useEffect(() => {
    return () => {
      revokePreviewUrls(uploadPreviews);
    };
  }, [uploadPreviews]);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !savedReport) return;
    queueMicrotask(() => {
      setAudited((current) => current ?? savedReport);
    });
  }, [open, savedReport]);

  const buildInput = (): RawIngestionInput => {
    if (tab === "text") {
      return {
        source: "text_pdf",
        uploadStatus: "processing",
        records: [{
          id: "txt-1",
          fileName: "pasted.txt",
          fileType: "text/plain",
          uploadTimestamp: new Date().toISOString(),
          rawText: textInput,
          confidenceScore: 0.82,
        }],
      };
    }
    if (tab === "manual") {
      const rawText = [
        `ALT: ${manualAlt || "0"} U/L`,
        `AST: ${manualAst || "0"} U/L`,
        `Total Bilirubin: ${manualTotalBilirubin || "0"} mg/dL`,
        `ALP: ${manualAlp || "0"} U/L`,
        `GGT: ${manualGgt || "0"} U/L`,
        `Albumin: ${manualAlbumin || "0"} g/dL`,
        `Couinaud Segment: ${manualSegment || "None / Diffuse"}`,
        `Finding Clinical Impression: ${manualImpression || "Not provided"}`,
      ].join(", ");
      return {
        source: "manual",
        uploadStatus: "processing",
        records: [{
          id: "manual-1",
          fileName: "manual-entry",
          fileType: "manual",
          uploadTimestamp: new Date().toISOString(),
          rawText,
          confidenceScore: 0.9,
        }],
      };
    }
    return rawInput;
  };

  const applyAuditResult = (result: AuditedClinicalReport) => {
    setAudited(result);
    setAuditNonce((current) => current + 1);
  };

  const buildAndAudit = () => {
    setAudited(null);
    setIsProcessing(true);
    window.setTimeout(() => {
      const result = auditRawReport(buildInput());
      applyAuditResult(result);
      setOcrMessage(formatExtractionStatusMessage(result));
      setIsProcessing(false);
    }, 480);
  };

  const isPdfFile = (file: File) =>
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

  const isImageFile = (file: File) =>
    file.type.startsWith("image/")
    || /\.(png|jpe?g|webp|bmp|gif|tiff?)$/i.test(file.name);

  const onFilePick = async (files: FileList | null) => {
    if (!files?.length) return;

    setIsExtractingOcr(true);
    setOcrMessage("Preparing OCR extraction...");
    setAudited(null);

    const picked = Array.from(files);
    const previews: UploadPreview[] = picked.map((file, index) => ({
      id: `preview-${index}-${file.name}`,
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
      url: URL.createObjectURL(file),
    }));
    revokePreviewUrls(uploadPreviews);
    setUploadPreviews(previews);

    type OcrWorker = {
      recognize: (image: string) => Promise<{ data: { text: string; confidence: number } }>;
      terminate: () => Promise<unknown>;
    };

    let ocrWorker: OcrWorker | null = null;
    try {
      const tesseract = await import("tesseract.js");
      const worker = await tesseract.createWorker("eng", tesseract.OEM.LSTM_ONLY, {
        logger: (message) => {
          if (message.status === "recognizing text") {
            const pct = Math.round(message.progress * 100);
            setOcrMessage(`Running handwriting & text OCR (${pct}%)...`);
          }
        },
      });
      await worker.setParameters({
        tessedit_pageseg_mode: tesseract.PSM.AUTO,
        user_defined_dpi: "300",
      });
      ocrWorker = worker;
    } catch {
      ocrWorker = null;
    }

    const records: RawRecord[] = picked.map((file, index) => ({
      id: `file-${index}-${file.name}`,
      fileName: file.name,
      fileType: file.type || "application/octet-stream",
      uploadTimestamp: new Date().toISOString(),
      rawText: "",
      confidenceScore: 0.42,
    }));

    const runOcrOnImage = async (imageDataUrl: string): Promise<{ text: string; confidence: number }> => {
      if (!ocrWorker) return { text: "", confidence: 0 };
      const best = await runMultiPassOcr(
        imageDataUrl,
        (image) => ocrWorker!.recognize(image),
        setOcrMessage,
      );
      return { text: best.text, confidence: best.confidence || 45 };
    };

    try {
      for (let index = 0; index < picked.length; index += 1) {
        const file = picked[index];
        setOcrMessage(`Extracting text from ${file.name} (${index + 1}/${picked.length})...`);

        if (file.type.startsWith("text/")) {
          const text = await file.text();
          records[index].rawText = text;
          records[index].confidenceScore = text.trim().length > 0 ? 0.95 : 0.3;
          continue;
        }

        if (isPdfFile(file)) {
          try {
            setOcrMessage(`Reading embedded PDF text from ${file.name}...`);
            const embeddedText = await extractPdfEmbeddedText(file);

            if (!shouldRasterizePdf(embeddedText)) {
              records[index].rawText = embeddedText;
              records[index].confidenceScore = 0.88;
              continue;
            }

            if (!ocrWorker) {
              records[index].rawText = embeddedText;
              records[index].confidenceScore = embeddedText.trim().length > 0 ? 0.55 : 0.25;
              continue;
            }

            const pageImages = await renderPdfPagesToImages(file, (page, total) => {
              setOcrMessage(`Rendering PDF page ${page} of ${total}...`);
            });

            const pageTexts: string[] = [];
            let totalConfidence = 0;
            for (let pageIndex = 0; pageIndex < pageImages.length; pageIndex += 1) {
              setOcrMessage(`OCR on PDF page ${pageIndex + 1} of ${pageImages.length}...`);
              const { text, confidence } = await runOcrOnImage(pageImages[pageIndex]);
              if (text) pageTexts.push(text);
              totalConfidence += confidence;
            }

            const combined = [embeddedText, ...pageTexts].filter(Boolean).join("\n\n").trim();
            records[index].rawText = combined;
            records[index].confidenceScore = pageImages.length
              ? Math.max(0.35, Math.min(0.95, (totalConfidence / pageImages.length) / 100))
              : 0.3;
          } catch {
            records[index].rawText = "";
            records[index].confidenceScore = 0.2;
          }
          continue;
        }

        if (isImageFile(file) && ocrWorker) {
          try {
            const dataUrl = await fileToDataUrl(file);
            const { text, confidence } = await runOcrOnImage(dataUrl);
            records[index].rawText = text;
            records[index].confidenceScore = Math.max(0.35, Math.min(0.98, confidence / 100));
          } catch {
            records[index].rawText = "";
            records[index].confidenceScore = 0.2;
          }
          continue;
        }

        records[index].rawText = "";
        records[index].confidenceScore = 0.3;
      }
    } finally {
      if (ocrWorker) {
        await ocrWorker.terminate();
      }
    }

    const hasExtractedText = records.some((record) => record.rawText.trim().length > 0);
    const nextInput: RawIngestionInput = { source: "image_ocr", uploadStatus: "processing", records };
    setRawInput(nextInput);
    setIsExtractingOcr(false);

    if (hasExtractedText) {
      const result = auditRawReport(nextInput);
      applyAuditResult(result);
      setOcrMessage(formatExtractionStatusMessage(result));
    } else {
      setOcrMessage("No readable text detected. Try a clearer image or enter values manually.");
    }
  };

  const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    onFilePick(event.dataTransfer.files);
  };

  if (!open) return null;

  return createPortal(
    <div
      className="clinical-report-modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="clinical-report-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="clinical-report-upload-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="clinical-report-modal-header">
          <h2 id="clinical-report-upload-title" className="clinical-report-modal-title">
            Clinical Report Upload
          </h2>
          <button
            type="button"
            className={SECONDARY_BTN}
            onClick={onClose}
            aria-label="Close"
          >
            Close
          </button>
        </header>

        <div className="clinical-report-modal-body">
          <div
            className="clinical-report-tabs"
            role="tablist"
            aria-label="Ingestion methods"
          >
            {TABS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={tab === id ? "clinical-report-tab active" : "clinical-report-tab"}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "file" && (
            <section role="tabpanel" aria-label="File Upload">
              <input
                ref={fileInputRef}
                id="clinical-files"
                type="file"
                multiple
                accept=".pdf,image/*"
                className="sr-only"
                onChange={(event) => onFilePick(event.target.files)}
              />
              <div
                role="button"
                tabIndex={0}
                className={`clinical-report-dropzone${isDragOver ? " is-drag-over" : ""}`}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={onDrop}
              >
                <Upload className="clinical-report-dropzone-icon" aria-hidden />
                <p className="clinical-report-dropzone-text">Drop PDF or image files here, or click to browse</p>
                <p className="clinical-report-dropzone-hint">Supports PDF, PNG, JPG — multiple files allowed</p>
              </div>
              {uploadPreviews.length > 0 && (
                <div className="clinical-report-preview-list">
                  {uploadPreviews.map((preview, index) => (
                    <div key={preview.id} className="clinical-report-preview-item">
                      <div className="clinical-report-preview-copy">
                        {isImageFile({ name: preview.fileName, type: preview.fileType } as File) ? (
                          // Blob URLs from local uploads cannot be optimized by next/image.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={preview.url}
                            alt={preview.fileName}
                            className="clinical-report-preview-thumb"
                          />
                        ) : (
                          <div className="clinical-report-preview-pdf">PDF</div>
                        )}
                        <div>
                          <p className="clinical-report-preview-name">{preview.fileName}</p>
                          <p className="clinical-report-preview-status">
                            {rawInput.records[index]?.rawText?.trim().length ? "Text detected" : "No text extracted yet"}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={SECONDARY_BTN}
                        onClick={() => setExpandedPreview(preview)}
                      >
                        Expand
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {(isExtractingOcr || ocrMessage) && (
                <p
                  className={`clinical-report-status${
                    audited && summarizeExtractionOutcome(audited).level === "none" ? " is-warning" : ""
                  }`}
                  role="status"
                >
                  {ocrMessage}
                </p>
              )}
            </section>
          )}

          {tab === "text" && (
            <section role="tabpanel" aria-label="Text Paste">
              <label htmlFor="report-text" className={LABEL_CLASS}>Paste report text</label>
              <textarea
                id="report-text"
                className={`${INPUT_CLASS} mt-0 h-36 w-full`}
                value={textInput}
                onChange={(event) => setTextInput(event.target.value)}
                placeholder="Paste liver function test results or imaging notes..."
                aria-describedby="report-template"
              />
              <p id="report-template" className="mt-1 text-xs text-stone-500">
                Sample: ALT is 140, Bilirubin 2.5 mg/dL, lesion in Segment VI.
              </p>
            </section>
          )}

          {tab === "manual" && (
            <section role="tabpanel" aria-label="Manual Form" className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <label htmlFor="manual-alt" className={LABEL_CLASS}>ALT (Alanine Aminotransferase)</label>
                  <input
                    id="manual-alt"
                    type="number"
                    className={INPUT_CLASS}
                    value={manualAlt}
                    onChange={(event) => setManualAlt(event.target.value)}
                    placeholder="e.g. 450"
                  />
                  <p className="mt-1 font-sans text-xs text-stone-500">U/L</p>
                </div>
                <div>
                  <label htmlFor="manual-ast" className={LABEL_CLASS}>AST (Aspartate Aminotransferase)</label>
                  <input
                    id="manual-ast"
                    type="number"
                    className={INPUT_CLASS}
                    value={manualAst}
                    onChange={(event) => setManualAst(event.target.value)}
                    placeholder="e.g. 380"
                  />
                  <p className="mt-1 font-sans text-xs text-stone-500">U/L</p>
                </div>
                <div>
                  <label htmlFor="manual-total-bilirubin" className={LABEL_CLASS}>Total Bilirubin</label>
                  <input
                    id="manual-total-bilirubin"
                    type="number"
                    step="0.1"
                    className={INPUT_CLASS}
                    value={manualTotalBilirubin}
                    onChange={(event) => setManualTotalBilirubin(event.target.value)}
                    placeholder="e.g. 3.2"
                  />
                  <p className="mt-1 font-sans text-xs text-stone-500">mg/dL</p>
                </div>
                <div>
                  <label htmlFor="manual-alp" className={LABEL_CLASS}>ALP (Alkaline Phosphatase)</label>
                  <input
                    id="manual-alp"
                    type="number"
                    className={INPUT_CLASS}
                    value={manualAlp}
                    onChange={(event) => setManualAlp(event.target.value)}
                    placeholder="e.g. 210"
                  />
                  <p className="mt-1 font-sans text-xs text-stone-500">U/L</p>
                </div>
                <div>
                  <label htmlFor="manual-ggt" className={LABEL_CLASS}>GGT (Gamma-Glutamyl Transferase)</label>
                  <input
                    id="manual-ggt"
                    type="number"
                    className={INPUT_CLASS}
                    value={manualGgt}
                    onChange={(event) => setManualGgt(event.target.value)}
                    placeholder="e.g. 115"
                  />
                  <p className="mt-1 font-sans text-xs text-stone-500">U/L</p>
                </div>
                <div>
                  <label htmlFor="manual-albumin" className={LABEL_CLASS}>Albumin</label>
                  <input
                    id="manual-albumin"
                    type="number"
                    step="0.1"
                    className={INPUT_CLASS}
                    value={manualAlbumin}
                    onChange={(event) => setManualAlbumin(event.target.value)}
                    placeholder="e.g. 3.8"
                  />
                  <p className="mt-1 font-sans text-xs text-stone-500">g/dL</p>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <label htmlFor="manual-segment" className={LABEL_CLASS}>Couinaud Liver Segment</label>
                  <select
                    id="manual-segment"
                    className={INPUT_CLASS}
                    value={manualSegment}
                    onChange={(event) => setManualSegment(event.target.value)}
                  >
                    <option>None / Diffuse</option>
                    <option>Segment I (Caudate)</option>
                    <option>Segment II (Left Lateral Superior)</option>
                    <option>Segment III (Left Lateral Inferior)</option>
                    <option>Segment IVa (Left Medial Superior)</option>
                    <option>Segment IVb (Left Medial Inferior)</option>
                    <option>Segment V (Right Anterior Inferior)</option>
                    <option>Segment VI (Right Posterior Inferior)</option>
                    <option>Segment VII (Right Posterior Superior)</option>
                    <option>Segment VIII (Right Anterior Superior)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="manual-impression" className={LABEL_CLASS}>Finding Clinical Impression</label>
                  <textarea
                    id="manual-impression"
                    className={`${INPUT_CLASS} min-h-32`}
                    value={manualImpression}
                    onChange={(event) => setManualImpression(event.target.value)}
                    placeholder="e.g., Diffuse fatty infiltration with a focal hyper-echic lesion in segment 6."
                  />
                </div>
              </div>
            </section>
          )}

          <div className="clinical-report-actions">
            <button
              type="button"
              disabled={!canAudit || isProcessing}
              className={PRIMARY_BTN}
              onClick={buildAndAudit}
            >
              Extract &amp; Audit
            </button>
          </div>

          {isProcessing && (
            <div className="clinical-report-processing" role="status" aria-live="polite">
              <span className="clinical-report-processing-dot" />
              <p className="clinical-report-processing-text">
                Extracting values &amp; comparing against LFT reference ranges...
              </p>
            </div>
          )}

          {audited && !isProcessing && (
            <div className="mt-5">
              <ReportAuditPanel
                key={auditNonce}
                report={audited}
                onChange={setAudited}
                onRevealReportTab={onRevealReportTab}
                onApply={(next) => {
                  setAudited(next);
                  onRevealReportTab?.();
                  onApplyEffects(mapFindingsToVisualEffects(next), next);
                  onClose();
                }}
              />
            </div>
          )}
        </div>
      </div>
      {expandedPreview && (
        <div
          className="clinical-report-preview-backdrop"
          role="presentation"
          onClick={() => setExpandedPreview(null)}
        >
          <div
            className="clinical-report-preview-dialog"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="clinical-report-preview-dialog-header">
              <p className="clinical-report-preview-dialog-title">{expandedPreview.fileName}</p>
              <button
                type="button"
                className={SECONDARY_BTN}
                onClick={() => setExpandedPreview(null)}
              >
                Close
              </button>
            </div>
            <div className="clinical-report-preview-dialog-body">
              {isImageFile({ name: expandedPreview.fileName, type: expandedPreview.fileType } as File) ? (
                // Blob URLs from local uploads cannot be optimized by next/image.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={expandedPreview.url} alt={expandedPreview.fileName} className="clinical-report-preview-image" />
              ) : (
                <iframe src={expandedPreview.url} title={expandedPreview.fileName} className="clinical-report-preview-frame" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
