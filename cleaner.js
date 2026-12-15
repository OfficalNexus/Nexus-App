'use strict';
// Nexus junk cleaner (main process only).
//
// Safety rules:
//  - The renderer only ever sends a category id. Every path is built here from a fixed
//    whitelist, never from renderer input.
//  - Only the CONTENTS of whitelisted folders are deleted; the folders stay.
//  - Symbolic links / junctions are removed as links and never followed.
//  - Files that are in use or protected are skipped and counted, never forced.
//  - A root that is too shallow or is a protected folder (C:\Windows, C:\Users\me, ...) is refused.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const powershell = require('./powershell');

const MAX_DEPTH = 64;

function env(name) { return process.env[name] || ''; }

function isSafeRoot(target) {
  if (!target || typeof target !== 'string' || !path.isAbsolute(target)) return false;
  const resolved = path.resolve(target);
  const root = path.parse(resolved).root;
  const depth = resolved.slice(root.length).split(path.sep).filter(Boolean).length;
  if (depth < 2) return false;
  const windir = env('SystemRoot') || env('windir');
  const protectedPaths = [
    env('USERPROFILE'), env('HOME'), env('HOMEDRIVE') && env('HOMEPATH') ? env('HOMEDRIVE') + env('HOMEPATH') : '',
    windir, windir && path.join(windir, 'System32'), env('ProgramFiles'), env('ProgramFiles(x86)'),
    env('ProgramData'), env('LOCALAPPDATA'), env('APPDATA'), env('PUBLIC')
  ].filter(Boolean).map(item => path.resolve(item).toLowerCase());
  return !protectedPaths.includes(resolved.toLowerCase());
}

async function safeChildDirs(parent, test) {
  try {
    const entries = await fs.promises.readdir(parent, { withFileTypes: true });
    return entries.filter(entry => entry.isDirectory() && test(entry.name)).map(entry => path.join(parent, entry.name));
  } catch (_) { return []; }
}

async function browserCacheTargets() {
  const local = env('LOCALAPPDATA');
  if (!local) return [];
  const targets = [];
  const chromium = [path.join(local, 'Google', 'Chrome', 'User Data'), path.join(local, 'Microsoft', 'Edge', 'User Data')];
  for (const base of chromium) {
    const profiles = await safeChildDirs(base, name => name === 'Default' || /^Profile \d+$/.test(name));
    for (const profile of profiles) {
      for (const folder of ['Cache', 'Code Cache', 'GPUCache']) targets.push({ dir: path.join(profile, folder) });
    }
  }
  const firefoxProfiles = await safeChildDirs(path.join(local, 'Mozilla', 'Firefox', 'Profiles'), () => true);
  for (const profile of firefoxProfiles) targets.push({ dir: path.join(profile, 'cache2') });
  return targets;
}

