/**
 * Generates resources/icon.png (1024×1024) and resources/splash.png (2732×2732)
 * from the project's logo.png. Run once before `npx @capacitor/assets generate`.
 *
 * Usage: node scripts/generate-assets.mjs
 */

import sharp from 'sharp';
import { mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, '..');
const LOGO = join(ROOT, 'logo.png');
const OUT  = join(ROOT, 'resources');

mkdirSync(OUT, { recursive: true });

// Logo background colour — matches the existing light-grey logo bg
const LOGO_BG   = { r: 237, g: 237, b: 237, alpha: 1 };
const SPLASH_BG = { r: 255, g: 255, b: 255, alpha: 1 };

// ── 1. Icon source (1024×1024) ──────────────────────────────────────────────
await sharp(LOGO)
  .resize(1024, 1024, { fit: 'contain', background: LOGO_BG })
  .png()
  .toFile(join(OUT, 'icon.png'));

console.log('✓  resources/icon.png        1024×1024');

// ── 2. Splash source (2732×2732, white bg, logo centred at 600px) ──────────
const centredLogo = await sharp(LOGO)
  .resize(600, 600, { fit: 'contain', background: SPLASH_BG })
  .png()
  .toBuffer();

await sharp({
  create: { width: 2732, height: 2732, channels: 4, background: SPLASH_BG },
})
  .composite([{ input: centredLogo, gravity: 'center' }])
  .png()
  .toFile(join(OUT, 'splash.png'));

console.log('✓  resources/splash.png      2732×2732');

// ── 3. Dark-mode splash (same but dark bg, white-tinted logo) ──────────────
const DARK_BG = { r: 18, g: 18, b: 18, alpha: 1 };

const darkLogo = await sharp(LOGO)
  .resize(600, 600, { fit: 'contain', background: DARK_BG })
  .negate({ alpha: false })  // invert: black icon becomes white on dark bg
  .png()
  .toBuffer();

await sharp({
  create: { width: 2732, height: 2732, channels: 4, background: DARK_BG },
})
  .composite([{ input: darkLogo, gravity: 'center' }])
  .png()
  .toFile(join(OUT, 'splash-dark.png'));

console.log('✓  resources/splash-dark.png 2732×2732  (dark mode)');

// ── 4. Play Store hi-res icon (512×512, no padding) ───────────────────────
await sharp(LOGO)
  .resize(512, 512, { fit: 'contain', background: LOGO_BG })
  .png()
  .toFile(join(OUT, 'playstore-icon-512.png'));

console.log('✓  resources/playstore-icon-512.png  512×512  (upload to Play Console)');

console.log('\nDone. Now run:  npx @capacitor/assets generate --android');
