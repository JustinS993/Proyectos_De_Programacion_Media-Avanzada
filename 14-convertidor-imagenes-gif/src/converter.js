import { encodeGif } from './gif-encoder.js';

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 16_000_000;
const MAX_TOTAL_FRAME_PIXELS = 24_000_000;
const MAX_FRAMES = 120;
const MAX_GIF_DIMENSION = 65_535;
const FETCH_ATTEMPTS = 3;

function toGifName(name) {
  const withoutExtension = name.replace(/\.[^.]+$/, "");
  return `${withoutExtension || "imagen"}.gif`;
}

export async function convertImage(entry, onFrameProgress = () => {}, decodeSvgImage) {
  const blob = typeof entry.source === "string"
    ? await downloadImage(entry)
    : entry.source;
  if (blob.size > MAX_FILE_BYTES) {
    throw new Error("El archivo supera el límite de 25 MB.");
  }

  const mimeType = await sniffImageType(blob);
  if (!mimeType) throw new Error("El archivo descargado no contiene una imagen compatible.");
  const imageBlob = blob.type === mimeType ? blob : blob.slice(0, blob.size, mimeType);
  const canDecodeFrames = typeof ImageDecoder === "function"
    && await ImageDecoder.isTypeSupported(mimeType);
  if (!canDecodeFrames && (mimeType === "image/gif" || mimeType === "image/webp")) {
    throw new Error("Este navegador no puede conservar la animación; usa la versión reciente de Chrome o Edge.");
  }
  const frames = canDecodeFrames
    ? await decodeFrames(imageBlob, onFrameProgress)
    : mimeType === "image/svg+xml" && decodeSvgImage
      ? await decodeSvgImage(imageBlob)
      : await decodeStillImage(imageBlob, onFrameProgress);
  if (mimeType === "image/svg+xml") onFrameProgress(1, 1);
  return {
    name: toGifName(entry.file.name),
    bytes: encodeGif(frames),
    frameCount: frames.length
  };
}

async function downloadImage(entry) {
  const imageUrl = entry.wikiFileTitle
    ? await fetchWikiImageUrl(entry.source, entry.wikiFileTitle)
    : entry.source;
  const response = await fetchWithRetry(imageUrl);
  if (!response.ok) {
    throw new Error(`El servidor respondió con el estado ${response.status}.`);
  }
  const blob = await readResponseBlob(response);
  if (!await sniffImageType(blob)) {
    throw new Error("El archivo descargado no contiene una imagen compatible.");
  }
  return blob;
}

async function fetchWithRetry(url) {
  let lastError;
  for (let attempt = 0; attempt < FETCH_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url);
      if (response.ok || (response.status < 500 && response.status !== 429)) return response;
      lastError = new Error(`El servidor respondió con el estado ${response.status}.`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < FETCH_ATTEMPTS - 1) {
      await new Promise((resolve) => setTimeout(resolve, 400 * (2 ** attempt)));
    }
  }
  throw new Error("No se pudo descargar el enlace después de 3 intentos. Comprueba tu conexión y que el servidor permita CORS.", {
    cause: lastError
  });
}

async function readResponseBlob(response) {
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_FILE_BYTES) {
    throw new Error("El archivo supera el límite de 25 MB.");
  }
  if (!response.body) {
    const blob = await response.blob();
    if (blob.size > MAX_FILE_BYTES) throw new Error("El archivo supera el límite de 25 MB.");
    return blob;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_FILE_BYTES) {
      await reader.cancel();
      throw new Error("El archivo supera el límite de 25 MB.");
    }
    chunks.push(value);
  }
  return new Blob(chunks);
}

