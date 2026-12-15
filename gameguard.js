'use strict';
// Nexus game awareness (main process only).
//
// Purpose: do not disturb a game. Before heavy tasks (scans, cleaning, app updates, downloads) Nexus checks whether a
// game seems to be running and asks first.
//
// What it does: it reads the list of running programs (the same list Task Manager shows) and looks at where each
// program lives. A program inside a game library folder (Steam, Epic, Riot, GOG, Ubisoft, EA, Xbox, Rockstar), or a
// known anti-cheat service, means a game is probably running.
// What it never does: it never opens, reads, hooks or changes another program or its memory.
const powershell = require('./powershell');

const CACHE_MS = 8000;

// The first capture group is the game's folder name. Launchers and common always-on tools are left out on purpose.
const LIBRARY_PATTERNS = [
  /\\steamapps\\common\\(?!steamworks shared\\|steamvr\\|wallpaper_engine\\|wallpaper engine\\|steam controller configs\\|steam linux runtime)([^\\]+)\\/i,
  /\\epic games\\(?!launcher\\|epiconlineservices\\|epic online services\\|directxredist\\)([^\\]+)\\/i,
  /\\riot games\\(?!riot client\\)([^\\]+)\\/i,
  /\\gog galaxy\\games\\([^\\]+)\\/i,
  /\\ubisoft game launcher\\games\\([^\\]+)\\/i,
  /\\ea games\\([^\\]+)\\/i,
  /\\xboxgames\\([^\\]+)\\/i,
  /\\rockstar games\\(?!launcher\\|social club\\)([^\\]+)\\/i
];

// Services that normally run only while a protected game is open. (Always-on ones such as Vanguard's vgc.exe are
// left out, because they would make every PC with that game installed look as if a game were always running.)
const ANTI_CHEAT_NAMES = new Set([
  'easyanticheat.exe', 'easyanticheat_eos.exe', 'beservice.exe', 'beservice_x64.exe',
  'pnkbstra.exe', 'pnkbstrb.exe', 'eaanticheat.gameservice.exe'
]);

// Only programs that could be a game are returned, so the answer stays small and quick.
const SCRIPT = "ConvertTo-Json -InputObject @(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -match 'steamapps|epic games|riot games|gog galaxy|ubisoft|ea games|xboxgames|rockstar' -or $_.Name -match 'EasyAntiCheat|BEService|pnkbstr|EAAntiCheat' } | ForEach-Object { [pscustomobject]@{ name = [string]$_.Name; path = [string]$_.ExecutablePath } }) -Compress";

function findGames(processes) {
  const list = Array.isArray(processes) ? processes : processes ? [processes] : [];
  const games = [];
  let antiCheat = false;
  for (const item of list) {
    if (!item) continue;
    const exePath = String(item.path || '');
    const name = String(item.name || '').toLowerCase();
    let matched = false;
    for (const pattern of LIBRARY_PATTERNS) {
      const match = pattern.exec(exePath);
      if (match) {
        matched = true;
        const label = match[1].trim();
        if (label && !games.some(existing => existing.toLowerCase() === label.toLowerCase())) games.push(label);
        break;
      }
    }
    if (!matched && ANTI_CHEAT_NAMES.has(name)) antiCheat = true;
  }
  return { running: games.length > 0 || antiCheat, games: games.slice(0, 3), gameCount: games.length, antiCheat };
}

let cache = null;

async function detect({ force = false } = {}) {
  if (process.platform !== 'win32') return { supported: false, running: false, games: [], gameCount: 0, antiCheat: false };
  if (!force && cache && Date.now() - cache.time < CACHE_MS) return cache.result;
  let result;
  try {
    const output = await powershell.run(SCRIPT, { timeout: 20000, strict: true });
    result = { supported: true, ...findGames(output ? JSON.parse(output) : []), checkedAt: Date.now() };
  } catch (_) {
    // If the list cannot be read, Nexus does not guess. It simply does not block anything.
    result = { supported: true, running: false, games: [], gameCount: 0, antiCheat: false, unknown: true, checkedAt: Date.now() };
  }
  cache = { time: Date.now(), result };
  return result;
}

module.exports = { detect, findGames, SCRIPT, LIBRARY_PATTERNS, ANTI_CHEAT_NAMES };
