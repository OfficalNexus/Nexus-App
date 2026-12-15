// Run with: node test-safety.js   (a static audit of the source; no Windows or dependencies needed)
// It backs up the promises shown in Settings: Nexus does not inject code, read other programs' memory, install
// drivers, hook input, start with Windows by itself, or use the network except for updates.
const assert = require('assert');
const fs = require('fs');

const CODE = ['main.js', 'preload.js', 'renderer.js', 'ui.js', 'cleaner.js', 'health.js', 'startup.js', 'apps.js', 'gameguard.js', 'powershell.js', 'update-config.js', 'splash.js', 'splash-preload.js', 'game-profiles.js', 'i18n.js'].filter(file => fs.existsSync(file));

// Full-line comments may talk about forbidden things (to explain why they are avoided), so they are not scanned.
function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(line => !/^\s*\/\//.test(line)).join('\n');
}

const RULES = [
  [/ReadProcessMemory|WriteProcessMemory|VirtualAllocEx|CreateRemoteThread|NtCreateThreadEx|QueueUserAPC|SetWindowsHookEx|NtSetInformationProcess|OpenProcess|MiniDumpWriteDump/i, 'reads or changes other programs (memory, threads, hooks)'],
  [/\bLoadLibrary|DllImport|Add-Type|\[System\.Reflection\.Assembly\]::Load/i, 'loads native or compiled code'],
  [/Invoke-Expression|\biex\b|DownloadString|DownloadFile|Invoke-WebRequest|Invoke-RestMethod|Net\.WebClient|Start-BitsTransfer|certutil/i, 'downloads and runs things'],
  [/-EncodedCommand|-ExecutionPolicy|-WindowStyle|\s-enc\s|\s-ep\s/i, 'uses PowerShell flags that security tools distrust'],
  [/taskkill|Stop-Process|\bprocess\.kill\b|\.terminate\(/i, 'ends other programs'],
  [/New-Service|sc\.exe|bcdedit|pnputil|driverquery|devcon|Install-Driver/i, 'touches services, boot settings or drivers'],
  [/ffi-napi|koffi|node-ffi|node-gyp|\.node['"]/i, 'uses native add-ons'],
  [/\beval\(|new Function\(/, 'runs text as code'],
  [/\bfetch\(|XMLHttpRequest|new WebSocket|net\.request|https?\.request|net\.connect|dgram|require\(['"]net['"]\)|require\(['"]https?['"]\)/i, 'makes its own network connections'],
  [/nodeIntegration:\s*true|contextIsolation:\s*false|webSecurity:\s*false|no-sandbox|allowRunningInsecureContent/i, 'weakens the window security']
];
for (const file of CODE) {
  const source = stripComments(fs.readFileSync(file, 'utf8'));
  for (const [pattern, meaning] of RULES) assert.ok(!pattern.test(source), `${file} ${meaning} (${pattern})`);
  if (source.includes('setLoginItemSettings')) assert.ok(/openAtLogin:\s*appConfig\.startWithWindows\s*===\s*true/.test(source), `${file} starts with Windows without the user-controlled setting`);
  // The registry may only be written by startup.js, and only the same on/off flag Task Manager uses.
  if (file !== 'startup.js') assert.ok(!/SetValue\(|New-ItemProperty|Set-ItemProperty|reg add|reg\.exe|Remove-Item|Remove-ItemProperty/i.test(source.replace(/fs\.promises\.rm\w*|fs\.rm\w*|\.unlink/g, '')) || file === 'cleaner.js', `${file} writes to the registry`);
}
const startup = stripComments(fs.readFileSync('startup.js', 'utf8'));
assert.ok(/StartupApproved/.test(startup) && !/\.SetValue\([^)]*Run['"]/.test(startup), 'startup.js only writes the StartupApproved flag');
assert.ok(!/DeleteValue|DeleteSubKey|Remove-/i.test(startup), 'startup.js never deletes a startup entry');

// Web addresses in the code: only the update source and standard XML names are allowed.
const ALLOWED_HOSTS = new Set(['github.com', 'www.w3.org', 'learn.microsoft.com']);
for (const file of CODE) {
  const source = stripComments(fs.readFileSync(file, 'utf8'));
  for (const [url] of source.matchAll(/https?:\/\/[^\s'"`)<>]+/g)) {
    const host = url.replace(/^https?:\/\//, '').split(/[/:?#]/)[0];
    assert.ok(ALLOWED_HOSTS.has(host), `${file} mentions an unexpected web address: ${url}`);
  }
}

// Every program Nexus starts is either PowerShell (by full path), winget, ipconfig/mmc (by full path), or the installer.
const launches = [];
for (const file of CODE) {
  const source = stripComments(fs.readFileSync(file, 'utf8'));
  for (const match of source.matchAll(/(?:execFile|spawn|execFileSync|spawnSync)\(\s*([^,)]+)/g)) launches.push(`${file}: ${match[1].trim()}`);
}
for (const launch of launches) assert.ok(/exe\b|candidates|runWinget|target\.exe|path\.win32\.join|DEFAULT_EXE|'winget'|\bexe,/.test(launch) || /autoUpdater|process\.execPath/.test(launch), `unexpected program launch: ${launch}`);

// Content security: only Nexus's own files may run, and nothing may connect out from a page.
for (const page of ['index.html', 'splash.html']) {
  const html = fs.readFileSync(page, 'utf8');
  const csp = (html.match(/Content-Security-Policy"\s+content="([^"]*)"/) || [])[1] || '';
  assert.ok(/default-src 'self'/.test(csp), `${page} limits everything to Nexus's own files`);
  assert.ok(/script-src 'self'/.test(csp) && !/unsafe-eval|unsafe-inline'[^;]*script/.test(csp.replace(/style-src[^;]*;?/, '')), `${page} only runs Nexus's own scripts`);
  assert.ok(!/https?:/.test(csp), `${page} allows no outside addresses`);
  assert.ok(!/<script[^>]+src="https?:/i.test(html) && !/<link[^>]+href="https?:/i.test(html), `${page} loads nothing from the internet`);
}

// Dependencies: no native add-ons.
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
assert.deepStrictEqual(Object.keys(pkg.dependencies || {}), ['electron-updater'], 'the only runtime dependency is the updater');
assert.ok(!fs.existsSync('binding.gyp'), 'no native add-on build file');
assert.ok(!(pkg.build && pkg.build.asarUnpack), 'nothing is unpacked from the app archive');

console.log('safety audit passed');
