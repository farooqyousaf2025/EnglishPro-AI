#!/usr/bin/env node
/**
 * EnglishPro AI - portable Ollama downloader for Windows.
 *
 * Downloads the official ollama-windows-amd64.zip in parallel byte-range
 * chunks (much faster and more reliable than a single stream on slow
 * networks), verifies its SHA-256 against the release's sha256sum.txt,
 * and extracts it into tools\ollama. No admin rights needed.
 *
 * Usage:
 *   node scripts\download-ollama.js [--version v0.40.26|latest]
 *                                   [--connections 8] [--chunk-mb 32]
 *                                   [--no-extract]
 *
 * Progress is printed per finished chunk; re-running resumes completed
 * chunks. Nothing is downloaded from anywhere except GitHub releases.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DOWNLOADS = path.join(ROOT, 'downloads');
const PARTS_DIR = path.join(DOWNLOADS, '.ollama-parts');
const TOOLS_DIR = path.join(ROOT, 'tools', 'ollama');

function parseArgs(argv) {
  const out = { version: 'latest', connections: 8, chunkMb: 32, extract: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--version') out.version = argv[++i];
    else if (a === '--connections') out.connections = Math.max(1, parseInt(argv[++i], 10) || 8);
    else if (a === '--chunk-mb') out.chunkMb = Math.max(1, parseInt(argv[++i], 10) || 32);
    else if (a === '--no-extract') out.extract = false;
    else if (a === '--help' || a === '-h') { console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0]); process.exit(0); }
    else { console.error(`Unknown argument: ${a}`); process.exit(2); }
  }
  return out;
}

const fmtMB = (bytes) => (bytes / 1048576).toFixed(1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getRelease(version) {
  const api = version === 'latest'
    ? 'https://api.github.com/repos/ollama/ollama/releases/latest'
    : `https://api.github.com/repos/ollama/ollama/releases/tags/${encodeURIComponent(version)}`;
  const res = await fetch(api, {
    headers: { 'User-Agent': 'EnglishPro-AI', Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) throw new Error(`GitHub API ${api} returned HTTP ${res.status}`);
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'EnglishPro-AI' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`GET ${url} returned HTTP ${res.status}`);
  return res.text();
}

function hasCurl() {
  const r = spawnSync('curl.exe', ['--version'], { stdio: 'ignore' });
  return r.status === 0;
}

function partPath(index) { return path.join(PARTS_DIR, `chunk-${String(index).padStart(4, '0')}.part`); }

function removeIfExists(p) {
  try { fs.rmSync(p, { recursive: true, force: true }); } catch { /* ignore */ }
}

/** Download bytes [start..end] (inclusive) of url into dest. */
async function downloadRange(url, start, end, dest, useCurl) {
  const expected = end - start + 1;
  removeIfExists(dest);
  if (useCurl) {
    await new Promise((resolve, reject) => {
      const args = [
        '-sL', '--fail', '--retry', '2', '--retry-delay', '2', '--max-time', '1800',
        '-r', `${start}-${end}`, '-o', dest, url,
      ];
      const p = spawn('curl.exe', args, { stdio: ['ignore', 'ignore', 'pipe'] });
      let err = '';
      p.stderr.on('data', (d) => { err += d; });
      p.on('error', reject);
      p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`curl exit ${code}: ${err.trim().slice(0, 200)}`))));
    });
  } else {
    const res = await fetch(url, { headers: { Range: `bytes=${start}-${end}`, 'User-Agent': 'EnglishPro-AI' }, redirect: 'follow' });
    if (res.status !== 206 && res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(dest, buf);
  }
  const size = fs.existsSync(dest) ? fs.statSync(dest).size : 0;
  if (size !== expected) throw new Error(`expected ${expected} bytes, got ${size}`);
}

async function sha256File(file) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const s = fs.createReadStream(file);
    s.on('error', reject);
    s.on('data', (d) => hash.update(d));
    s.on('end', () => resolve(hash.digest('hex')));
  });
}

async function assemble(partCount, finalPath) {
  const tmpPath = finalPath + '.assembling';
  removeIfExists(tmpPath);
  const out = fs.createWriteStream(tmpPath);
  try {
    for (let i = 0; i < partCount; i++) {
      await new Promise((resolve, reject) => {
        const rs = fs.createReadStream(partPath(i));
        rs.on('error', reject);
        rs.on('end', resolve);
        rs.pipe(out, { end: false });
      });
    }
    await new Promise((resolve, reject) => { out.end(resolve); out.on('error', reject); });
  } catch (e) {
    out.destroy();
    removeIfExists(tmpPath);
    throw e;
  }
  removeIfExists(finalPath);
  fs.renameSync(tmpPath, finalPath);
}

