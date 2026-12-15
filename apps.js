'use strict';
// Nexus app updates (main process only).
//
// Uses winget (Windows Package Manager), which ships with Windows 10 and 11, to find apps that have a newer version
// and to update them. Nexus never downloads or runs installers itself. winget does that.
//
// Safety rules:
//  - winget is started with an argument list, never through a shell.
//  - The window can only ask to update an id that appeared in Nexus's own latest scan, and the id must look like a
//    normal winget package id. Rows that were cut off or look odd are shown but never updated.
//  - Nothing is accepted or installed until the person has clicked the button that says so.
const { spawn } = require('child_process');
const path = require('path');

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._+\-]{1,127}$/;
const SOURCE_PATTERN = /^[A-Za-z0-9_\-]{2,30}$/;
const CACHE_MS = 5 * 60 * 1000;
const MAX_OUTPUT = 2 * 1024 * 1024;

// ---------------------------------------------------------------------------------------------
// Reading winget's table (pure functions, covered by test-apps.js)
// ---------------------------------------------------------------------------------------------
function cleanLine(line) {
  let text = String(line).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
  if (text.includes('\r')) text = text.split('\r').filter(part => part.trim() !== '').pop() || '';
  return text.replace(/[\u0000-\u0008\u000B-\u001F]/g, '').replace(/\s+$/, '');
}

