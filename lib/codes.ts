"use client";

import { codeFormatFromScan } from "@/lib/tickets";
import type { CodeFormat } from "@/lib/types/tickets";

/** Dessine le code dans le canvas (noir sur blanc, marge de silence incluse). */
export async function drawCode(canvas: HTMLCanvasElement, format: CodeFormat, value: string, scale = 4) {
  const { toCanvas } = await import("bwip-js/browser");
  toCanvas(canvas, {
    bcid: format,
    text: value,
    scale,
    paddingwidth: 4,
    paddingheight: 4,
    backgroundcolor: "FFFFFF",
    includetext: format === "code128" || format === "ean13" || format === "code39",
    textxalign: "center",
    ...(format === "pdf417" ? { columns: 6 } : {}),
    // Niveau de correction le plus léger, comme les QR de Visit Japan Web et de la plupart des billets : grille
    // moins dense, carrés plus gros, plus faciles à lire sur un écran (qui ne s'abîme pas comme un papier).
    ...(format === "qrcode" ? { eclevel: "L" } : {}),
  });
}

let prepared = false;

/** Lit un code dans une image (capture d'écran, photo). Module WebAssembly servi par l'app. */
export async function scanCodeImage(image: Blob): Promise<{ format: CodeFormat; value: string; original: Blob | null } | null> {
  const zxing = await import("zxing-wasm/reader");
  if (!prepared) {
    zxing.prepareZXingModule({
      overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? "/zxing/zxing_reader.wasm" : prefix + path) },
    });
    prepared = true;
  }
  const results = await zxing.readBarcodes(image, {
    formats: ["QRCode", "Aztec", "PDF417", "DataMatrix", "Code128", "EAN13", "Code39"],
    tryHarder: true,
    maxNumberOfSymbols: 1,
  });
  for (const r of results) {
    const format = codeFormatFromScan(r.format);
    if (r.isValid && format && r.text) {
      const original = await cropCode(image, r.position, format === "qrcode" ? Number(r.version) : null).catch(() => null);
      return { format, value: r.text, original };
    }
  }
  return null;
}

type Corner = { x: number; y: number };

/**
 * Découpe le code dans la capture d'origine (marge de silence comprise) : c'est cette image, identique au
 * pixel près à celle de l'émetteur, qui sera présentée au contrôle. Le reste de la capture n'est pas gardé.
 */
async function cropCode(image: Blob, pos: { topLeft: Corner; topRight: Corner; bottomLeft: Corner; bottomRight: Corner }, qrVersion: number | null): Promise<Blob | null> {
  const bitmap = await createImageBitmap(image);
  const xs = [pos.topLeft.x, pos.topRight.x, pos.bottomLeft.x, pos.bottomRight.x];
  const ys = [pos.topLeft.y, pos.topRight.y, pos.bottomLeft.y, pos.bottomRight.y];
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  if (w < 10 || h < 10) return null;
  // QR : 4 modules de marge (norme) ; autres codes : 8 % de la largeur.
  const margin = qrVersion ? Math.ceil((w / (17 + 4 * qrVersion)) * 4) : Math.ceil(w * 0.08);
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - margin));
  const y0 = Math.max(0, Math.floor(Math.min(...ys) - margin));
  const x1 = Math.min(bitmap.width, Math.ceil(Math.max(...xs) + margin));
  const y1 = Math.min(bitmap.height, Math.ceil(Math.max(...ys) + margin));
  const canvas = document.createElement("canvas");
  canvas.width = x1 - x0;
  canvas.height = y1 - y0;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, x0, y0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}