function findOllamaExe(dir) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findOllamaExe(full);
      if (found) return found;
    } else if (entry.name.toLowerCase() === 'ollama.exe') {
      return full;
    }
  }
  return null;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  fs.mkdirSync(DOWNLOADS, { recursive: true });
  fs.mkdirSync(PARTS_DIR, { recursive: true });

  console.log(`[release] Looking up Ollama ${opts.version}...`);
  const release = await getRelease(opts.version);
  const zipAsset = (release.assets || []).find((a) => a.name === 'ollama-windows-amd64.zip');
  const sumsAsset = (release.assets || []).find((a) => a.name === 'sha256sum.txt');
  if (!zipAsset || !sumsAsset) throw new Error('Release does not contain ollama-windows-amd64.zip / sha256sum.txt');

  const sumsText = await fetchText(sumsAsset.browser_download_url);
  const sumLine = sumsText.split(/\r?\n/).find((l) => l.trim().endsWith(zipAsset.name));
  if (!sumLine) throw new Error(`No checksum for ${zipAsset.name} in sha256sum.txt`);
  const expectedSha = sumLine.trim().split(/\s+/)[0].toLowerCase();
  const total = zipAsset.size;
  const url = zipAsset.browser_download_url;
  const finalPath = path.join(DOWNLOADS, zipAsset.name);
  console.log(`[release] ${release.tag_name}: ${zipAsset.name} (${fmtMB(total)} MB)`);
  console.log(`[sha256]  expected ${expectedSha}`);

  // Reuse an already complete + verified download.
  let needDownload = true;
  if (fs.existsSync(finalPath) && fs.statSync(finalPath).size === total) {
    const have = await sha256File(finalPath);
    if (have === expectedSha) {
      console.log('[ok] Existing downloads\\' + zipAsset.name + ' is complete and verified; skipping download.');
      needDownload = false;
    } else {
      console.log('[warn] Existing zip failed SHA-256 check; downloading a fresh copy.');
      removeIfExists(finalPath);
    }
  }

  if (needDownload) {
    const chunkBytes = opts.chunkMb * 1048576;
    const chunks = [];
    for (let start = 0; start < total; start += chunkBytes) {
      chunks.push({ start, end: Math.min(total - 1, start + chunkBytes - 1) });
    }
    const partCount = chunks.length;
    const useCurl = hasCurl();
    if (!useCurl) console.log('[warn] curl.exe not found; using Node fetch (slower, sequential).');

    fs.mkdirSync(PARTS_DIR, { recursive: true });
    const pending = [];
    for (let i = 0; i < partCount; i++) {
      const { start, end } = chunks[i];
      const size = fs.existsSync(partPath(i)) ? fs.statSync(partPath(i)).size : -1;
      if (size !== end - start + 1) pending.push(i);
    }
    let doneBytes = 0;
    for (let i = 0; i < partCount; i++) {
      const { start, end } = chunks[i];
      if (!pending.includes(i)) doneBytes += end - start + 1;
    }
    console.log(`[download] ${fmtMB(total)} MB in ${partCount} chunks (${opts.chunkMb} MB each), ${pending.length} to fetch, ${opts.connections} parallel connections.`);
    const sessionStartBytes = doneBytes;
    const startedAt = Date.now();
    let completed = partCount - pending.length;
    let next = 0;
    let lastLog = 0;

    const logProgress = (force) => {
      const now = Date.now();
      if (!force && now - lastLog < 10000) return;
      lastLog = now;
      const secs = Math.max(1, (now - startedAt) / 1000);
      const rate = (doneBytes - sessionStartBytes) / secs;
      const remaining = total - doneBytes;
      const eta = rate > 0 ? Math.round(remaining / rate) : 0;
      console.log(`[progress] ${fmtMB(doneBytes)} / ${fmtMB(total)} MB (${completed}/${partCount} chunks) | ${fmtMB(rate)} MB/s | ETA ~${Math.floor(eta / 60)}m${String(eta % 60).padStart(2, '0')}s`);
    };

    async function workerLoop() {
      while (true) {
        const idx = next++;
        if (idx >= pending.length) return;
        const chunkIndex = pending[idx];
        const { start, end } = chunks[chunkIndex];
        const expectedLen = end - start + 1;
        let ok = false;
        let lastErr = null;
        for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
          try {
            await downloadRange(url, start, end, partPath(chunkIndex), useCurl);
            ok = true;
          } catch (e) {
            lastErr = e;
            if (attempt < 3) await sleep(1500 * attempt);
          }
        }
        if (!ok) throw new Error(`Chunk ${chunkIndex} failed after 3 attempts: ${lastErr && lastErr.message}`);
        completed++;
        doneBytes += expectedLen;
        logProgress(false);
      }
    }

    try {
      await Promise.all(Array.from({ length: opts.connections }, () => workerLoop()));
      logProgress(true);
      console.log(`[download] Finished ${fmtMB(total)} MB in ${Math.round((Date.now() - startedAt) / 1000)}s.`);
    } catch (e) {
      logProgress(true);
      console.error(`[error] ${e.message}`);
      console.error('[hint] Re-run the same command to resume from completed chunks.');
      process.exitCode = 1;
      return;
    }

    console.log('[verify] Assembling chunks and checking SHA-256...');
    await assemble(partCount, finalPath);
    const actual = await sha256File(finalPath);
    if (actual !== expectedSha) {
      console.error(`[error] SHA-256 mismatch: expected ${expectedSha}, got ${actual}`);
      console.error('[hint] The download is corrupted. Delete downloads\\' + zipAsset.name + ' and the downloads\\.ollama-parts folder, then run again.');
      process.exitCode = 1;
      return;
    }
    console.log('[ok] SHA-256 verified.');
    removeIfExists(PARTS_DIR);
  }

  if (!opts.extract) {
    console.log(`[done] ${finalPath}`);
    return;
  }

  console.log(`[extract] Extracting into ${TOOLS_DIR} ...`);
  fs.mkdirSync(TOOLS_DIR, { recursive: true });
  const tar = spawnSync('tar.exe', ['-xf', finalPath, '-C', TOOLS_DIR], { stdio: 'inherit' });
  if (tar.status !== 0) {
    console.error('[error] tar.exe extraction failed. You can extract the zip manually into tools\\ollama.');
    process.exitCode = 1;
    return;
  }
  const exe = findOllamaExe(TOOLS_DIR);
  if (!exe) {
    console.error('[error] ollama.exe was not found under tools\\ollama after extraction.');
    process.exitCode = 1;
    return;
  }
  console.log(`[ok] Portable Ollama ready: ${exe}`);
}

main().catch((e) => {
  console.error(`[error] ${e && e.stack ? e.stack : e}`);
  process.exitCode = 1;
});
