const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ICONS_DIR = path.join(__dirname, '..', 'public', 'icons');
const LOGO_SVG = path.join(ICONS_DIR, 'amallink-logo.svg');
const MASKABLE_SVG = path.join(ICONS_DIR, 'icon-maskable.svg');

const CREAM = '#F7F4EE';

const OUTPUTS = [
  { name: 'icon-192.png', source: 'any', size: 192 },
  { name: 'icon-512.png', source: 'any', size: 512 },
  { name: 'icon-maskable-192.png', source: 'maskable', size: 192 },
  { name: 'icon-maskable-512.png', source: 'maskable', size: 512 },
  { name: 'apple-touch-icon.png', source: 'any', size: 180 }
];

function requireFile(file) {
  if (!fs.existsSync(file)) {
    throw new Error(`Missing source file: ${file}`);
  }
}

function renderMark(size) {
  const padding = Math.round(size * 0.08);
  const markSize = size - padding * 2;
  return sharp(LOGO_SVG)
    .resize(markSize, markSize)
    .toBuffer()
    .then((mark) =>
      sharp({
        create: { width: size, height: size, channels: 4, background: CREAM }
      })
        .composite([{ input: mark, left: padding, top: padding }])
        .png()
        .toBuffer()
    );
}

async function renderMaskable(size) {
  return sharp(MASKABLE_SVG).resize(size, size).png().toBuffer();
}

async function main() {
  requireFile(LOGO_SVG);
  requireFile(MASKABLE_SVG);

  for (const out of OUTPUTS) {
    const buffer =
      out.source === 'maskable' ? await renderMaskable(out.size) : await renderMark(out.size);
    const target = path.join(ICONS_DIR, out.name);
    fs.writeFileSync(target, buffer);
    console.log(`wrote ${path.relative(path.join(__dirname, '..'), target)}`);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
