// Run with: node test-updates.js   (needs `npm ci` first)
// Checks the beta-channel behaviour using electron-updater's real GitHub provider with simulated GitHub responses.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const updateConfig = require('./update-config');

function atom(entries) {
  return `<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"><id>tag:github.com,2008:/o/r/releases</id>${entries.map(e => `<entry><id>tag:github.com,2008:Repository/1/${e.tag}</id><updated>${e.updated}</updated><link rel="alternate" type="text/html" href="https://github.com/o/r/releases/tag/${e.tag}"/><title>${e.tag}</title><content type="html">Notes for ${e.tag}</content></entry>`).join('')}</feed>`;
}
const yml = version => `version: ${version}\nfiles:\n  - url: Nexus-Setup-${version}.exe\n    sha512: AAAA\n    size: 1\npath: Nexus-Setup-${version}.exe\nsha512: AAAA\nreleaseDate: '2026-12-03T00:00:00.000Z'\n`;

async function latestFor({ allowPrerelease, releases, stableTag, current = '2.2.0' }) {
  const { GitHubProvider } = require('electron-updater/out/providers/GitHubProvider');
  const requests = [];
  const executor = { request: async options => {
    requests.push(options.path);
    if (options.path.endsWith('/releases.atom')) return atom(releases);
    if (options.path.endsWith('/releases/latest')) return JSON.stringify({ tag_name: stableTag });
    const match = /\/download\/(v[^/]+)\/latest\.yml$/.exec(options.path);
    if (match) return yml(match[1].slice(1));
    throw Object.assign(new Error('unexpected request ' + options.path), { statusCode: 404 });
  } };
  const updater = { allowPrerelease, channel: null, currentVersion: current, fullChangelog: false };
  const provider = new GitHubProvider({ provider: 'github', owner: 'o', repo: 'r' }, updater, { executor, platform: 'win32', isUseMultipleRangeRequest: false });
  const info = await provider.getLatestVersion();
  return { version: info.version, requests };
}

(async () => {
  // ---- settings file ----
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-cfg-'));
  assert.deepStrictEqual(updateConfig.loadConfig(dir), { betaUpdates: false, appUpdatesConsent: false, gameGuard: true, automaticUpdateChecks: false, startWithWindows: false, startMinimized: false, openAutomatically: true, closeToTray: false, rememberWindowBounds: false, showNotifications: true, openLastPage: false, pauseBackgroundWhileGaming: true, windowBounds: null }, 'missing file means stable and automatic checks off');
  updateConfig.saveConfig(dir, { betaUpdates: true, appUpdatesConsent: false, gameGuard: true, automaticUpdateChecks: true });
  assert.deepStrictEqual(updateConfig.loadConfig(dir), { betaUpdates: true, appUpdatesConsent: false, gameGuard: true, automaticUpdateChecks: true, startWithWindows: false, startMinimized: false, openAutomatically: true, closeToTray: false, rememberWindowBounds: false, showNotifications: true, openLastPage: false, pauseBackgroundWhileGaming: true, windowBounds: null });
  updateConfig.saveConfig(dir, { betaUpdates: false, appUpdatesConsent: false, gameGuard: true });
  assert.deepStrictEqual(updateConfig.loadConfig(dir), { betaUpdates: false, appUpdatesConsent: false, gameGuard: true, automaticUpdateChecks: false, startWithWindows: false, startMinimized: false, openAutomatically: true, closeToTray: false, rememberWindowBounds: false, showNotifications: true, openLastPage: false, pauseBackgroundWhileGaming: true, windowBounds: null });
  fs.writeFileSync(updateConfig.configPath(dir), '{ not json');
  assert.deepStrictEqual(updateConfig.loadConfig(dir), { betaUpdates: false, appUpdatesConsent: false, gameGuard: true, automaticUpdateChecks: false, startWithWindows: false, startMinimized: false, openAutomatically: true, closeToTray: false, rememberWindowBounds: false, showNotifications: true, openLastPage: false, pauseBackgroundWhileGaming: true, windowBounds: null }, 'corrupt file falls back to stable');
  fs.writeFileSync(updateConfig.configPath(dir), JSON.stringify({ betaUpdates: 'yes' }));
  assert.deepStrictEqual(updateConfig.loadConfig(dir), { betaUpdates: false, appUpdatesConsent: false, gameGuard: true, automaticUpdateChecks: false, startWithWindows: false, startMinimized: false, openAutomatically: true, closeToTray: false, rememberWindowBounds: false, showNotifications: true, openLastPage: false, pauseBackgroundWhileGaming: true, windowBounds: null }, 'only a real true enables beta');
  updateConfig.saveConfig(dir, { betaUpdates: false, appUpdatesConsent: true });
  assert.deepStrictEqual(updateConfig.loadConfig(dir), { betaUpdates: false, appUpdatesConsent: true, gameGuard: true, automaticUpdateChecks: false, startWithWindows: false, startMinimized: false, openAutomatically: true, closeToTray: false, rememberWindowBounds: false, showNotifications: true, openLastPage: false, pauseBackgroundWhileGaming: true, windowBounds: null }, 'the winget consent is remembered');
  updateConfig.saveConfig(dir, { betaUpdates: true });
  assert.strictEqual(updateConfig.loadConfig(dir).appUpdatesConsent, false, 'saving without consent clears it');
  updateConfig.saveConfig(dir, { betaUpdates: false, gameGuard: false });
  assert.strictEqual(updateConfig.loadConfig(dir).gameGuard, false, 'game awareness can be turned off and stays off');
  updateConfig.saveConfig(dir, { betaUpdates: false });
  assert.strictEqual(updateConfig.loadConfig(dir).gameGuard, true, 'game awareness is on unless it was turned off');
  fs.rmSync(dir, { recursive: true, force: true });

  // ---- staged rollout ----
  // Stage 1: v2.3.0 is a pre-release. v2.2.0 is still the latest full release.
  const stage1 = [{ tag: 'v2.3.0', updated: '2026-12-03T10:00:00Z' }, { tag: 'v2.2.0', updated: '2026-12-02T10:00:00Z' }];
  const stable1 = await latestFor({ allowPrerelease: false, releases: stage1, stableTag: 'v2.2.0' });
  assert.strictEqual(stable1.version, '2.2.0', 'stable users must NOT see the pre-release');
  const beta1 = await latestFor({ allowPrerelease: true, releases: stage1, stableTag: 'v2.2.0' });
  assert.strictEqual(beta1.version, '2.3.0', 'beta users see the pre-release first');

  // Stage 2: the release is promoted, so /releases/latest now points at v2.3.0.
  const stable2 = await latestFor({ allowPrerelease: false, releases: stage1, stableTag: 'v2.3.0' });
  assert.strictEqual(stable2.version, '2.3.0', 'after promotion everyone gets it');
  const beta2 = await latestFor({ allowPrerelease: true, releases: stage1, stableTag: 'v2.3.0' });
  assert.strictEqual(beta2.version, '2.3.0');

  // A beta user who is already on the newest version sees no newer one.
  const beta3 = await latestFor({ allowPrerelease: true, releases: stage1, stableTag: 'v2.2.0', current: '2.3.0' });
  assert.strictEqual(beta3.version, '2.3.0');
  console.log('update tests passed');
})().catch(error => { console.error(error); process.exit(1); });
