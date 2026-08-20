const PDF_RENDER_SCALE = 2.5;
const MIN_EMBEDDED_TEXT_CHARS = 30;

type PdfJsModule = typeof import("pdfjs-dist");

let pdfWorkerConfigured = false;

async function getPdfJs(): Promise<PdfJsModule> {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfWorkerConfigured && typeof window !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc =
      `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
    pdfWorkerConfigured = true;
  }
  return pdfjs;
}

async function loadPdfDocument(file: File) {
  const pdfjs = await getPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  return pdfjs.getDocument({ data: arrayBuffer }).promise;
}

/** Extract embedded/selectable text from a PDF (empty for scanned image-only PDFs). */
export async function extractPdfEmbeddedText(file: File): Promise<string> {
  const pdf = await loadPdfDocument(file);
  const parts: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .trim();
    if (pageText) parts.push(pageText);
  }

  return parts.join("\n").trim();
}

export function shouldRasterizePdf(embeddedText: string): boolean {
  return embeddedText.replace(/\s+/g, "").length < MIN_EMBEDDED_TEXT_CHARS;
}

/** Rasterize every PDF page to a high-resolution PNG data URL. */
export async function renderPdfPagesToImages(
  file: File,
  onProgress?: (page: number, total: number) => void,
  scale = PDF_RENDER_SCALE,
): Promise<string[]> {
  const pdf = await loadPdfDocument(file);
  const images: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    onProgress?.(pageNum, pdf.numPages);
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    await page.render({ canvasContext: ctx, viewport }).promise;
    images.push(canvas.toDataURL("image/png"));
  }

  return images;
}
