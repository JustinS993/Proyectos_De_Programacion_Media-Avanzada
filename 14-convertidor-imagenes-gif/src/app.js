import { makeZip } from './zip.js';

const MAX_FILES = 20;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 16_000_000;
const MAX_GIF_DIMENSION = 65_535;
const fileInput = document.querySelector("#file-input");
const dropZone = document.querySelector("#drop-zone");
const queueSection = document.querySelector("#queue-section");
const fileList = document.querySelector("#file-list");
const fileCount = document.querySelector("#file-count");
const convertButton = document.querySelector("#convert");
const downloadAllButton = document.querySelector("#download-all");
const clearButton = document.querySelector("#clear-list");
const progressWrap = document.querySelector("#progress-wrap");
const progressBar = document.querySelector("#progress-bar");
const progressTrack = document.querySelector(".progress-track");
const progressLabel = document.querySelector("#progress-label");
const cancelButton = document.querySelector("#cancel-conversion");
const entries = [];
let converting = false;
let cancelRequested = false;
let activeWorker = null;
let cancelActiveConversion = null;

document.querySelector("#choose-files").addEventListener("click", () => fileInput.click());
const addMoreButton = document.querySelector("#add-more");
const linksInput = document.querySelector("#image-links");
const addLinksButton = document.querySelector("#add-links");
document.querySelector("#add-more").addEventListener("click", () => fileInput.click());
addLinksButton.addEventListener("click", addImageLinks);
fileInput.addEventListener("change", () => {
  addFiles(fileInput.files);
  fileInput.value = "";
});

for (const eventName of ["dragenter", "dragover"]) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("dragging");
  });
}
for (const eventName of ["dragleave", "drop"]) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    if (eventName === "drop") addFiles(event.dataTransfer.files);
    dropZone.classList.remove("dragging");
  });
}

clearButton.addEventListener("click", () => {
  if (converting) return;
  entries.splice(0, entries.length);
  renderQueue();
});
convertButton.addEventListener("click", () => convertAll());
cancelButton.addEventListener("click", cancelConversion);
downloadAllButton.addEventListener("click", downloadArchive);

function addFiles(files) {
  if (converting) return;
  let added = 0;
  let oversized = 0;
  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) {
      oversized++;
      continue;
    }
    if (entries.length >= MAX_FILES) break;
    entries.push({ file, source: file, result: null, error: null });
    added++;
  }
  renderQueue();
  if (oversized || files.length > added) {
    const messages = [];
    if (oversized) messages.push(`${oversized} archivo${oversized === 1 ? "" : "s"} supera${oversized === 1 ? "" : "n"} el límite de 25 MB`);
    if (entries.length >= MAX_FILES && files.length > added + oversized) {
      messages.push(`solo se permiten ${MAX_FILES} archivos en la lista`);
    }
    if (files.length > added + oversized) {
      messages.push("se omitieron los archivos restantes");
    }
    setProgressMessage(`${messages.join("; ")}.`);
  }
}

function addImageLinks() {
  if (converting) return;
  const lines = linksInput.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const invalid = [];
  let added = 0;
  for (const value of lines) {
    if (entries.length >= MAX_FILES) break;
    let url;
    try {
      url = new URL(value);
    } catch {
      invalid.push(value);
      continue;
    }
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) {
      invalid.push(value);
      continue;
    }
    const wikiFileTitle = getWikiFileTitle(url);
    let pathName;
    try {
      pathName = wikiFileTitle
        ? wikiFileTitle.split(":").pop().replace(/_/g, " ")
        : decodeURIComponent(url.pathname.split("/").pop() || "imagen");
    } catch {
      invalid.push(value);
      continue;
    }
    const name = pathName.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_") || "imagen";
    entries.push({
      file: { name, size: 0 },
      source: url.href,
      wikiFileTitle,
      result: null,
      error: null
    });
    added++;
  }
  linksInput.value = "";
  renderQueue();
  const messages = [];
  if (invalid.length) {
    messages.push(`${invalid.length} enlace${invalid.length === 1 ? "" : "s"} no válido${invalid.length === 1 ? "" : "s"}; usa una URL HTTP o HTTPS válida sin credenciales`);
  }
  if (added < lines.length - invalid.length) messages.push(`solo se permiten ${MAX_FILES} archivos en la lista`);
  if (messages.length) setProgressMessage(`${messages.join(". ")}.`);
}

