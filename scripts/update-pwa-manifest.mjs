#!/usr/bin/env node
'use strict';

// Automatically scans the static game files, computes a deterministic content hash,
// writes pwa-manifest.json, and updates CACHE_VERSION + asset lists in sw.js.
// Safe to run before every deploy or via `npm run pwa:sync` / `npm run build`.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const APP_ID = 'cosmic-ecosystem-lab';

const CORE_FILES = [
  'index.html',
  'game.html',
  'ui-paper.css',
  'viewport.js',
  'pwa.js',
  'manifest.webmanifest',
  'audio/sound.js',
  'story/stills.js',
  'assets/fonts/zen-maru-title-700.ttf',
  'assets/web/apple-touch-icon.png',
  'assets/web/icon-192.png',
  'assets/web/icon-512.png',
  'assets/web/icon-maskable-192.png',
  'assets/web/icon-maskable-512.png',
];

const ASSET_DIRS = ['assets/web', 'assets/fonts', 'audio', 'story'];
const ALLOWED_EXTS = new Set([
  '.webp',
  '.png',
  '.jpg',
  '.jpeg',
  '.svg',
  '.ttf',
  '.woff2',
  '.woff',
  '.js',
  '.css',
  '.mp3',
  '.ogg',
  '.wav',
  '.json',
]);

function walkRelative(dirRel) {
  const full = path.join(ROOT, dirRel);
  if (!fs.existsSync(full)) return [];
  const results = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const rel = path.posix.join(dirRel.replace(/\\/g, '/'), entry.name);
    if (entry.isDirectory()) {
      results.push(...walkRelative(rel));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (ALLOWED_EXTS.has(ext)) results.push(rel);
    }
  }
  return results.sort();
}

function main() {
  const pkgPath = path.join(ROOT, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const baseVersion = String(pkg.version || '1.0.0');

  const existingCore = CORE_FILES.filter((rel) => fs.existsSync(path.join(ROOT, rel)));
  const coreSet = new Set(existingCore);

  const discovered = new Set();
  for (const dir of ASSET_DIRS) {
    for (const rel of walkRelative(dir)) {
      if (!coreSet.has(rel)) discovered.add(rel);
    }
  }
  const mediaFiles = [...discovered].sort();

  const hasher = crypto.createHash('sha256');
  const allHashedFiles = [...existingCore, ...mediaFiles].sort();
  let totalBytes = 0;
  for (const rel of allHashedFiles) {
    const buf = fs.readFileSync(path.join(ROOT, rel));
    totalBytes += buf.length;
    hasher.update(rel);
    hasher.update('\0');
    hasher.update(buf);
    hasher.update('\0');
  }
  const shortHash = hasher.digest('hex').slice(0, 10);
  const version = `${baseVersion}-${shortHash}`;

  const coreAssets = ['./', ...existingCore.map((rel) => `./${rel}`)];
  const mediaAssets = mediaFiles.map((rel) => `./${rel}`);

  const manifestData = {
    appId: APP_ID,
    version,
    generatedAt: new Date().toISOString(),
    totalBytes,
    coreAssets,
    mediaAssets,
  };

  fs.writeFileSync(path.join(ROOT, 'pwa-manifest.json'), JSON.stringify(manifestData, null, 2) + '\n', 'utf8');

  const swPath = path.join(ROOT, 'sw.js');
  const swSrc = fs.readFileSync(swPath, 'utf8');
  const startMarker = '// === PWA_SYNC_START ===';
  const endMarker = '// === PWA_SYNC_END ===';
  const startIdx = swSrc.indexOf(startMarker);
  const endIdx = swSrc.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error('Could not find PWA_SYNC markers in sw.js');
  }

  const syncedBlock = [
    startMarker,
    `const CACHE_VERSION = ${JSON.stringify(version)};`,
    `const CORE_ASSETS = ${JSON.stringify(coreAssets, null, 2)};`,
    `const MEDIA_ASSETS = ${JSON.stringify(mediaAssets, null, 2)};`,
    endMarker,
  ].join('\n');

  const nextSw = swSrc.slice(0, startIdx) + syncedBlock + swSrc.slice(endIdx + endMarker.length);
  fs.writeFileSync(swPath, nextSw, 'utf8');

  console.log(`[pwa:sync] version=${version} core=${coreAssets.length} media=${mediaAssets.length} total=${(totalBytes / (1024 * 1024)).toFixed(2)}MB`);
}

main();