// The table looks like: a header line, a line of dashes, then one row per app. Columns are separated by two or more
// spaces, so this works in any Windows language and does not depend on the header words.
function parseUpgradeTable(output) {
  const lines = String(output || '').split('\n').map(cleanLine);
  const dashIndex = lines.findIndex(line => /^[\-\u2500\u2501\u2504\u2505\u2508\u2509]{5,}$/.test(line.trim()));
  if (dashIndex < 1) return { entries: [], foundTable: false };
  let headerIndex = dashIndex - 1;
  while (headerIndex >= 0 && lines[headerIndex].trim() === '') headerIndex--;
  if (headerIndex < 0) return { entries: [], foundTable: false };
  const header = lines[headerIndex].trim();
  const paddedColumns = header.split(/\s{2,}/).length;
  const compactColumns = header.split(/\s+/).length;
  const columns = paddedColumns >= 4 && paddedColumns <= 5 ? paddedColumns : compactColumns;
  if (columns < 4 || columns > 8) return { entries: [], foundTable: false };

  const entries = [];
  const seen = new Set();
  for (let index = dashIndex + 1; index < lines.length; index++) {
    const row = lines[index].trim();
    if (row === '') break; // a second table (for example apps that need explicit targeting) is ignored
    const parts = row.split(/\s{2,}/);
    if (parts.length < columns - 1) {
      // Some winget builds/locales collapse table padding to single spaces. Find the package ID
      // and read the two version fields from the right instead of trusting column spacing.
      const tokens = row.split(/\s+/);
      const idCandidates = tokens.map((token, tokenIndex) => ({ token, tokenIndex })).filter(({ token, tokenIndex }) => tokenIndex > 0 && ID_PATTERN.test(token));
      const idMatch = idCandidates.find(({ token }) => token.includes('.') || token.includes('+')) || idCandidates[0];
      const idIndex = idMatch ? idMatch.tokenIndex : -1;
      if (idIndex < 1 || tokens.length - idIndex < 3) break; // footer such as "4 upgrades available."
      const tail = tokens.slice(idIndex + 1);
      const source = tail.length >= 3 && SOURCE_PATTERN.test(tail[tail.length - 1]) ? tail[tail.length - 1] : '';
      const name = tokens.slice(0, idIndex).join(' ');
      const id = tokens[idIndex];
      const version = tail[0];
      const available = tail[1];
      const cleanVersion = value => String(value).replace(/^[<>]\s*/, '');
      const cut = name.includes('\u2026') || id.includes('\u2026');
      const canUpdate = !cut && ID_PATTERN.test(id) && (!source || SOURCE_PATTERN.test(source));
      const key = `${id}|${source}`;
      if (!seen.has(key) && name && version && available) {
        seen.add(key);
        entries.push({ id, name, source, version: cleanVersion(version), available: cleanVersion(available), canUpdate, note: canUpdate ? '' : (cut ? 'The name was cut off, so Nexus will not update this one. Use \"winget upgrade\" in Terminal.' : 'This kind of app has to be updated in Windows Settings or in the app itself.') });
      }
      continue;
    }
    // A row whose Source cell is empty has one part fewer than the header. Read it as having no source.
    const width = parts.length === columns - 1 && columns === 5 ? 4 : columns;
    const tail = parts.slice(parts.length - (width - 1));
    const name = parts.slice(0, parts.length - (width - 1)).join(' ');
    const [id, version, available, source = ''] = tail;
    if (!name || !id || !version || !available) continue;
    const cleanVersion = value => String(value).replace(/^[<>]\s*/, '');
    const cut = name.includes('\u2026') || id.includes('\u2026');
    const canUpdate = !cut && ID_PATTERN.test(id) && (!source || SOURCE_PATTERN.test(source));
    const key = `${id}|${source}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({
      id, name, source, version: cleanVersion(version), available: cleanVersion(available), canUpdate,
      note: canUpdate ? '' : (cut ? 'The name was cut off, so Nexus will not update this one. Use "winget upgrade" in Terminal.' : 'This kind of app has to be updated in Windows Settings or in the app itself.')
    });
  }
  return { entries, foundTable: true };
}


function parseUpgradeJson(output) {
  const text = String(output || '').trim();
  if (!text) return { entries: [], foundJson: false };
  const candidates = [text];
  const firstObject = Math.min(...[text.indexOf('{'), text.indexOf('[')].filter(index => index >= 0));
  if (Number.isFinite(firstObject) && firstObject > 0) candidates.push(text.slice(firstObject));
  let value = null;
  for (const candidate of candidates) {
    try { value = JSON.parse(candidate); break; } catch (_) { /* winget may prefix JSON with status text */ }
  }
  if (value === null) {
    for (const line of text.split(/\r?\n/)) {
      try { value = JSON.parse(line); break; } catch (_) { /* try the next JSON line */ }
    }
  }
  if (value === null) return { entries: [], foundJson: false };
  const entries = [];
  const seen = new Set();
  const keyOf = object => Object.keys(object).reduce((map, key) => { map[key.toLowerCase().replace(/[^a-z]/g, '')] = object[key]; return map; }, {});
  const visit = node => {
    if (Array.isArray(node)) { node.forEach(visit); return; }
    if (!node || typeof node !== 'object') return;
    const fields = keyOf(node);
    const id = fields.packageidentifier || fields.packageid || fields.id || fields.identifier;
    const name = fields.name || fields.packagename || fields.displayname;
    const version = fields.installedversion || fields.version || fields.packageversion;
    const available = fields.availableversion || fields.upgradeversion || fields.latestversion;
    const source = fields.source || fields.sourcename || '';
    if (typeof id === 'string' && typeof version === 'string' && typeof available === 'string' && ID_PATTERN.test(id)) {
      const clean = value => String(value).replace(/^[<>]\s*/, '');
      const cut = String(name || '').includes('\u2026') || id.includes('\u2026');
      const sourceText = typeof source === 'string' ? source : '';
      const canUpdate = !cut && (!sourceText || SOURCE_PATTERN.test(sourceText));
      const key = `${id}|${sourceText}`;
      if (!seen.has(key)) {
        seen.add(key);
        entries.push({ id, name: String(name || id), source: sourceText, version: clean(version), available: clean(available), canUpdate,
          note: canUpdate ? '' : (cut ? 'The name was cut off, so Nexus will not update this one. Use "winget upgrade" in Terminal.' : 'This kind of app has to be updated in Windows Settings or in the app itself.') });
      }
    }
    Object.values(node).forEach(value => { if (value && typeof value === 'object') visit(value); });
  };
  visit(value);
  return { entries, foundJson: true };
}

function parsePercent(text) {
  const matches = [...String(text || '').matchAll(/(\d{1,3})\s*%/g)];
  if (!matches.length) return null;
  return Math.max(0, Math.min(100, Number(matches[matches.length - 1][1])));
}

const CODE = {
  UPDATE_NOT_APPLICABLE: 0x8A15002B, NO_APPLICATIONS_FOUND: 0x8A150014, DOWNLOAD_FAILED: 0x8A150008,
  HASH_MISMATCH: 0x8A150011, PROHIBITS_ELEVATION: 0x8A150056, RESTART_TO_FINISH: 0x8A150109, RESTART_BEFORE_INSTALL: 0x8A15010A
};

function describeExit(rawCode) {
  const code = typeof rawCode === 'number' ? rawCode >>> 0 : null; // Windows exit codes can arrive negative
  if (code === 0) return { ok: true, restart: false, message: 'Updated.' };
  if (code === CODE.UPDATE_NOT_APPLICABLE) return { ok: true, restart: false, message: 'Already up to date.' };
  if (code === CODE.RESTART_TO_FINISH) return { ok: true, restart: true, message: 'Updated. Restart Windows to finish.' };
  if (code === CODE.RESTART_BEFORE_INSTALL) return { ok: false, restart: true, message: 'Restart Windows first, then try again.' };
  if (code === CODE.NO_APPLICATIONS_FOUND) return { ok: false, restart: false, message: 'winget could not find this app any more. Try checking again.' };
  if (code === CODE.DOWNLOAD_FAILED) return { ok: false, restart: false, message: 'The download failed. Check your internet connection and try again.' };
  if (code === CODE.HASH_MISMATCH) return { ok: false, restart: false, message: 'The download did not match its checksum, so it was not installed. Try again later.' };
  if (code === CODE.PROHIBITS_ELEVATION) return { ok: false, restart: false, message: 'This installer refuses to run as administrator. Update it from inside the app instead.' };
  const hex = code === null ? 'unknown' : `0x${code.toString(16).toUpperCase()}`;
  return { ok: false, restart: false, message: `winget could not update it (code ${hex}). If the app is open, close it and try again.` };
}

// ---------------------------------------------------------------------------------------------
// Running winget
// ---------------------------------------------------------------------------------------------
function candidates() {
  const list = ['winget'];
  if (process.env.LOCALAPPDATA) list.push(path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WindowsApps', 'winget.exe'));
  return list;
}

function runOnce(exe, args, timeout, onData) {
  return new Promise(resolve => {
    let output = '';
    let done = false;
    let child;
    const finish = value => { if (!done) { done = true; clearTimeout(timer); resolve(value); } };
    const timer = setTimeout(() => { try { child.kill(); } catch (_) { /* Already gone. */ } finish({ code: null, output, timedOut: true }); }, timeout);
    try { child = spawn(exe, args, { windowsHide: true }); }
    catch (_) { finish({ missing: true, output: '' }); return; }
    const take = chunk => {
      if (output.length < MAX_OUTPUT) output += chunk;
      if (onData) { try { onData(chunk); } catch (_) { /* Progress is optional. */ } }
    };
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
    child.stdout.on('data', take); child.stderr.on('data', take);
    child.on('error', error => finish(error && error.code === 'ENOENT' ? { missing: true, output: '' } : { code: null, output, failed: true }));
    child.on('close', code => finish({ code, output }));
  });
}

async function runWinget(args, { timeout = 180000, onData } = {}) {
  for (const exe of candidates()) {
    const result = await runOnce(exe, args, timeout, onData);
    if (!result.missing) return result;
  }
  return { missing: true, output: '' };
}

// ---------------------------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------------------------
let cache = null;       // { time, result }
let lastEntries = [];   // ids Nexus may update, from its own latest scan
let updating = false;

function invalidate() { cache = null; }

async function check({ accept = false, force = false, timeout = 180000 } = {}) {
  if (process.platform !== 'win32') return { supported: false, entries: [], message: 'App updates are available in the Windows build.' };
  if (!force && cache && Date.now() - cache.time < CACHE_MS) return cache.result;
  const base = ['upgrade', '--include-unknown'];
  if (accept) base.push('--accept-source-agreements');
  let run = await runWinget([...base, '--disable-interactivity'], { timeout });
  if (!run.missing && !run.timedOut && run.code !== 0 && !parseUpgradeTable(run.output).foundTable && /disable-interactivity/i.test(run.output || '')) {
    run = await runWinget(base, { timeout }); // very old winget that does not know that option
  }
  // Newer winget versions expose the same data through `list --upgrade-available`; use it
  // when the upgrade table is absent or could not be parsed. This catches Store apps and
  // builds whose table padding/localization differs from the normal upgrade command.
  let parsed = parseUpgradeTable(run.output);
  if (!run.missing && !run.timedOut && !parsed.entries.length) {
    const jsonArgs = ['list', '--upgrade-available', '--output', 'json'];
    if (accept) jsonArgs.push('--accept-source-agreements');
    const jsonRun = await runWinget([...jsonArgs, '--disable-interactivity'], { timeout });
    const json = parseUpgradeJson(jsonRun.output);
    if (json.entries.length) { run = jsonRun; parsed = json; }
  }
  if (!run.missing && !run.timedOut && !parsed.entries.length && !parsed.foundTable && !parsed.foundJson) {
    const listArgs = ['list', '--upgrade-available'];
    if (accept) listArgs.push('--accept-source-agreements');
    const listRun = await runWinget([...listArgs, '--disable-interactivity'], { timeout });
    if (!listRun.missing && !listRun.timedOut) { run = listRun; parsed = parseUpgradeTable(run.output); }
  }
  if (run.missing) return { supported: true, missing: true, entries: [], message: 'Windows Package Manager (winget) was not found on this PC. Install or repair "App Installer" from the Microsoft Store.' };
  if (run.timedOut) return { supported: true, error: true, entries: [], message: 'winget took too long to answer. Please try again.' };
  const code = typeof run.code === 'number' ? run.code >>> 0 : null;
  if (!parsed.foundTable && code !== 0 && code !== CODE.NO_APPLICATIONS_FOUND) {
    const hex = code === null ? 'unknown' : `0x${code.toString(16).toUpperCase()}`;
    return { supported: true, error: true, entries: [], message: `winget could not check for updates (code ${hex}).` };
  }
  const result = { supported: true, entries: parsed.entries, checkedAt: Date.now(), message: '' };
  cache = { time: Date.now(), result };
  lastEntries = parsed.entries;
  return result;
}

async function update(id, onProgress = () => {}) {
  if (process.platform !== 'win32') return { ok: false, message: 'App updates are available in the Windows build.' };
  const entry = lastEntries.find(item => item.id === String(id));
  if (!entry || !entry.canUpdate || !ID_PATTERN.test(entry.id)) return { ok: false, message: 'That app is no longer in the list. Check again.' };
  if (updating) return { ok: false, busy: true, message: 'Another update is already running.' };
  updating = true;
  try {
    const args = ['upgrade', '--id', entry.id, '--exact'];
    if (entry.source && SOURCE_PATTERN.test(entry.source)) args.push('--source', entry.source);
    args.push('--silent', '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity');
    let lastSent = 0;
    const run = await runWinget(args, {
      timeout: 30 * 60 * 1000,
      onData: chunk => {
        const percent = parsePercent(chunk);
        const now = Date.now();
        if (percent !== null && now - lastSent > 250) { lastSent = now; onProgress({ percent }); }
      }
    });
    if (run.missing) return { ok: false, message: 'Windows Package Manager (winget) was not found on this PC.' };
    if (run.timedOut) return { ok: false, message: 'The update took too long and was stopped.' };
    invalidate();
    return describeExit(run.code);
  } finally {
    updating = false;
  }
}

module.exports = { check, update, invalidate, parseUpgradeTable, parseUpgradeJson, parsePercent, describeExit, ID_PATTERN, CODE };
