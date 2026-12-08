/** Draws an image file onto a canvas no wider or taller than `maxSize`. */
function drawScaled(file: File, maxSize: number): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      URL.revokeObjectURL(url);
      if (!ctx) return reject(new Error("Canvas unavailable"));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Not a readable image"));
    };
    img.src = url;
  });
}

/**
 * Reads an image file and returns it as a JPEG data URL no wider or taller than `maxSize`,
 * so it is small enough to keep in localStorage.
 */
export async function resizeImage(file: File, maxSize: number, quality = 0.82): Promise<string> {
  return (await drawScaled(file, maxSize)).toDataURL("image/jpeg", quality);
}

/**
 * Same as resizeImage, but returns a JPEG Blob for uploading. Redrawing the image also
 * drops its metadata, such as the GPS location a phone camera records.
 */
export async function resizeImageToBlob(file: File, maxSize: number, quality = 0.85): Promise<Blob> {
  const canvas = await drawScaled(file, maxSize);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't encode image"))), "image/jpeg", quality)
  );
}

/** Crops the middle square of an image and returns it as a `size`×`size` JPEG Blob, for profile photos. */
export function cropSquareToBlob(file: File, size = 512, quality = 0.88): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const side = Math.min(img.width, img.height);
      const out = Math.min(size, side);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = out;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas unavailable"));
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, out, out);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't encode image"))), "image/jpeg", quality);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Not a readable image"));
    };
    img.src = url;
  });
}
