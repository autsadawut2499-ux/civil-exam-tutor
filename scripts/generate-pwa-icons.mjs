import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const SOURCE = path.join(ROOT, "public", "brand", "pwa-mark-source.jpg");
const OUT_DIR = path.join(ROOT, "public", "icons");
const BRAND_DIR = path.join(ROOT, "public", "brand");
const LABEL = "ศูนย์รวมข้อสอบนายช่างโยธา";
const LABEL_LINE1 = "ศูนย์รวมข้อสอบ";
const LABEL_LINE2 = "นายช่างโยธา";
const BG = "#ffffff";
const INK = "#0c4a6e";

async function findCircleBounds(raw, width, height, channels) {
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;

  // จับพิกเซลน้ำเงินของวงกลม (พื้นหลังขาวอมเทา ~244+)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * channels;
      const r = raw[i];
      const g = raw[i + 1];
      const b = raw[i + 2];
      const a = channels === 4 ? raw[i + 3] : 255;
      if (a < 16) continue;
      const isBlue = b > 80 && b > r + 20 && b > g + 10 && r < 180;
      if (!isBlue) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }

  if (maxX <= minX || maxY <= minY) {
    throw new Error("Could not detect circle bounds in source image");
  }

  // เผื่อขอบขาวบางของวงแหวน
  const pad = Math.max(4, Math.round((maxX - minX) * 0.02));
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);

  const side = Math.max(maxX - minX + 1, maxY - minY + 1);
  const cx = Math.floor((minX + maxX) / 2);
  const cy = Math.floor((minY + maxY) / 2);
  let left = Math.floor(cx - side / 2);
  let top = Math.floor(cy - side / 2);
  if (left < 0) left = 0;
  if (top < 0) top = 0;
  if (left + side > width) left = Math.max(0, width - side);
  if (top + side > height) top = Math.max(0, height - side);
  const safeSide = Math.min(side, width - left, height - top);

  return {
    left,
    top,
    side: safeSide,
    cx: left + safeSide / 2,
    cy: top + safeSide / 2,
  };
}

async function extractCirclePng() {
  const image = sharp(SOURCE).ensureAlpha();
  const { data, info } = await image
    .raw()
    .toBuffer({ resolveWithObject: true });

  const bounds = await findCircleBounds(
    data,
    info.width,
    info.height,
    info.channels,
  );

  const cropped = await sharp(SOURCE)
    .extract({
      left: bounds.left,
      top: bounds.top,
      width: bounds.side,
      height: bounds.side,
    })
    .ensureAlpha()
    .png()
    .toBuffer();

  const size = bounds.side;
  const radius = size / 2;
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
      <circle cx="${radius}" cy="${radius}" r="${radius}" fill="#fff"/>
    </svg>`,
  );

  const circle = await sharp(cropped)
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();

  return { circle, size };
}

function labelSvg(width, height, fontSize, lineGap) {
  const y1 = height / 2 - lineGap / 2;
  const y2 = height / 2 + lineGap / 2 + fontSize * 0.15;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect width="100%" height="100%" fill="${BG}"/>
      <text x="50%" y="${y1}" text-anchor="middle" dominant-baseline="middle"
        font-family="Leelawadee UI, Tahoma, Segoe UI, sans-serif"
        font-size="${fontSize}" font-weight="800" fill="${INK}">${LABEL_LINE1}</text>
      <text x="50%" y="${y2}" text-anchor="middle" dominant-baseline="middle"
        font-family="Leelawadee UI, Tahoma, Segoe UI, sans-serif"
        font-size="${fontSize}" font-weight="800" fill="${INK}">${LABEL_LINE2}</text>
    </svg>`,
  );
}

