import sharp from 'sharp';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

// Load SVG logo from file
const svgPath = join(root, 'public', 'icons', 'icon.svg');

async function generateIcons() {
  const svgBuffer = readFileSync(svgPath);

  // Regular icons
  const sizes = [48, 72, 96, 144, 192, 512];
  for (const size of sizes) {
    const outPath = join(root, 'public', 'icons', `icon-${size}.png`);
    await sharp(svgBuffer)
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(outPath);
    console.log(`Generated ${outPath}`);
  }

  // Maskable icons (with 10% safe-zone padding)
  for (const size of [192, 512]) {
    const innerSize = Math.round(size * 0.8);
    const padding = Math.round((size - innerSize) / 2);

    const resized = await sharp(svgBuffer)
      .resize(innerSize, innerSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();

    await sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: { r: 10, g: 22, b: 40, alpha: 1 },
      },
    })
      .composite([{ input: resized, left: padding, top: padding }])
      .png()
      .toFile(join(root, 'public', 'icons', `icon-maskable-${size}.png`));
    console.log(`Generated icon-maskable-${size}.png`);
  }

  // Favicon (ICO = just a 48x48 PNG renamed, browsers accept PNG favicons)
  await sharp(svgBuffer)
    .resize(48, 48, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(join(root, 'public', 'favicon.ico'));
  console.log('Generated favicon.ico');

  // Full logo
  await sharp(svgBuffer)
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(join(root, 'public', 'logo.png'));
  console.log('Generated logo.png');
}

generateIcons().catch(console.error);
