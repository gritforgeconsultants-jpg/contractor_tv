import type { Backdrop, Creative, Scene } from "@ctv/contracts";
import QRCode from "qrcode";

/**
 * Draws a commercial frame onto any 2D canvas. The editor preview, thumbnails, public demo and draft export all use
 * this one function, so they cannot disagree. Everything is laid out on a 1600×900 stage and scaled to fit.
 */
export const STAGE = { w: 1600, h: 900 };
/** Televisions may crop the edges. Keep text inside 5%. */
const SAFE = { x: 88, y: 56 };
const FADE = 0.35;

export type RenderableCreative = Pick<
  Creative,
  "scenes" | "brandColors" | "businessName" | "phone" | "qrUrl" | "logoAssetId"
>;
export type MediaMap = Map<string, HTMLImageElement | HTMLVideoElement>;
type Ctx = CanvasRenderingContext2D;

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
/** Blend a toward b. */
function mix(a: string, b: string, t: number) {
  const x = rgb(a);
  const y = rgb(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i]! - v) * t)).join(",")})`;
}
export function readableOn(hex: string): "#ffffff" | "#0a1730" {
  const [r, g, b] = rgb(hex).map((v) =>
    (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.058 ? "#ffffff" : "#0a1730";
}

export function sceneAt(scenes: Scene[], time: number): { index: number; local: number } {
  let start = 0;
  for (let i = 0; i < scenes.length; i++) {
    const end = start + scenes[i]!.durationSec;
    if (time < end || i === scenes.length - 1)
      return { index: i, local: Math.min(time - start, scenes[i]!.durationSec) };
    start = end;
  }
  return { index: 0, local: 0 };
}
export const totalDuration = (scenes: Scene[]) => scenes.reduce((s, x) => s + x.durationSec, 0);

const poly = (c: Ctx, fill: string, ...pts: number[]) => {
  c.fillStyle = fill;
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i]!, pts[i + 1]!);
  c.closePath();
  c.fill();
};
const rect = (c: Ctx, fill: string, x: number, y: number, w: number, h: number, r: number | number[] = 0) => {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};
const disc = (c: Ctx, fill: string, x: number, y: number, r: number) => {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};
const sky = (c: Ctx, top: string, bottom: string, h = 900) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, 1600, h);
};
const cloud = (c: Ctx, fill: string, x: number, y: number, s: number) => {
  for (const [dx, dy, r] of [
    [-70, 14, 44],
    [-20, -12, 62],
    [48, 0, 52],
    [96, 20, 34],
  ] as const)
    disc(c, fill, x + dx * s, y + dy * s, r * s);
  rect(c, fill, x - 110 * s, y + 12 * s, 240 * s, 44 * s, 22 * s);
};
const tree = (c: Ctx, x: number, y: number, s: number, leaf: string, trunk = "#5b4636") => {
  rect(c, trunk, x - 9 * s, y - 110 * s, 18 * s, 110 * s);
  disc(c, leaf, x, y - 170 * s, 82 * s);
  disc(c, leaf, x - 56 * s, y - 118 * s, 56 * s);
  disc(c, leaf, x + 56 * s, y - 122 * s, 58 * s);
};

function house(c: Ctx, x: number, y: number, s: number, roof: string, door: string, night: boolean) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const wall = night ? "#8d97a8" : "#f3ece0";
  const side = night ? "#7a8496" : "#e2d8c7";
  const trim = night ? "#aab2c0" : "#ffffff";
  const glass = night ? "#ffd98a" : "#a9cbe0";
  const dark = mix(roof.startsWith("#") ? roof : "#333333", "#000000", 0.28);
  rect(c, side, 40, -250, 420, 250);
  poly(c, roof, 0, -240, 70, -400, 430, -400, 500, -240);
  rect(c, wall, -330, -290, 390, 290);
  poly(c, wall, -330, -285, -135, -455, 60, -285);
  poly(c, dark, -378, -262, -135, -482, 108, -262, 62, -262, -135, -438, -332, -262);
  rect(c, dark, 330, -470, 46, 100);
  const pane = (px: number, py: number, w: number, h: number) => {
    rect(c, trim, px - 9, py - 9, w + 18, h + 18, 3);
    rect(c, glass, px, py, w, h);
    rect(c, trim, px + w / 2 - 3, py, 6, h);
    rect(c, trim, px, py + h / 2 - 3, w, 6);
  };
  pane(-280, -200, 96, 104);
  pane(-168, -362, 66, 62);
  pane(120, -178, 104, 90);
  pane(290, -178, 104, 90);
  rect(c, trim, -110, -186, 108, 186, 4);
  rect(c, door, -98, -174, 84, 174, 3);
  disc(c, trim, -28, -84, 6);
  rect(c, night ? "#6c7687" : "#cfc6b8", -128, -14, 144, 14);
  c.restore();
}

type Painter = (c: Ctx, t: number, p: string, s: string, name: string) => void;
const interior =
  (night: boolean): Painter =>
  (c, t, p, s) => {
    const wall = night ? "#26334d" : "#efe8dc";
    rect(c, wall, 0, 0, 1600, 900);
    rect(c, night ? "#1b2539" : "#cdb596", 0, 690, 1600, 210);
    rect(c, night ? "#111a2b" : "#ffffff", 130, 110, 420, 360, 6);
    c.save();
    c.beginPath();
    c.rect(148, 128, 384, 324);
    c.clip();
    sky(c, night ? "#0c1830" : "#a8d3ee", night ? "#25395f" : "#e4f2f8", 460);
    if (night) disc(c, "#f4ecd0", 440, 196, 30);
    else cloud(c, "#ffffff", 250 + t * 7, 230, 0.6);
    disc(c, night ? "#16263c" : "#8bb488", 200, 520, 150);
    disc(c, night ? "#16263c" : "#79a678", 460, 540, 160);
    c.restore();
    rect(c, night ? "#111a2b" : "#ffffff", 334, 128, 12, 324);
    // Cabinets, counter and a sink: reads as kitchen, bath or utility.
    const cab = night ? mix(p, "#0a1220", 0.45) : p;
    for (let i = 0; i < 4; i++) {
      rect(c, cab, 700 + i * 205, 90, 193, 220, 6);
      disc(c, s, 700 + i * 205 + (i % 2 ? 24 : 169), 280, 8);
      rect(c, cab, 700 + i * 205, 520, 193, 240, 6);
      disc(c, s, 700 + i * 205 + (i % 2 ? 24 : 169), 560, 8);
    }
    rect(c, night ? "#54617a" : "#fbf8f3", 680, 484, 860, 40, 4);
    c.strokeStyle = night ? "#8a96ad" : "#8b97a5";
    c.lineWidth = 14;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(1010, 484);
    c.lineTo(1010, 410);
    c.arc(1044, 410, 34, Math.PI, 0);
    c.stroke();
    if (night) {
      const drop = (t * 0.9) % 1;
      disc(c, "#a9d4f2", 1078, 424 + drop * 56, 7);
      const g = c.createRadialGradient(1360, 360, 10, 1360, 360, 330);
      g.addColorStop(0, "rgba(255,214,130,.55)");
      g.addColorStop(1, "rgba(255,214,130,0)");
      c.fillStyle = g;
      c.fillRect(1000, 0, 600, 760);
    }
    poly(c, s, 1310, 400, 1410, 400, 1385, 340, 1335, 340);
    rect(c, night ? "#c9b98c" : "#6b7685", 1354, 400, 12, 84);
  };
const home =
  (storm: boolean): Painter =>
  (c, t, p, s) => {
    sky(c, storm ? "#2b3648" : "#8fc6ea", storm ? "#5f6d80" : "#f4ead4", 760);
    if (!storm) disc(c, "#ffe3a1", 1290, 210, 78);
    const tone = storm ? "#3d495b" : "#ffffff";
    cloud(c, tone, 330 + t * 9, 170, storm ? 1.9 : 1);
    cloud(c, storm ? "#465367" : "#ffffff", 980 + t * 6, storm ? 130 : 260, storm ? 2.3 : 0.7);
    if (storm) cloud(c, "#354154", 1440 + t * 8, 210, 1.8);
    disc(c, storm ? "#47586a" : "#a9c99a", 240, 1130, 560);
    disc(c, storm ? "#3f5061" : "#98bd8b", 1330, 1210, 640);
    rect(c, storm ? "#465a4a" : "#79a865", 0, 726, 1600, 180);
    poly(c, storm ? "#6e7682" : "#d8d3ca", 700, 740, 792, 740, 900, 900, 610, 900);
    tree(c, 300, 750, 1.25, storm ? "#3a5244" : "#5c8f52");
    house(c, 850, 742, 1.12, p, s, storm);
    tree(c, 1480, 760, 0.95, storm ? "#344a3e" : "#6a9c5c");
    if (storm) {
      c.strokeStyle = "rgba(205,220,240,.5)";
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i < 130; i++) {
        const x = (i * 137.5 + 40) % 1700;
        const y = ((i * 89.3 + t * 900) % 1000) - 50;
        c.moveTo(x, y);
        c.lineTo(x - 13, y + 42);
      }
      c.stroke();
    }
  };

const painters: Record<Backdrop, Painter> = {
  home_day: home(false),
  home_storm: home(true),
  interior_day: interior(false),
  interior_night: interior(true),
  roofline: (c, t, p, s) => {
    sky(c, "#79b7e3", "#dcebf2");
    cloud(c, "#ffffff", 1120 + t * 8, 170, 1.25);
    cloud(c, "#ffffff", 420 + t * 5, 110, 0.7);
    c.save();
    c.beginPath();
    c.moveTo(0, 520);
    c.lineTo(1100, 236);
    c.lineTo(1600, 610);
    c.lineTo(1600, 900);
    c.lineTo(0, 900);
    c.closePath();
    c.fillStyle = p;
    c.fill();
    c.clip();
    // Shingle courses follow the roof pitch; tone varies per tab so it reads as laid, not tiled.
    c.setTransform(c.getTransform().multiply(new DOMMatrix([1, -0.258, 0.42, 1, 0, 0])));
    for (let row = 0; row < 18; row++)
      for (let i = -8; i < 22; i++) {
        const shade = ((row * 7 + i * 13) % 5) / 5;
        rect(
          c,
          mix(p, shade > 0.5 ? "#ffffff" : "#000000", 0.05 + Math.abs(shade - 0.4) * 0.16),
          i * 96 + (row % 2) * 48 - 240,
          524 + row * 52,
          92,
          48,
        );
      }
    c.restore();
    c.strokeStyle = mix(p, "#000000", 0.4);
    c.lineWidth = 16;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-10, 520);
    c.lineTo(1100, 236);
    c.lineTo(1610, 616);
    c.stroke();
    // Roofer kneeling at the ridge
    c.save();
    c.translate(880, 292);
    c.rotate(-0.25);
    rect(c, "#26344c", -34, -66, 92, 42, 20);
    rect(c, "#26344c", 26, -58, 38, 78, 16);
    c.save();
    c.rotate(0.28);
    rect(c, s, -52, -178, 74, 134, 26);
    c.restore();
    const swing = Math.sin(t * 5) * 0.16;
    c.save();
    c.translate(-4, -148);
    c.rotate(-0.9 + swing);
    rect(c, s, -12, 0, 26, 104, 13);
    disc(c, "#c98d66", 1, 108, 15);
    rect(c, "#8b5a34", -6, 104, 12, 62, 4);
    rect(c, "#3b4657", -28, 156, 56, 22, 4);
    c.restore();
    disc(c, "#c98d66", 14, -208, 32);
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.arc(14, -214, 37, Math.PI, 0);
    c.fill();
    rect(c, "#ffffff", -34, -218, 78, 11, 5);
    c.restore();
  },
  yard: (c, t, p, s) => {
    sky(c, "#92cbec", "#f6ecd2", 640);
    disc(c, "#ffe3a1", 1240, 190, 74);
    cloud(c, "#ffffff", 420 + t * 8, 150, 1);
    disc(c, "#8db980", 300, 760, 300);
    disc(c, "#7dab70", 1300, 800, 340);
    for (let i = 0; i < 28; i++) {
      poly(c, "#efe3cc", i * 60, 600, i * 60, 418, i * 60 + 26, 392, i * 60 + 52, 418, i * 60 + 52, 600);
    }
    rect(c, "#d9cbb0", 0, 452, 1600, 14);
    rect(c, "#d9cbb0", 0, 548, 1600, 14);
    rect(c, "#76a85f", 0, 590, 1600, 320);
    for (let i = 0; i < 6; i++)
      poly(c, "#82b46a", i * 300 - 60, 590, i * 300 + 70, 590, i * 390 - 40, 900, i * 390 - 260, 900);
    tree(c, 250, 640, 1.5, "#558a4d");
    disc(c, "#5f9455", 620, 610, 70);
    disc(c, s, 602, 588, 11);
    disc(c, s, 640, 602, 11);
    disc(c, s, 624, 570, 11);
    poly(c, "#d6cbbb", 880, 640, 1590, 640, 1680, 790, 800, 790);
    for (const x of [780, 1110]) {
      c.save();
      c.translate(x + 300, 700);
      if (x > 1000) c.scale(-1, 1);
      poly(c, p, -78, -196, -36, -204, 6, -40, -36, -34);
      poly(c, p, -36, -62, 112, -72, 116, -40, -34, -32);
      rect(c, mix(p, "#000000", 0.3), -36, -40, 14, 62);
      rect(c, mix(p, "#000000", 0.3), 92, -46, 14, 68);
      c.restore();
    }
    rect(c, "#6b5842", 1238, 640, 14, 86);
    rect(c, "#8a7257", 1184, 624, 122, 18, 9);
    rect(c, s, 1226, 586, 24, 38, 4);
  },
  work_van: (c, t, p, s, name) => {
    sky(c, "#9ccff0", "#f3ecd9", 640);
    cloud(c, "#ffffff", 500 + t * 7, 140, 0.9);
    rect(c, "#84b071", 0, 540, 1600, 90);
    house(c, 1060, 575, 0.92, p, s, false);
    tree(c, 1540, 590, 1, "#5f9455");
    rect(c, "#8f98a5", 0, 610, 1600, 290);
    rect(c, "#cfd4da", 0, 602, 1600, 14);
    const roll = Math.min(1, t / 1.1);
    c.save();
    c.translate(40 - (1 - roll) ** 3 * 500, -150);
    rect(c, "rgba(10,23,48,.18)", 60, 806, 800, 26, 13);
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.roundRect(60, 400, 600, 390, [26, 10, 10, 18]);
    c.fill();
    poly(c, "#ffffff", 640, 430, 742, 440, 838, 590, 868, 618, 868, 790, 640, 790);
    poly(c, "#33445f", 672, 466, 732, 472, 806, 588, 672, 588);
    rect(c, p, 60, 650, 808, 58);
    rect(c, s, 60, 708, 808, 14);
    rect(c, "#d5dae1", 654, 440, 5, 340);
    rect(c, "#ffd27a", 846, 636, 22, 40, 5);
    c.fillStyle = p;
    c.textAlign = "center";
    c.textBaseline = "middle";
    fitFont(c, name, 520, 60, 750);
    c.fillText(name, 352, 540);
    for (const x of [214, 716]) {
      disc(c, "#1f2a3d", x, 792, 66);
      disc(c, "#c9d0d9", x, 792, 30);
      const a = roll * 9;
      for (let i = 0; i < 5; i++)
        disc(
          c,
          "#1f2a3d",
          x + Math.cos(a + (i * Math.PI) / 2.5) * 17,
          792 + Math.sin(a + (i * Math.PI) / 2.5) * 17,
          5,
        );
    }
    c.restore();
  },
  brand: (c, t, p, s) => {
    rect(c, p, 0, 0, 1600, 900);
    const rise = 1 - (1 - Math.min(1, t / 0.7)) ** 3;
    poly(
      c,
      mix(p, "#000000", 0.22),
      0,
      900,
      0,
      900 - 40 * rise,
      800,
      900 - 215 * rise,
      1600,
      900 - 40 * rise,
      1600,
      900,
    );
    c.strokeStyle = s;
    c.lineWidth = 18;
    c.beginPath();
    c.moveTo(-20, 904 - 40 * rise);
    c.lineTo(800, 900 - 215 * rise);
    c.lineTo(1620, 904 - 40 * rise);
    c.stroke();
  },
};

const FONT = '"Archivo Variable", "Hanken Grotesk Variable", system-ui, sans-serif';
const setFont = (c: Ctx, size: number, weight: number) => (c.font = `${weight} ${size}px ${FONT}`);
function fitFont(c: Ctx, text: string, maxWidth: number, size: number, weight: number) {
  setFont(c, size, weight);
  while (size > 18 && c.measureText(text).width > maxWidth) setFont(c, (size -= 2), weight);
  return size;
}
function wrap(c: Ctx, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && c.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const qrCache = new Map<string, { size: number; data: Uint8Array } | null>();
function qr(url: string) {
  if (!qrCache.has(url)) {
    try {
      const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
      qrCache.set(url, { size: modules.size, data: modules.data });
    } catch {
      qrCache.set(url, null);
    }
  }
  return qrCache.get(url);
}
function drawQr(c: Ctx, url: string, x: number, y: number, size: number) {
  const code = url && qr(url);
  if (!code) return;
  rect(c, "#ffffff", x, y, size, size, 12);
  const cell = (size - 40) / code.size;
  c.fillStyle = "#0a1730";
  for (let r = 0; r < code.size; r++)
    for (let q = 0; q < code.size; q++)
      if (code.data[r * code.size + q])
        c.fillRect(x + 20 + q * cell, y + 20 + r * cell, cell + 0.4, cell + 0.4);
}

function drawMedia(c: Ctx, media: HTMLImageElement | HTMLVideoElement, progress: number) {
  const [w, h] =
    media instanceof HTMLVideoElement
      ? [media.videoWidth, media.videoHeight]
      : [media.naturalWidth, media.naturalHeight];
  if (!w || !h) return false;
  const scale =
    Math.max(1600 / w, 900 / h) * (media instanceof HTMLVideoElement ? 1 : 1.02 + progress * 0.07);
  c.drawImage(media, 800 - (w * scale) / 2, 450 - (h * scale) / 2, w * scale, h * scale);
  return true;
}

function drawScene(c: Ctx, creative: RenderableCreative, scene: Scene, t: number, media: MediaMap) {
  const { primary, secondary } = creative.brandColors;
  const item = scene.assetId ? media.get(scene.assetId) : undefined;
  if (!item || !drawMedia(c, item, t / scene.durationSec))
    painters[scene.backdrop](c, t, primary, secondary, creative.businessName);

  const enter = 1 - (1 - Math.min(1, t / 0.5)) ** 3;
  const card = scene.backdrop === "brand" && !item;
  const ink = readableOn(primary);
  const showQr = scene.showQr && Boolean(creative.qrUrl);
  const logo = creative.logoAssetId ? media.get(creative.logoAssetId) : undefined;

  // End card: name, offer, phone and code as one centered composition.
  if (card) {
    const cx = showQr ? 620 : 800;
    c.globalAlpha = enter;
    c.fillStyle = ink;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    let y = scene.textPosition === "top" ? 200 : scene.textPosition === "bottom" ? 480 : 330;
    if (scene.showLogo && logo instanceof HTMLImageElement && logo.naturalWidth) {
      const k = Math.min(340 / logo.naturalWidth, 150 / logo.naturalHeight);
      c.drawImage(
        logo,
        cx - (logo.naturalWidth * k) / 2,
        y - 100 - logo.naturalHeight * k,
        logo.naturalWidth * k,
        logo.naturalHeight * k,
      );
    }
    fitFont(c, scene.headline, showQr ? 940 : 1300, 104, 800);
    c.fillText(scene.headline, cx, y);
    y += 76;
    fitFont(c, scene.subline, showQr ? 900 : 1200, 46, 550);
    c.fillText(scene.subline, cx, y);
    if (scene.showPhone && creative.phone) {
      setFont(c, 92, 800);
      const w = c.measureText(creative.phone).width + 88;
      rect(c, secondary, cx - w / 2, y + 62, w, 136, 18);
      c.fillStyle = readableOn(secondary);
      c.textBaseline = "middle";
      c.fillText(creative.phone, cx, y + 134);
    }
    if (showQr) {
      drawQr(c, creative.qrUrl, 1168, 262, 300);
      c.fillStyle = ink;
      c.textBaseline = "alphabetic";
      setFont(c, 32, 650);
      c.fillText("Scan to visit", 1318, 612);
    }
    c.globalAlpha = 1;
    return;
  }

  // Caption block: solid plate, so text stays readable over any photo.
  if (scene.headline || scene.subline) {
    c.textAlign = "left";
    c.textBaseline = "alphabetic";
    const maxWidth = showQr ? 980 : 1160;
    setFont(c, 70, 780);
    const head = wrap(c, scene.headline, maxWidth).slice(0, 2);
    const headWidth = Math.max(0, ...head.map((l) => c.measureText(l).width));
    setFont(c, 38, 550);
    const sub = scene.subline ? wrap(c, scene.subline, maxWidth).slice(0, 2) : [];
    const subWidth = Math.max(0, ...sub.map((l) => c.measureText(l).width));
    const width = Math.max(headWidth, subWidth) + 92;
    const height = 50 + head.length * 80 + sub.length * 50 + (sub.length ? 6 : 0);
    const y =
      scene.textPosition === "top"
        ? SAFE.y
        : scene.textPosition === "center"
          ? 450 - height / 2
          : 900 - SAFE.y - height;
    const x = SAFE.x - (1 - enter) * 60;
    c.globalAlpha = enter;
    rect(c, primary, x, y, width, height, 10);
    rect(c, secondary, x, y, 14, height, [10, 0, 0, 10]);
    c.fillStyle = ink;
    setFont(c, 70, 780);
    head.forEach((l, i) => c.fillText(l, x + 48, y + 84 + i * 80));
    setFont(c, 38, 550);
    sub.forEach((l, i) => c.fillText(l, x + 48, y + 72 + head.length * 80 + i * 50));
    c.globalAlpha = 1;
  }
  const topY = scene.textPosition === "top" ? 900 - SAFE.y - 92 : SAFE.y;
  if (scene.showLogo) {
    if (logo instanceof HTMLImageElement && logo.naturalWidth) {
      const k = Math.min(260 / logo.naturalWidth, 104 / logo.naturalHeight);
      const w = logo.naturalWidth * k;
      rect(c, "#ffffff", 1600 - SAFE.x - w - 40, topY, w + 40, logo.naturalHeight * k + 28, 12);
      c.drawImage(logo, 1600 - SAFE.x - w - 20, topY + 14, w, logo.naturalHeight * k);
    } else {
      setFont(c, 34, 750);
      const w = c.measureText(creative.businessName).width + 56;
      rect(c, "#ffffff", 1600 - SAFE.x - w, topY, w, 70, 10);
      c.fillStyle = "#0a1730";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(creative.businessName, 1600 - SAFE.x - w / 2, topY + 37);
    }
  }
  if (scene.showPhone && creative.phone) {
    setFont(c, 50, 800);
    const w = c.measureText(creative.phone).width + 56;
    rect(c, secondary, SAFE.x, topY, w, 84, 12);
    c.fillStyle = readableOn(secondary);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(creative.phone, SAFE.x + w / 2, topY + 45);
  }
  if (showQr)
    drawQr(
      c,
      creative.qrUrl,
      1600 - SAFE.x - 230,
      scene.textPosition === "bottom" ? 900 - SAFE.y - 230 : 335,
      230,
    );
}

/** Draws the commercial at `time` seconds, crossfading between scenes. */
export function drawFrame(
  c: Ctx,
  creative: RenderableCreative,
  time: number,
  media: MediaMap,
  watermark = false,
) {
  const { width, height } = c.canvas;
  c.setTransform(width / STAGE.w, 0, 0, height / STAGE.h, 0, 0);
  c.clearRect(0, 0, STAGE.w, STAGE.h);
  if (!creative.scenes.length) return;
  const { index, local } = sceneAt(creative.scenes, time);
  const scene = creative.scenes[index]!;
  const previous = creative.scenes[index - 1];
  if (previous && local < FADE) {
    c.save();
    drawScene(c, creative, previous, previous.durationSec, media);
    c.restore();
    const layer = document.createElement("canvas");
    layer.width = width;
    layer.height = height;
    const l = layer.getContext("2d");
    if (l) {
      l.setTransform(width / STAGE.w, 0, 0, height / STAGE.h, 0, 0);
      drawScene(l, creative, scene, local, media);
      c.globalAlpha = local / FADE;
      c.drawImage(layer, 0, 0, STAGE.w, STAGE.h);
      c.globalAlpha = 1;
    }
  } else {
    c.save();
    drawScene(c, creative, scene, local, media);
    c.restore();
  }
  if (watermark) {
    setFont(c, 26, 700);
    c.textAlign = "left";
    c.textBaseline = "middle";
    rect(c, "rgba(10,23,48,.75)", 24, 18, 470, 42, 6);
    c.fillStyle = "#ffffff";
    c.fillText("DRAFT PREVIEW, NOT FOR BROADCAST", 38, 40);
  }
}
export const canDownloadDraft = () =>
  typeof MediaRecorder !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;
