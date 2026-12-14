#!/usr/bin/env node
/**
 * Automated Playwright Pixel-Luminance, Layout & Hygiene QA Gate
 * Usage: node qa/qa-gate.mjs [url_or_file_path]
 * Example: node qa/qa-gate.mjs http://localhost:4173
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

const TARGET = process.argv[2] || 'http://localhost:4173';
const OUT_DIR = path.resolve('qa-screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'sidepanel', width: 820, height: 760 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
];
const STOPS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

function analyzePng(buffer) {
  const png = PNG.sync.read(buffer);
  const { data, width, height } = png;
  const total = width * height;
  let lumSum = 0;
  let darkPixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    lumSum += lum;
    if (lum < 8) darkPixels++;
  }
  return {
    meanLum: +(lumSum / total).toFixed(2),
    darkRatio: +(darkPixels / total).toFixed(4),
  };
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const defects = [];

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();
    const errors = [];

    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('requestfailed', (req) => {
      errors.push(`requestfailed: ${req.url()} (${req.failure()?.errorText})`);
    });

    await page.goto(TARGET, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(500);

    // Load below-the-fold images before checking their dimensions.
    await page.evaluate(async () => {
      await Promise.allSettled(Array.from(document.images, (image) => {
        image.loading = 'eager';
        return image.decode();
      }));
    });

    // Check broken images, horizontal overflow, and locked content invariants
    const domAudit = await page.evaluate(() => {
      const brokenImgs = Array.from(document.querySelectorAll('img'))
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.getAttribute('src'));
      const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
      const scrollHeight = document.documentElement.scrollHeight;
      const bodyText = document.body.innerText || '';
      const hasBrand = bodyText.includes('Embodied Intelligence');
      const hasLowerBrand = /embodied intelligence\./.test(bodyText);
      const hasComingSoon = /coming soon/i.test(bodyText);
      const teamSection = document.getElementById('team');
      const teamText = teamSection ? teamSection.innerText : '';
      const expectedTeam = [
        'Elsa Cobaj',
        'Alisher Yokubjonov',
        'Kyle Lewis',
        'Steven Dahie',
        'Amina Khelifi',
        'Harris Ismail',
      ];
      const teamPositions = expectedTeam.map((n) => teamText.indexOf(n));
      const teamOrderOk =
        teamPositions.every((p) => p >= 0) &&
        teamPositions.every((p, idx) => idx === 0 || p > teamPositions[idx - 1]);
      return {
        brokenImgs,
        overflow,
        scrollHeight,
        hasBrand,
        hasLowerBrand,
        hasComingSoon,
        teamOrderOk,
      };
    });

    if (domAudit.brokenImgs.length > 0) {
      defects.push(`[${vp.name}] Broken images: ${domAudit.brokenImgs.join(', ')}`);
    }
    if (domAudit.overflow) {
      defects.push(`[${vp.name}] Horizontal overflow detected (scrollWidth > innerWidth)`);
    }
    if (!domAudit.hasBrand || domAudit.hasLowerBrand) {
      defects.push(`[${vp.name}] Brand capitalization invariant failed`);
    }
    if (domAudit.hasComingSoon) {
      defects.push(`[${vp.name}] Forbidden Coming Soon copy detected`);
    }
    if (!domAudit.teamOrderOk) {
      defects.push(`[${vp.name}] Team roster order invariant failed (Elsa Cobaj must be first)`);
    }

    for (const pct of STOPS) {
      const y = Math.round(((domAudit.scrollHeight - vp.height) * pct) / 100);
      await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
      await page.waitForTimeout(350);

      const shotPath = path.join(OUT_DIR, `${vp.name}_${String(pct).padStart(3, '0')}.png`);
      const buf = await page.screenshot({ path: shotPath });
      const stats = analyzePng(buf);

      if (stats.meanLum < 10) {
        defects.push(`[${vp.name} @ ${pct}%] Mean luminance too low (${stats.meanLum}/255) - possible black screen`);
      }
      if (stats.darkRatio > 0.85) {
        defects.push(`[${vp.name} @ ${pct}%] ${(stats.darkRatio * 100).toFixed(1)}% dark pixels (L<8) - possible black screen`);
      }
    }

    if (errors.length > 0) {
      defects.push(`[${vp.name}] Runtime errors: ${errors.join(' | ')}`);
    }
    await context.close();
  }

  await browser.close();

  const report = { target: TARGET, passed: defects.length === 0, defects };
  fs.writeFileSync(path.join(OUT_DIR, 'qa-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (defects.length > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