function categories() {
  const local = env('LOCALAPPDATA');
  const win = env('SystemRoot') || env('windir');
  const programData = env('ProgramData');
  const userTemp = env('TEMP') || env('TMP') || os.tmpdir();
  const join = (...parts) => (parts.every(Boolean) ? path.join(...parts) : '');
  return [
    {
      id: 'temp-user', label: 'User temp files (%TEMP%)', safety: 'Safe', adminOnly: false, defaultOn: true,
      description: 'Leftover installer and app files in your temp folder. Files in use are skipped.',
      targets: async () => [{ dir: userTemp }]
    },
    {
      id: 'temp-windows', label: 'Windows temp files (C:\\Windows\\Temp)', safety: 'Safe', adminOnly: true, defaultOn: true,
      description: 'System-wide temporary files. Needs administrator.',
      targets: async () => [{ dir: join(win, 'Temp') }]
    },
    {
      id: 'prefetch', label: 'Prefetch files', safety: 'Caution', adminOnly: true, defaultOn: true,
      description: 'Windows rebuilds these automatically. The first launch of some apps may be a little slower.',
      targets: async () => [{ dir: join(win, 'Prefetch'), filter: /\.pf$/i }]
    },
    {
      id: 'thumbnails', label: 'Thumbnail and icon cache', safety: 'Safe', adminOnly: false, defaultOn: true,
      description: 'Explorer picture and icon previews. Windows recreates them. Files Explorer is using are skipped.',
      targets: async () => [{ dir: join(local, 'Microsoft', 'Windows', 'Explorer'), filter: /^(thumbcache|iconcache).*\.db$/i }]
    },
    {
      id: 'windows-update', label: 'Windows Update download cache', safety: 'Caution', adminOnly: true, defaultOn: true,
      description: 'Already-installed update downloads in SoftwareDistribution\\Download.',
      targets: async () => [{ dir: join(win, 'SoftwareDistribution', 'Download') }]
    },
    {
      id: 'crash-reports', label: 'Crash dumps and error reports', safety: 'Safe', adminOnly: false, defaultOn: true,
      description: 'Memory dumps and Windows Error Reporting files.',
      targets: async () => [
        { dir: join(local, 'CrashDumps') },
        { dir: join(win, 'Minidump') },
        { file: join(win, 'MEMORY.DMP') },
        { dir: join(programData, 'Microsoft', 'Windows', 'WER', 'ReportArchive') },
        { dir: join(programData, 'Microsoft', 'Windows', 'WER', 'ReportQueue') }
      ]
    },
    {
      id: 'browser-cache', label: 'Browser caches (Chrome, Edge, Firefox)', safety: 'Caution', adminOnly: false, defaultOn: false,
      description: 'Cached web files only. Logins, history and bookmarks are kept. Close your browser first for best results.',
      targets: browserCacheTargets
    },
    {
      id: 'recycle-bin', label: 'Recycle Bin', safety: 'Permanent', adminOnly: false, defaultOn: false, special: 'recycle',
      description: 'Permanently deletes everything in the Recycle Bin. This cannot be undone.'
    },
    {
      id: 'dns-cache', label: 'DNS cache', safety: 'Safe', adminOnly: false, defaultOn: true, special: 'dns',
      description: 'Clears the saved DNS lookups. Nothing is deleted from disk.'
    },
    {
      id: 'delivery-cache', label: 'Delivery Optimization cache', safety: 'Caution', adminOnly: true, defaultOn: false,
      description: 'Windows update sharing cache. Windows can download needed data again. Needs administrator.',
      targets: async () => [{ dir: join(programData, 'Microsoft', 'Windows', 'DeliveryOptimization', 'Cache') }]
    },
    {
      id: 'shader-cache', label: 'DirectX shader caches', safety: 'Caution', adminOnly: false, defaultOn: false,
      description: 'Graphics shader cache files. Games may stutter briefly while shaders are rebuilt.',
      targets: async () => [
        { dir: join(local, 'D3DSCache') },
        { dir: join(local, 'NVIDIA', 'DXCache') },
        { dir: join(local, 'NVIDIA', 'GLCache') },
        { dir: join(local, 'AMD', 'DxCache') },
        { dir: join(local, 'AMD', 'GLCache') }
      ]
    }
  ];
}

function emptyStats() { return { files: 0, bytes: 0, skipped: 0 }; }

async function removeFile(full, stats, size) {
  try { await fs.promises.unlink(full); }
  catch (error) {
    if (error.code === 'ENOENT') return;
    if (error.code === 'EPERM' || error.code === 'EACCES') {
      try { await fs.promises.chmod(full, 0o666); await fs.promises.unlink(full); }
      catch (_) { stats.skipped++; return; }
    } else { stats.skipped++; return; }
  }
  stats.files++;
  stats.bytes += size;
}

async function walk(dir, stats, { dryRun, filter, top = true, depth = 0 }) {
  if (depth > MAX_DEPTH) { stats.skipped++; return; }
  let entries;
  try { entries = await fs.promises.readdir(dir, { withFileTypes: true }); }
  catch (error) { if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') stats.skipped++; return; }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (top && filter && (!entry.isFile() || !filter.test(entry.name))) continue;
    if (entry.isSymbolicLink()) {
      if (dryRun) continue;
      try { await fs.promises.unlink(full); }
      catch (_) { try { await fs.promises.rmdir(full); } catch (__) { stats.skipped++; } }
    } else if (entry.isDirectory()) {
      await walk(full, stats, { dryRun, top: false, depth: depth + 1 });
      if (!dryRun) { try { await fs.promises.rmdir(full); } catch (_) { /* still has files in use */ } }
    } else {
      let size = 0;
      try { size = (await fs.promises.lstat(full)).size; } catch (_) { stats.skipped++; continue; }
      if (dryRun) { stats.files++; stats.bytes += size; }
      else await removeFile(full, stats, size);
    }
  }
}