function getWikiFileTitle(url) {
  if (!/(^|\.)wiki\.gg$/i.test(url.hostname)) return null;
  let mediaPath;
  try {
    mediaPath = decodeURIComponent(url.hash.slice(1));
  } catch {
    return null;
  }
  const match = mediaPath.match(/^\/media\/(?:File|Image):(.+)$/i);
  return match ? `File:${match[1].replace(/_/g, " ")}` : null;
}

function renderQueue() {
  queueSection.hidden = entries.length === 0;
  fileCount.textContent = `${entries.length} ${entries.length === 1 ? "imagen" : "imágenes"}`;
  fileList.replaceChildren();
  entries.forEach((entry, index) => {
    const row = document.createElement("div");
    row.className = "file-row";

    const info = document.createElement("div");
    info.className = "file-info";
    const name = document.createElement("div");
    name.className = "file-name";
    name.textContent = entry.file.name;
    const size = document.createElement("div");
    size.className = "file-size";
    size.textContent = typeof entry.source === "string" ? "Enlace web" : formatSize(entry.file.size);
    info.append(name, size);

    const status = document.createElement("span");
    status.className = `file-status${entry.result ? " done" : entry.error ? " error" : ""}`;
    status.textContent = entry.result
      ? entry.result.frameCount > 1 ? `GIF animado · ${entry.result.frameCount} cuadros` : "GIF estático"
      : entry.error ? "Error — ver detalle" : "Pendiente";
    if (entry.error) status.title = entry.error;
    const tools = document.createElement("div");
    tools.className = "file-tools";
    tools.append(status);
    if (entry.result) {
      const download = document.createElement("button");
      download.className = "button small";
      download.type = "button";
      download.textContent = "Descargar";
      download.disabled = converting;
      download.setAttribute("aria-label", `Descargar ${entry.result.name}`);
      download.addEventListener("click", () => downloadOne(entry.result));
      tools.append(download);
    } else if (entry.error) {
      const retry = document.createElement("button");
      retry.className = "button small";
      retry.type = "button";
      retry.textContent = "Reintentar";
      retry.disabled = converting;
      retry.setAttribute("aria-label", `Reintentar ${entry.file.name}`);
      retry.addEventListener("click", () => convertOne(entry));
      tools.append(retry);
    }

    const remove = document.createElement("button");
    remove.className = "button small remove";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Quitar ${entry.file.name}`);
    remove.disabled = converting;
    remove.addEventListener("click", () => {
      entries.splice(index, 1);
      renderQueue();
    });
    row.append(info, tools, remove);
    fileList.append(row);
  });

  const readyCount = entries.filter((entry) => entry.result).length;
  downloadAllButton.disabled = converting || readyCount === 0;
  convertButton.disabled = converting || entries.length === 0;
  convertButton.textContent = entries.some((entry) => entry.error && !entry.result)
    ? "Reintentar errores"
    : "Convertir a GIF";
  cancelButton.hidden = !converting;
  cancelButton.disabled = !converting || cancelRequested;
  clearButton.disabled = converting;
  addMoreButton.disabled = converting;
  addLinksButton.disabled = converting;
  linksInput.disabled = converting;
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unit]}`;
}

function setProgress(done, total, message) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  progressWrap.hidden = false;
  progressBar.style.width = `${percent}%`;
  progressTrack.setAttribute("aria-valuenow", String(percent));
  progressLabel.textContent = message;
}

function setProgressMessage(message) {
  progressWrap.hidden = false;
  progressLabel.textContent = message;
}

async function convertAll(selectedEntries = null) {
  if (converting) return;
  const pending = selectedEntries || entries.filter((entry) => !entry.result);
  if (!pending.length) return;
  converting = true;
  cancelRequested = false;
  progressWrap.hidden = false;
  renderQueue();
  let completed = 0;

  for (const entry of pending) {
    if (cancelRequested) break;
    try {
      entry.result = await convertEntryInWorker(entry, (frame, frameCount) => {
        const percent = Math.round(((completed + frame / frameCount) / pending.length) * 100);
        progressBar.style.width = `${percent}%`;
        progressTrack.setAttribute("aria-valuenow", String(percent));
        progressLabel.textContent = `Imagen ${completed + 1} de ${pending.length} · Cuadro ${frame} de ${frameCount} · ${entry.file.name}`;
      });
      entry.result.name = uniqueGifName(entry.result.name, entry);
      entry.error = null;
    } catch (error) {
      if (error?.name === "AbortError") break;
      entry.error = error instanceof Error ? error.message : String(error);
      console.error(`No se pudo convertir "${entry.file.name}":`, error);
    }
    completed++;
    renderQueue();
    if (!cancelRequested) {
      setProgress(completed, pending.length, `Procesadas ${completed} de ${pending.length} imágenes`);
    }
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }

  converting = false;
  renderQueue();
  const failed = pending.filter((entry) => entry.error).length;
  if (cancelRequested) {
    setProgressMessage(`Conversión cancelada. Se completaron ${completed} de ${pending.length} imágenes.`);
    return;
  }
  setProgress(
    pending.length,
    pending.length,
    failed ? `Conversión terminada: ${failed} imagen${failed === 1 ? "" : "es"} no se pudo${failed === 1 ? "" : "ieron"} convertir.` : "Conversión terminada. Tus GIFs están listos para descargar."
  );
}

function convertOne(entry) {
  if (converting || entry.result) return;
  convertAll([entry]);
}

function convertEntryInWorker(entry, onFrameProgress) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./conversion-worker.js", import.meta.url), { type: "module" });
    activeWorker = worker;
    let settled = false;
    const cleanup = () => {
      settled = true;
      worker.terminate();
      activeWorker = null;
      cancelActiveConversion = null;
    };
    const fail = (error) => {
      if (settled) return;
      cleanup();
      reject(error);
    };
    cancelActiveConversion = () => fail(new DOMException("Conversión cancelada.", "AbortError"));
    worker.addEventListener("message", ({ data }) => {
      if (data.type === "progress") {
        onFrameProgress(data.completed, data.total);
      } else if (data.type === "decode-svg") {
        decodeSvgImage(data.blob).then((frame) => {
          if (!settled) worker.postMessage({ type: "svg-frame-data", frames: [frame] }, [frame.pixels.buffer]);
        }).catch((error) => {
          if (!settled) {
            worker.postMessage({
              type: "svg-decode-failed",
              error: error instanceof Error ? error.message : String(error)
            });
          }
        });
      } else if (data.type === "result") {
        cleanup();
        resolve({ ...data.result, bytes: new Uint8Array(data.result.bytes) });
      } else if (data.type === "error") {
        fail(new Error(data.error));
      }
    });
    worker.addEventListener("error", (event) => {
      event.preventDefault();
      fail(new Error("Falló el proceso de conversión en segundo plano."));
    });
    worker.postMessage({
      entry: {
        file: { name: entry.file.name },
        source: entry.source,
        wikiFileTitle: entry.wikiFileTitle
      }
    });
  });
}

