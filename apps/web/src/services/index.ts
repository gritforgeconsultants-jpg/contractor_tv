import type { Asset } from "@ctv/contracts";
import { createClient, type Transport } from "./client";

export const isMockMode = process.env.NEXT_PUBLIC_API_MODE !== "http";

let transport: Promise<Transport> | undefined;
function loadTransport() {
  // The variable is spelled out at each import so the compiler can drop the unused side.
  // Dynamic imports keep the mock backend out of production bundles, and the HTTP adapter out of the demo.
  transport ??=
    process.env.NEXT_PUBLIC_API_MODE !== "http"
      ? import("./mock").then((m) => m.mockTransport)
      : import("./http").then((m) =>
          m.createHttpTransport(process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1"),
        );
  return transport;
}

/** The only entry point UI code may use to reach a backend. */
export const api = createClient(loadTransport);

/** Reserve, upload, then confirm. Same three steps in both modes. */
export async function uploadAsset(kind: Asset["kind"], file: File): Promise<Asset> {
  const { asset, uploadUrl } = await api.assets.createUpload({
    kind,
    name: file.name,
    mimeType: file.type,
    sizeBytes: file.size,
  });
  if (process.env.NEXT_PUBLIC_API_MODE !== "http") {
    const { storeMockUpload } = await import("./mock");
    await storeMockUpload(asset.id, file);
  } else {
    const res = await fetch(uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
    if (!res.ok) throw new Error(`${file.name} did not finish uploading. Please try again.`);
  }
  return api.assets.completeUpload({ id: asset.id });
}

/** Puts the demo back to its starting point. Does nothing against a real backend. */
export async function resetDemoData(): Promise<void> {
  if (process.env.NEXT_PUBLIC_API_MODE !== "http") await (await import("./mock")).resetDemo();
}
