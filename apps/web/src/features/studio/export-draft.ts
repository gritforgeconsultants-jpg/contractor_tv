import { canDownloadDraft, drawFrame, totalDuration, type MediaMap, type RenderableCreative } from "./render";

/** Records the preview in real time and returns a watermarked WebM without sound. */
export async function recordDraft(
  creative: RenderableCreative,
  media: MediaMap,
  onProgress: (ratio: number) => void,
): Promise<Blob> {
  if (!canDownloadDraft()) throw new Error("This browser cannot record video. Try Chrome, Edge or Firefox.");
  const canvas = Object.assign(document.createElement("canvas"), { width: 1280, height: 720 });
  const ctx = canvas.getContext("2d")!;
  const duration = totalDuration(creative.scenes);
  drawFrame(ctx, creative, 0, media, true);
  const recorder = new MediaRecorder(canvas.captureStream(30), {
    mimeType: "video/webm",
    videoBitsPerSecond: 5_000_000,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  const finished = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
    recorder.onerror = () => reject(new Error("Recording stopped unexpectedly. Please try again."));
  });
  recorder.start(500);
  const start = performance.now();
  // A timer, not requestAnimationFrame: a background tab must not freeze the recording.
  const timer = setInterval(() => {
    const t = (performance.now() - start) / 1000;
    if (t >= duration) {
      clearInterval(timer);
      recorder.stop();
      return;
    }
    drawFrame(ctx, creative, t, media, true);
    onProgress(t / duration);
  }, 1000 / 30);
  return finished;
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement("a"), { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