async function sniffImageType(blob) {
  const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  if (bytes.length >= 8
    && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "image/png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 6 && String.fromCharCode(...bytes.slice(0, 6)).match(/^GIF8[79]a$/)) return "image/gif";
  if (bytes.length >= 12
    && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) return "image/bmp";
  if (bytes.length >= 12
    && String.fromCharCode(...bytes.slice(4, 8)) === "ftyp"
    && ["avif", "avis"].includes(String.fromCharCode(...bytes.slice(8, 12)))) return "image/avif";
  const text = new TextDecoder().decode(await blob.slice(0, 2048).arrayBuffer()).replace(/^\uFEFF/, "").trimStart();
  if (/^(?:<\?xml\b[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<!DOCTYPE\s+svg\b[\s\S]*?>\s*)?<svg(?:\s|>)/i.test(text)) {
    return "image/svg+xml";
  }
  return "";
}

async function fetchWikiImageUrl(pageUrl, fileTitle) {
  const apiUrl = new URL("/api.php", pageUrl);
  apiUrl.search = new URLSearchParams({
    action: "query",
    titles: fileTitle,
    prop: "imageinfo",
    iiprop: "url",
    format: "json",
    origin: "*"
  }).toString();
  const response = await fetchWithRetry(apiUrl);
  if (!response.ok) throw new Error(`La wiki respondió con el estado ${response.status}.`);
  const data = await response.json();
  const pages = data?.query?.pages;
  const page = pages && Object.values(pages)[0];
  const imageUrl = page?.imageinfo?.[0]?.url;
  if (!imageUrl) throw new Error("La wiki no encontró el archivo de imagen indicado.");
  const parsedUrl = new URL(imageUrl);
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("La wiki devolvió un enlace de imagen no válido.");
  }
  return parsedUrl.href;
}

function validateDimensions(width, height) {
  if (!width || !height || width > MAX_GIF_DIMENSION || height > MAX_GIF_DIMENSION
    || width * height > MAX_IMAGE_PIXELS) {
    throw new Error("La imagen supera el límite de 16 megapíxeles o tiene dimensiones no válidas.");
  }
}

async function decodeFrames(blob, onFrameProgress) {
  let decoder;
  try {
    decoder = new ImageDecoder({ data: blob.stream(), type: blob.type });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    const frameCount = track?.frameCount || 0;
    if (!frameCount) throw new Error("El archivo no contiene fotogramas.");
    if (frameCount > MAX_FRAMES) throw new Error("La animación supera el límite de 120 cuadros.");
    if (track.codedWidth && track.codedHeight) validateDimensions(track.codedWidth, track.codedHeight);
    const frames = [];
    let totalFramePixels = 0;

    for (let frameIndex = 0; frameIndex < frameCount; frameIndex++) {
      const { image } = await decoder.decode({ frameIndex });
      try {
        const width = image.displayWidth;
        const height = image.displayHeight;
        validateDimensions(width, height);
        totalFramePixels += width * height;
        if (totalFramePixels > MAX_TOTAL_FRAME_PIXELS) {
          throw new Error("La animación supera el límite de 24 megapíxeles acumulados.");
        }
        const canvas = new OffscreenCanvas(width, height);
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("El navegador no pudo preparar un fotograma.");
        context.drawImage(image, 0, 0, width, height);
        frames.push({
          width,
          height,
          pixels: context.getImageData(0, 0, width, height).data,
          delay: Math.max(2, Math.min(65535, Math.round((image.duration || 100000) / 10000)))
        });
      } finally {
        image.close();
      }
      onFrameProgress(frameIndex + 1, frameCount);
    }
    return frames;
  } catch (error) {
    if (error instanceof Error && /límite|fotogramas/.test(error.message)) throw error;
    throw new Error("No se pudo decodificar la imagen o sus fotogramas animados.", { cause: error });
  } finally {
    decoder?.close();
  }
}

async function decodeStillImage(blob, onFrameProgress) {
  let image;
  try {
    image = await createImageBitmap(blob);
    const width = image.width;
    const height = image.height;
    validateDimensions(width, height);
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("El navegador no pudo preparar la imagen.");
    context.drawImage(image, 0, 0);
    onFrameProgress(1, 1);
    return [{ width, height, pixels: context.getImageData(0, 0, width, height).data, delay: 10 }];
  } catch (error) {
    if (error instanceof Error && error.message.includes("límite")) throw error;
    throw new Error("Formato de imagen no compatible o archivo dañado.", { cause: error });
  } finally {
    image?.close();
  }
}
