const MIN_OCR_WIDTH = 1800;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image for OCR preprocessing"));
    img.src = src;
  });
}

function toGrayscale(data: Uint8ClampedArray): Uint8Array {
  const gray = new Uint8Array(data.length / 4);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    gray[i / 4] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return gray;
}

function meanGray(gray: Uint8Array): number {
  if (!gray.length) return 128;
  let sum = 0;
  for (const value of gray) sum += value;
  return sum / gray.length;
}

function contrastStretch(gray: Uint8Array): Uint8Array {
  let min = 255;
  let max = 0;
  for (const value of gray) {
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const range = max - min;
  if (range < 16) return gray;

  const output = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i += 1) {
    output[i] = Math.round(((gray[i] - min) / range) * 255);
  }
  return output;
}

function applyGamma(gray: Uint8Array, gamma: number): Uint8Array {
  const output = new Uint8Array(gray.length);
  const invGamma = 1 / gamma;
  for (let i = 0; i < gray.length; i += 1) {
    output[i] = Math.round(255 * (gray[i] / 255) ** invGamma);
  }
  return output;
}

function otsuThreshold(gray: Uint8Array): number {
  const histogram = new Array<number>(256).fill(0);
  for (const value of gray) histogram[value] += 1;

  const total = gray.length;
  let sum = 0;
  for (let i = 0; i < 256; i += 1) sum += i * histogram[i];

  let sumB = 0;
  let weightB = 0;
  let maxVariance = 0;
  let threshold = 128;

  for (let i = 0; i < 256; i += 1) {
    weightB += histogram[i];
    if (weightB === 0) continue;
    const weightF = total - weightB;
    if (weightF === 0) break;

    sumB += i * histogram[i];
    const meanB = sumB / weightB;
    const meanF = (sum - sumB) / weightF;
    const variance = weightB * weightF * (meanB - meanF) ** 2;
    if (variance > maxVariance) {
      maxVariance = variance;
      threshold = i;
    }
  }

  return threshold;
}

function applyAdaptiveThreshold(
  imageData: ImageData,
  gray: Uint8Array,
  width: number,
  height: number,
  blockSize = 31,
  constant = 8,
): void {
  const { data } = imageData;
  const half = Math.floor(blockSize / 2);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      let count = 0;
      for (let dy = -half; dy <= half; dy += 1) {
        for (let dx = -half; dx <= half; dx += 1) {
          const ny = Math.min(height - 1, Math.max(0, y + dy));
          const nx = Math.min(width - 1, Math.max(0, x + dx));
          sum += gray[ny * width + nx];
          count += 1;
        }
      }
      const localMean = sum / count;
      const idx = y * width + x;
      const value = gray[idx] < localMean - constant ? 0 : 255;
      const offset = idx * 4;
      data[offset] = value;
      data[offset + 1] = value;
      data[offset + 2] = value;
      data[offset + 3] = 255;
    }
  }
}

function writeGrayscale(imageData: ImageData, gray: Uint8Array): void {
  const { data } = imageData;
  for (let i = 0; i < gray.length; i += 1) {
    const offset = i * 4;
    const value = gray[i];
    data[offset] = value;
    data[offset + 1] = value;
    data[offset + 2] = value;
    data[offset + 3] = 255;
  }
}

function applyBinarization(imageData: ImageData, gray: Uint8Array, threshold: number): void {
  const { data } = imageData;
  for (let i = 0; i < gray.length; i += 1) {
    const offset = i * 4;
    const value = gray[i] > threshold ? 255 : 0;
    data[offset] = value;
    data[offset + 1] = value;
    data[offset + 2] = value;
    data[offset + 3] = 255;
  }
}

function applyMedianDenoise(gray: Uint8Array, width: number, height: number): Uint8Array {
  const output = new Uint8Array(gray.length);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const neighbors: number[] = [];
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          neighbors.push(gray[(y + dy) * width + (x + dx)]);
        }
      }
      neighbors.sort((a, b) => a - b);
      output[y * width + x] = neighbors[4];
    }
  }
  return output;
}

function applySharpen(imageData: ImageData, width: number, height: number): void {
  const { data } = imageData;
  const copy = new Uint8ClampedArray(data);
  const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      let sum = 0;
      let ki = 0;
      for (let ky = -1; ky <= 1; ky += 1) {
        for (let kx = -1; kx <= 1; kx += 1) {
          const pixel = copy[((y + ky) * width + (x + kx)) * 4];
          sum += pixel * kernel[ki];
          ki += 1;
        }
      }
      const clamped = Math.max(0, Math.min(255, sum));
      const offset = (y * width + x) * 4;
      data[offset] = clamped;
      data[offset + 1] = clamped;
      data[offset + 2] = clamped;
    }
  }
}

function drawToCanvas(img: HTMLImageElement, scale = 1): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const targetWidth = Math.max(MIN_OCR_WIDTH, Math.round(img.width * scale));
  const ratio = targetWidth / img.width;
  canvas.width = targetWidth;
  canvas.height = Math.round(img.height * ratio);

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.filter = "contrast(1.15) brightness(1.05)";
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function canvasToDataUrl(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/png");
}

function prepareGrayPixels(canvas: HTMLCanvasElement): {
  imageData: ImageData;
  gray: Uint8Array;
  width: number;
  height: number;
} {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas context unavailable");
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let gray = toGrayscale(imageData.data);
  gray = contrastStretch(gray);
  if (meanGray(gray) < 95) gray = applyGamma(gray, 0.72);
  return { imageData, gray, width: canvas.width, height: canvas.height };
}

/** High-contrast grayscale for camera photos with uneven lighting. */
export async function enhanceImageForOcr(imageDataUrl: string): Promise<string> {
  const img = await loadImage(imageDataUrl);
  const canvas = drawToCanvas(img);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return imageDataUrl;

  const { imageData, gray } = prepareGrayPixels(canvas);
  writeGrayscale(imageData, gray);
  applySharpen(imageData, canvas.width, canvas.height);
  ctx.putImageData(imageData, 0, 0);
  return canvasToDataUrl(canvas);
}

/** Binarized pipeline for scanned documents and printed reports. */
export async function preprocessImageForOcr(imageDataUrl: string): Promise<string> {
  const img = await loadImage(imageDataUrl);
  const canvas = drawToCanvas(img);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return imageDataUrl;

  const { imageData, gray, width, height } = prepareGrayPixels(canvas);
  const denoised = applyMedianDenoise(gray, width, height);
  const avg = meanGray(denoised);

  if (avg < 110) {
    applyAdaptiveThreshold(imageData, denoised, width, height);
  } else {
    applyBinarization(imageData, denoised, otsuThreshold(denoised));
  }

  applySharpen(imageData, width, height);
  ctx.putImageData(imageData, 0, 0);
  return canvasToDataUrl(canvas);
}

/** Upscaled original for fallback OCR when preprocessing over-corrects. */
export async function upscaleImageForOcr(imageDataUrl: string): Promise<string> {
  const img = await loadImage(imageDataUrl);
  return canvasToDataUrl(drawToCanvas(img));
}

/** Convert a File/Blob image to a data URL for preprocessing. */
export async function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}
