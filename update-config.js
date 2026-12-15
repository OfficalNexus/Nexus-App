'use strict';
// Update preferences that the main process needs before any window exists (for the startup update check).
// Stored as a tiny JSON file in the app's data folder.
const fs = require('fs');
const path = require('path');

const FILE_NAME = 'nexus-config.json';
const DEFAULTS = Object.freeze({ betaUpdates: false, appUpdatesConsent: false, gameGuard: true, automaticUpdateChecks: false, startWithWindows: false, startMinimized: false, openAutomatically: true, closeToTray: false, rememberWindowBounds: false, showNotifications: true, openLastPage: false, pauseBackgroundWhileGaming: true, windowBounds: null });

function configPath(dir) { return path.join(dir, FILE_NAME); }

function loadConfig(dir) {
  try {
    const raw = JSON.parse(fs.readFileSync(configPath(dir), 'utf8'));
    const bounds = raw && raw.windowBounds;
    const windowBounds = bounds && Number.isFinite(bounds.x) && Number.isFinite(bounds.y) && Number.isFinite(bounds.width) && Number.isFinite(bounds.height) ? { x: Math.round(bounds.x), y: Math.round(bounds.y), width: Math.round(bounds.width), height: Math.round(bounds.height) } : null;
    return { betaUpdates: Boolean(raw) && raw.betaUpdates === true, appUpdatesConsent: Boolean(raw) && raw.appUpdatesConsent === true, gameGuard: !raw || raw.gameGuard !== false, automaticUpdateChecks: Boolean(raw) && raw.automaticUpdateChecks === true, startWithWindows: Boolean(raw) && raw.startWithWindows === true, startMinimized: Boolean(raw) && raw.startMinimized === true, openAutomatically: !raw || raw.openAutomatically !== false, closeToTray: Boolean(raw) && raw.closeToTray === true, rememberWindowBounds: Boolean(raw) && raw.rememberWindowBounds === true, showNotifications: !raw || raw.showNotifications !== false, openLastPage: Boolean(raw) && raw.openLastPage === true, pauseBackgroundWhileGaming: !raw || raw.pauseBackgroundWhileGaming !== false, windowBounds };
  } catch (_) {
    return { ...DEFAULTS };
  }
}

function saveConfig(dir, config) {
  fs.mkdirSync(dir, { recursive: true });
  const target = configPath(dir);
  const temp = `${target}.tmp`;
  const bounds = config.windowBounds && Number.isFinite(config.windowBounds.x) && Number.isFinite(config.windowBounds.y) && Number.isFinite(config.windowBounds.width) && Number.isFinite(config.windowBounds.height) ? { x: Math.round(config.windowBounds.x), y: Math.round(config.windowBounds.y), width: Math.round(config.windowBounds.width), height: Math.round(config.windowBounds.height) } : null;
  fs.writeFileSync(temp, JSON.stringify({ betaUpdates: config.betaUpdates === true, appUpdatesConsent: config.appUpdatesConsent === true, gameGuard: config.gameGuard !== false, automaticUpdateChecks: config.automaticUpdateChecks === true, startWithWindows: config.startWithWindows === true, startMinimized: config.startMinimized === true, openAutomatically: config.openAutomatically !== false, closeToTray: config.closeToTray === true, rememberWindowBounds: config.rememberWindowBounds === true, showNotifications: config.showNotifications !== false, openLastPage: config.openLastPage === true, pauseBackgroundWhileGaming: config.pauseBackgroundWhileGaming !== false, windowBounds: bounds }, null, 2));
  fs.renameSync(temp, target);
}

module.exports = { loadConfig, saveConfig, configPath, DEFAULTS };