async function decodeSvgImage(blob) {
  const sourceUrl = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = sourceUrl;
    await image.decode();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height || width > MAX_GIF_DIMENSION || height > MAX_GIF_DIMENSION
      || width * height > MAX_IMAGE_PIXELS) {
      throw new Error("La imagen supera el límite de 16 megapíxeles o tiene dimensiones no válidas.");
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("El navegador no pudo preparar la imagen.");
    context.drawImage(image, 0, 0);
    return { width, height, pixels: context.getImageData(0, 0, width, height).data, delay: 10 };
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

function cancelConversion() {
  if (!converting) return;
  cancelRequested = true;
  cancelActiveConversion?.();
  cancelButton.disabled = true;
  setProgressMessage("Cancelando la conversión…");
}

function uniqueGifName(name, currentEntry) {
  const usedNames = new Set(
    entries.filter((entry) => entry !== currentEntry && entry.result).map((entry) => entry.result.name)
  );
  if (!usedNames.has(name)) return name;
  const dot = name.lastIndexOf(".");
  const base = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";
  let suffix = 2;
  while (usedNames.has(`${base} (${suffix})${extension}`)) suffix++;
  return `${base} (${suffix})${extension}`;
}

function downloadOne(result) {
  const url = URL.createObjectURL(new Blob([result.bytes], { type: "image/gif" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = result.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadArchive() {
  const ready = entries.filter((entry) => entry.result).map((entry) => entry.result);
  if (!ready.length) return;
  const archive = makeZip(ready);
  const url = URL.createObjectURL(new Blob([archive], { type: "application/zip" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "imagenes-convertidas.zip";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
