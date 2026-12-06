'use strict';
// Update preferences that the main process needs before any window exists (for the startup update check).
// Stored as a tiny JSON file in the app's data folder.
const fs = require('fs');
const path = require('path');

const FILE_NAME = 'nexus-config.json';
const DEFAULTS = Object.freeze({ betaUpdates: false, appUpdatesConsent: false });

function configPath(dir) { return path.join(dir, FILE_NAME); }

function loadConfig(dir) {
  try {
    const raw = JSON.parse(fs.readFileSync(configPath(dir), 'utf8'));
    return { betaUpdates: Boolean(raw) && raw.betaUpdates === true, appUpdatesConsent: Boolean(raw) && raw.appUpdatesConsent === true };
  } catch (_) {
    return { ...DEFAULTS };
  }
}

function saveConfig(dir, config) {
  fs.mkdirSync(dir, { recursive: true });
  const target = configPath(dir);
  const temp = `${target}.tmp`;
  fs.writeFileSync(temp, JSON.stringify({ betaUpdates: config.betaUpdates === true, appUpdatesConsent: config.appUpdatesConsent === true }, null, 2));
  fs.renameSync(temp, target);
}

module.exports = { loadConfig, saveConfig, configPath, DEFAULTS };