async function composeLabeledIcon(circleBuf, outSize) {
  const pad = Math.round(outSize * 0.06);
  const labelH = Math.round(outSize * 0.28);
  const gap = Math.round(outSize * 0.03);
  const circleBox = outSize - pad * 2 - labelH - gap;
  const circleSize = Math.max(64, circleBox);

  const resizedCircle = await sharp(circleBuf)
    .resize(circleSize, circleSize, { fit: "contain" })
    .png()
    .toBuffer();

  const fontSize = Math.max(12, Math.round(outSize * 0.078));
  const lineGap = Math.round(fontSize * 1.25);
  const label = await sharp(labelSvg(outSize, labelH, fontSize, lineGap))
    .png()
    .toBuffer();

  const left = Math.round((outSize - circleSize) / 2);
  const top = pad;

  return sharp({
    create: {
      width: outSize,
      height: outSize,
      channels: 4,
      background: BG,
    },
  })
    .composite([
      { input: resizedCircle, left, top },
      { input: label, left: 0, top: pad + circleSize + gap },
    ])
    .png()
    .toBuffer();
}

async function composeCircleOnly(circleBuf, outSize, background = { r: 255, g: 255, b: 255, alpha: 1 }) {
  const inset = Math.round(outSize * 0.08);
  const circleSize = outSize - inset * 2;
  const resized = await sharp(circleBuf)
    .resize(circleSize, circleSize, { fit: "contain" })
    .png()
    .toBuffer();

  return sharp({
    create: {
      width: outSize,
      height: outSize,
      channels: 4,
      background,
    },
  })
    .composite([
      {
        input: resized,
        left: inset,
        top: inset,
      },
    ])
    .png()
    .toBuffer();
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(BRAND_DIR, { recursive: true });

  const { circle, size } = await extractCirclePng();
  console.log(`Cropped circle source side=${size}px`);

  await fs.writeFile(path.join(BRAND_DIR, "pwa-mark-circle.png"), circle);
  await fs.writeFile(path.join(OUT_DIR, "icon-circle.png"), circle);

  const icon192 = await composeLabeledIcon(circle, 192);
  const icon512 = await composeLabeledIcon(circle, 512);
  const apple180 = await composeLabeledIcon(circle, 180);
  const maskable512 = await composeLabeledIcon(circle, 512);
  const favicon32 = await composeCircleOnly(circle, 32);
  const favicon48 = await composeCircleOnly(circle, 48);

  await fs.writeFile(path.join(OUT_DIR, "icon-192.png"), icon192);
  await fs.writeFile(path.join(OUT_DIR, "icon-512.png"), icon512);
  await fs.writeFile(path.join(OUT_DIR, "apple-touch-icon.png"), apple180);
  await fs.writeFile(path.join(OUT_DIR, "icon-maskable-512.png"), maskable512);
  await fs.writeFile(path.join(OUT_DIR, "favicon-32.png"), favicon32);
  await fs.writeFile(path.join(OUT_DIR, "favicon-48.png"), favicon48);

  // favicon.ico via png pack (multi-size through sharp not always ico) — write 32 as ico-compatible png fallback
  // Use sharp to make a simple ico-like png named favicon.ico is invalid; create .ico with png embeds if possible.
  // Next accepts PNG favicons; also write to src/app/icon.png convention via public path.
  await sharp(favicon48).png().toFile(path.join(ROOT, "src", "app", "icon.png"));
  await sharp(apple180).png().toFile(path.join(ROOT, "src", "app", "apple-icon.png"));

  // Replace legacy favicon.ico with 32px PNG renamed isn't ideal; generate ICO using sharp to png buffer sizes
  // Many browsers accept PNG at /favicon.ico poorly — keep png favicons in layout and also copy 48png as favicon.ico alternative via png.
  await sharp(favicon32)
    .resize(32, 32)
    .toFormat("png")
    .toFile(path.join(ROOT, "public", "favicon.png"));

  // Build a minimal multi-resolution ICO manually is heavy; use png as primary and update metadata.
  console.log("Wrote PWA icons with label:", LABEL);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
