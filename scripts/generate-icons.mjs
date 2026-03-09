import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

// SVG logo matching the new design: teal robot holding gold "N" coin in circle
const svgLogo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0a1628"/>
      <stop offset="100%" stop-color="#050d1a"/>
    </linearGradient>
    <linearGradient id="bodyGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#7de8cb"/>
      <stop offset="50%" stop-color="#4dc9a8"/>
      <stop offset="100%" stop-color="#2a8a7a"/>
    </linearGradient>
    <linearGradient id="headGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#a8f0dc"/>
      <stop offset="50%" stop-color="#6dd8be"/>
      <stop offset="100%" stop-color="#3aaa8e"/>
    </linearGradient>
    <linearGradient id="darkFace" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1a3a4a"/>
      <stop offset="100%" stop-color="#0f2636"/>
    </linearGradient>
    <linearGradient id="coinGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffd666"/>
      <stop offset="50%" stop-color="#f0a030"/>
      <stop offset="100%" stop-color="#e08820"/>
    </linearGradient>
    <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#5ec8b0"/>
      <stop offset="100%" stop-color="#2a7a6a"/>
    </linearGradient>
    <linearGradient id="bandGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3aaa90"/>
      <stop offset="100%" stop-color="#1a7a6a"/>
    </linearGradient>
  </defs>

  <!-- Background circle -->
  <circle cx="256" cy="256" r="256" fill="url(#bg)"/>

  <!-- Outer ring -->
  <circle cx="256" cy="256" r="235" fill="none" stroke="url(#ringGrad)" stroke-width="6" opacity="0.7"/>

  <!-- Robot body (lower torso) -->
  <ellipse cx="230" cy="380" rx="85" ry="55" fill="url(#bodyGrad)"/>
  <!-- Body stripe -->
  <ellipse cx="230" cy="385" rx="70" ry="18" fill="#1a5a5a" opacity="0.3"/>

  <!-- Left foot -->
  <ellipse cx="190" cy="415" rx="35" ry="18" fill="#3aaa8e"/>
  <ellipse cx="190" cy="412" rx="30" ry="14" fill="#5ec8b0"/>

  <!-- Right foot -->
  <ellipse cx="270" cy="415" rx="35" ry="18" fill="#3aaa8e"/>
  <ellipse cx="270" cy="412" rx="30" ry="14" fill="#5ec8b0"/>

  <!-- Left arm -->
  <ellipse cx="138" cy="340" rx="22" ry="35" fill="url(#bodyGrad)" transform="rotate(-15 138 340)"/>
  <ellipse cx="135" cy="360" rx="16" ry="16" fill="#5ec8b0"/>

  <!-- Right arm (holding coin) -->
  <ellipse cx="330" cy="330" rx="22" ry="35" fill="url(#bodyGrad)" transform="rotate(15 330 330)"/>
  <ellipse cx="335" cy="350" rx="16" ry="16" fill="#5ec8b0"/>

  <!-- Head - large rounded shape -->
  <rect x="145" y="130" width="180" height="170" rx="65" fill="url(#headGrad)"/>

  <!-- Face dark area -->
  <rect x="165" y="170" width="140" height="100" rx="45" fill="url(#darkFace)"/>

  <!-- Head band / visor -->
  <rect x="145" y="165" width="180" height="30" rx="15" fill="url(#bandGrad)"/>
  <rect x="155" y="170" width="160" height="20" rx="10" fill="#2a8a70" opacity="0.5"/>

  <!-- Left ear -->
  <rect x="123" y="195" width="30" height="50" rx="12" fill="#3aaa8e"/>
  <rect x="126" y="200" width="24" height="40" rx="10" fill="#5ec8b0"/>

  <!-- Right ear -->
  <rect x="317" y="195" width="30" height="50" rx="12" fill="#3aaa8e"/>
  <rect x="320" y="200" width="24" height="40" rx="10" fill="#5ec8b0"/>

  <!-- Antenna -->
  <line x1="235" y1="130" x2="235" y2="100" stroke="#5ec8b0" stroke-width="6" stroke-linecap="round"/>
  <circle cx="235" cy="92" r="10" fill="#5ec8b0"/>
  <circle cx="235" cy="92" r="5" fill="#7de8cb"/>

  <!-- Eyes -->
  <circle cx="210" cy="230" r="16" fill="white"/>
  <circle cx="210" cy="232" r="10" fill="#0f2636"/>
  <circle cx="206" cy="226" r="4" fill="white"/>

  <circle cx="270" cy="230" r="16" fill="white"/>
  <circle cx="270" cy="232" r="10" fill="#0f2636"/>
  <circle cx="266" cy="226" r="4" fill="white"/>

  <!-- Smile -->
  <path d="M215 255 Q240 275 265 255" fill="none" stroke="white" stroke-width="4" stroke-linecap="round" opacity="0.9"/>

  <!-- Gold coin -->
  <circle cx="350" cy="320" r="52" fill="#c07018"/>
  <circle cx="350" cy="316" r="52" fill="url(#coinGrad)"/>
  <circle cx="350" cy="316" r="42" fill="none" stroke="#c07818" stroke-width="3" opacity="0.5"/>
  <!-- N letter on coin -->
  <text x="350" y="335" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="bold" font-size="58" fill="#8a5010">N</text>
  <text x="349" y="333" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="bold" font-size="58" fill="#f5e0a0">N</text>
</svg>`;

async function generateIcons() {
  const svgBuffer = Buffer.from(svgLogo);

  // Regular icons
  const sizes = [48, 72, 96, 144, 192, 512];
  for (const size of sizes) {
    const outPath = join(root, 'public', 'icons', `icon-${size}.png`);
    await sharp(svgBuffer)
      .resize(size, size)
      .png()
      .toFile(outPath);
    console.log(`Generated ${outPath}`);
  }

  // Maskable icons (with 10% safe-zone padding)
  for (const size of [192, 512]) {
    const innerSize = Math.round(size * 0.8);
    const padding = Math.round((size - innerSize) / 2);

    const resized = await sharp(svgBuffer)
      .resize(innerSize, innerSize)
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
    .resize(48, 48)
    .png()
    .toFile(join(root, 'public', 'favicon.ico'));
  console.log('Generated favicon.ico');

  // Full logo
  await sharp(svgBuffer)
    .resize(512, 512)
    .png()
    .toFile(join(root, 'public', 'logo.png'));
  console.log('Generated logo.png');
}

generateIcons().catch(console.error);