async function processTarget(target, stats, dryRun) {
  if (target.file) {
    if (!isSafeRoot(path.dirname(target.file))) return;
    let size;
    try { size = (await fs.promises.lstat(target.file)).size; } catch (_) { return; }
    if (dryRun) { stats.files++; stats.bytes += size; }
    else await removeFile(target.file, stats, size);
    return;
  }
  if (!target.dir || !isSafeRoot(target.dir)) return;
  let real;
  try { real = await fs.promises.realpath(target.dir); } catch (_) { return; }
  if (!isSafeRoot(real)) { stats.skipped++; return; }
  await walk(real, stats, { dryRun, filter: target.filter });
}

const runPowerShell = script => powershell.run(script, { timeout: 120000, strict: false });

let adminCache = null;
async function isAdmin() {
  if (process.platform !== 'win32') return false;
  if (adminCache !== null) return adminCache;
  try {
    const out = await runPowerShell('([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)');
    adminCache = out.trim().toLowerCase() === 'true';
  } catch (_) { adminCache = false; }
  return adminCache;
}

async function recycleInfo() {
  try {
    const out = await runPowerShell("$items=(New-Object -ComObject Shell.Application).NameSpace(0xA).Items(); $sum=0; foreach($i in $items){$sum+=[int64]$i.Size}; [PSCustomObject]@{Count=@($items).Count;Size=$sum} | ConvertTo-Json -Compress");
    const parsed = JSON.parse(out || '{}');
    return { files: Number(parsed.Count) || 0, bytes: Number(parsed.Size) || 0 };
  } catch (_) { return { files: 0, bytes: 0 }; }
}

function publicInfo(category, extra) {
  return { id: category.id, label: category.label, safety: category.safety || 'Caution', description: category.description, adminOnly: category.adminOnly, defaultOn: category.defaultOn, ...extra };
}

async function scan() {
  if (process.platform !== 'win32') return { supported: false, isAdmin: false, categories: [], message: 'Cleaning is available in the Windows build.' };
  const admin = await isAdmin();
  const list = [];
  for (const category of categories()) {
    if (category.special === 'dns') { list.push(publicInfo(category, { files: null, bytes: null })); continue; }
    if (category.special === 'recycle') { list.push(publicInfo(category, await recycleInfo())); continue; }
    const stats = emptyStats();
    for (const target of await category.targets()) await processTarget(target, stats, true);
    list.push(publicInfo(category, { files: stats.files, bytes: stats.bytes }));
  }
  return { supported: true, isAdmin: admin, categories: list, message: '' };
}

async function clean(id) {
  if (process.platform !== 'win32') return { id, ok: false, message: 'Cleaning is available in the Windows build.' };
  const category = categories().find(item => item.id === id);
  if (!category) return { id, ok: false, message: 'Unknown cleaning option.' };
  if (category.adminOnly && !(await isAdmin())) return { id, ok: false, message: 'Run Nexus as administrator to clean this.' };
  if (category.special === 'dns') {
    return new Promise(resolve => execFile(path.win32.join(env('SystemRoot') || env('windir') || 'C:\\Windows', 'System32', 'ipconfig.exe'), ['/flushdns'], { windowsHide: true, timeout: 30000 },
      error => resolve({ id, ok: !error, files: 0, bytes: 0, skipped: 0, message: error ? 'DNS cache could not be cleared.' : 'DNS cache cleared.' })));
  }
  if (category.special === 'recycle') {
    const before = await recycleInfo();
    try {
      await runPowerShell('Clear-RecycleBin -Force -ErrorAction SilentlyContinue');
      const after = await recycleInfo();
      return { id, ok: true, files: Math.max(0, before.files - after.files), bytes: Math.max(0, before.bytes - after.bytes), skipped: after.files, message: 'Recycle Bin emptied.' };
    } catch (_) { return { id, ok: false, message: 'The Recycle Bin could not be emptied.' }; }
  }
  const stats = emptyStats();
  for (const target of await category.targets()) await processTarget(target, stats, false);
  return { id, ok: true, files: stats.files, bytes: stats.bytes, skipped: stats.skipped,
    message: stats.skipped ? `${stats.skipped} item${stats.skipped === 1 ? ' was' : 's were'} in use or protected and left alone.` : 'Done.' };
}

module.exports = { scan, clean, isAdmin, isSafeRoot, categories, _walk: walk, _emptyStats: emptyStats };
