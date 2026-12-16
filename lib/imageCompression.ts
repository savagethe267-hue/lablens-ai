"use client";

export interface PreparedUploadFile {
  fileBase64: string;
  images: string[];
  extractedText?: string;
  mimeType: string;
  originalBytes: number;
  preparedBytes: number;
  pageCount: number;
  label: string;
}

const MAX_IMAGE_DIMENSION = 1400;
const INITIAL_JPEG_QUALITY = 0.8;
const MAX_IMAGE_TARGET_BYTES = 395 * 1024;
const MAX_PDF_BYTES = 5 * 1024 * 1024;
const MAX_PDF_PAGES = 2;

function stripPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(",");
  return idx !== -1 ? dataUrl.slice(idx + 1).trim() : dataUrl.trim();
}

function estimateDecodedBytes(base64: string): number {
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Unable to read selected file."));
    };
    reader.onerror = () => reject(new Error("Failed to read file from device."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error("Could not decode image file. Try JPG, PNG, or WEBP."));
    img.src = src;
  });
}

function compressCanvasToJpegBase64(
  canvas: HTMLCanvasElement,
  targetLimitBytes = MAX_IMAGE_TARGET_BYTES
): string {
  let clean = stripPrefix(canvas.toDataURL("image/jpeg", INITIAL_JPEG_QUALITY));
  let bytes = estimateDecodedBytes(clean);

  for (const quality of [0.7, 0.6, 0.5]) {
    if (bytes <= targetLimitBytes) break;
    clean = stripPrefix(canvas.toDataURL("image/jpeg", quality));
    bytes = estimateDecodedBytes(clean);
  }
  return clean;
}

function renderCompressedJpeg(
  img: HTMLImageElement,
  maxDim: number,
  quality: number
): string {
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  const largest = Math.max(width, height);
  if (largest > maxDim && largest > 0) {
    const ratio = maxDim / largest;
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser canvas is unavailable for image compression.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  return stripPrefix(canvas.toDataURL("image/jpeg", quality));
}

async function renderPdfPagesToJpeg(file: File): Promise<{
  images: string[];
  extractedText: string;
}> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const pagesToRender = Math.min(MAX_PDF_PAGES, pdf.numPages || 1);
  const renderedImages: string[] = [];
  const textChunks: string[] = [];

  for (let pageNum = 1; pageNum <= pagesToRender; pageNum += 1) {
    const page = await pdf.getPage(pageNum);

    try {
      const textContent = await page.getTextContent();
      const pageText = (textContent.items || [])
        .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (pageText) textChunks.push(pageText);
    } catch {
      // Ignore text extraction failure on scanned PDFs; rendered JPEG covers OCR
    }

    const baseViewport = page.getViewport({ scale: 1 });
    const maxEdge = Math.max(baseViewport.width, baseViewport.height, 1);
    const scale = Math.min(2.2, MAX_IMAGE_DIMENSION / maxEdge);
    const viewport = page.getViewport({ scale: Math.max(1, scale) });

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser canvas is unavailable for PDF rendering.");
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    renderedImages.push(compressCanvasToJpegBase64(canvas));
  }

  if (renderedImages.length === 0) {
    throw new Error("No readable pages were found in the uploaded PDF.");
  }

  return {
    images: renderedImages,
    extractedText: textChunks.join("\n\n").trim(),
  };
}

/**
 * Prepares either an uploaded/captured image (compressed on <canvas> to <= 1400px,
 * JPEG quality 0.80, kept under 400 KB) or a PDF (first 1-2 pages rendered via pdfjs-dist
 * to compressed JPEGs) as clean Base64 for vision models (Groq Llama 4 Scout / Gemini).
 */
export async function prepareLabReportUpload(
  file: File
): Promise<PreparedUploadFile> {
  const mime = (file.type || "").toLowerCase();
  const isPdf =
    mime === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error(
        `PDF is ${(file.size / (1024 * 1024)).toFixed(
          2
        )} MB. Please upload a PDF under 5 MB or take a photo of the report page.`
      );
    }

    const { images, extractedText } = await renderPdfPagesToJpeg(file);
    const totalBytes = images.reduce(
      (sum, img) => sum + estimateDecodedBytes(img),
      0
    );

    return {
      fileBase64: images[0],
      images,
      ...(extractedText ? { extractedText } : {}),
      mimeType: "image/jpeg",
      originalBytes: file.size,
      preparedBytes: totalBytes,
      pageCount: images.length,
      label: file.name,
    };
  }

  if (!mime.startsWith("image/")) {
    throw new Error(
      "Unsupported file format. Please upload a JPG, PNG, WEBP photo or a PDF report."
    );
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);

  let cleanBase64 = renderCompressedJpeg(
    img,
    MAX_IMAGE_DIMENSION,
    INITIAL_JPEG_QUALITY
  );
  let bytes = estimateDecodedBytes(cleanBase64);

  const fallbackSteps: Array<[number, number]> = [
    [1400, 0.7],
    [1200, 0.65],
    [1024, 0.6],
  ];

  for (const [dim, quality] of fallbackSteps) {
    if (bytes <= MAX_IMAGE_TARGET_BYTES) break;
    cleanBase64 = renderCompressedJpeg(img, dim, quality);
    bytes = estimateDecodedBytes(cleanBase64);
  }

  return {
    fileBase64: cleanBase64,
    images: [cleanBase64],
    mimeType: "image/jpeg",
    originalBytes: file.size,
    preparedBytes: bytes,
    pageCount: 1,
    label: file.name,
  };
}
