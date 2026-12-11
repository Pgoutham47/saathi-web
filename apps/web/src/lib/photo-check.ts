/**
 * Checks a photo on the phone before it is sent: too dark, blurred or too small. Then makes it smaller
 * (longest side 1600 px, JPEG) so it uploads quickly on a slow network. PDFs are sent as they are.
 */

export type PhotoProblem = "dark" | "blurry" | "small" | null;

const MAX_SIDE = 1600;
const MIN_SHORT_SIDE = 480;

export async function preparePhoto(file: File): Promise<{ blob: Blob; name: string; problem: PhotoProblem }> {
  if (file.type === "application/pdf" || !file.type.startsWith("image/")) return { blob: file, name: file.name, problem: null };
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    // The browser can't open it (some HEIC files): let the server say what is wrong.
    return { blob: file, name: file.name, problem: null };
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { blob: file, name: file.name, problem: null };
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const problem = Math.min(width, height) < MIN_SHORT_SIDE ? "small" : measure(ctx, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  return { blob: blob ?? file, name: file.name.replace(/\.\w+$/, "") + ".jpg", problem };
}

/** Brightness, and sharpness as the spread of a Laplacian filter on a small grey copy. */
function measure(ctx: CanvasRenderingContext2D, width: number, height: number): PhotoProblem {
  const step = Math.max(1, Math.floor(Math.max(width, height) / 400));
  const w = Math.floor(width / step);
  const h = Math.floor(height / step);
  const { data } = ctx.getImageData(0, 0, width, height);
  const grey = new Float32Array(w * h);
  let sum = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * step * width + x * step) * 4;
      const v = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      grey[y * w + x] = v;
      sum += v;
    }
  }
  if (sum / (w * h) < 45) return "dark";
  let mean = 0;
  let sq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const c = y * w + x;
      const lap = grey[c - 1] + grey[c + 1] + grey[c - w] + grey[c + w] - 4 * grey[c];
      mean += lap;
      sq += lap * lap;
      n++;
    }
  }
  mean /= n;
  const variance = sq / n - mean * mean;
  return variance < 25 ? "blurry" : null;
}
