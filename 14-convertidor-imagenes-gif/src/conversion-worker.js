import { convertImage } from './converter.js';

let resolveSvgFrames;
let rejectSvgFrames;

self.addEventListener("message", async ({ data }) => {
  if (data.type === "svg-frame-data") {
    resolveSvgFrames?.(data.frames);
    resolveSvgFrames = null;
    rejectSvgFrames = null;
    return;
  }
  if (data.type === "svg-decode-failed") {
    rejectSvgFrames?.(new Error(data.error));
    resolveSvgFrames = null;
    rejectSvgFrames = null;
    return;
  }

  try {
    const result = await convertImage(
      data.entry,
      (completed, total) => self.postMessage({ type: "progress", completed, total }),
      (blob) => new Promise((resolve, reject) => {
        resolveSvgFrames = resolve;
        rejectSvgFrames = reject;
        self.postMessage({ type: "decode-svg", blob });
      })
    );
    self.postMessage({
      type: "result",
      result: { ...result, bytes: result.bytes.buffer }
    }, [result.bytes.buffer]);
  } catch (error) {
    self.postMessage({
      type: "error",
      error: error instanceof Error ? error.message : String(error)
    });
  }
});
