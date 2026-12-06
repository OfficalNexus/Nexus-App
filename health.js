'use strict';
// Nexus Health Check (main process only).
//
// Every check is READ-ONLY. Nothing on the PC is changed.
// PowerShell only gathers raw facts as JSON. The decisions (ok / warn / bad) are made here in plain
// JavaScript so they can be tested on any computer. If a check cannot run, it reports "unknown".
// It never pretends that something is fine.
const os = require('os');
const { execFile } = require('child_process');
const cleaner = require('./cleaner');
const startup = require('./startup');
const apps = require('./apps');

const GB = 1024 ** 3;
const DAY = 86400000;

// ---------------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------------
function asArray(value) {
  if (value === null || value === undefined || value === '') return [];
  return Array.isArray(value) ? value : [value];
}

function result(status, summary, detail = '', action = null) {
  return { status, summary, detail, action };
}

function formatBytes(bytes) {
  const gb = bytes / GB;
  if (gb >= 100) return `${Math.round(gb)} GB`;
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${Math.max(0, Math.round(bytes / 1048576))} MB`;
}

function plural(count, one, many) { return `${count} ${count === 1 ? one : many}`; }

const SEVERITY = { ok: 0, info: 0, unknown: 0, warn: 1, bad: 2 };
function worst(statuses) {
  return statuses.reduce((top, status) => (SEVERITY[status] > SEVERITY[top] ? status : top), 'ok');
}

// ---------------------------------------------------------------------------------------------
// Decisions (pure functions, covered by test-health.js)
// ---------------------------------------------------------------------------------------------
function evalDiskSpace(drives, systemDrive = 'C:') {
  const list = asArray(drives).filter(drive => drive && drive.size > 0);
  if (!list.length) return result('unknown', 'Windows did not report any drives.');
  const rated = list.map(drive => {
    const percent = drive.free / drive.size;
    let status = 'ok';
    // A low percentage only matters when the free space is also modest (4 TB with 300 GB free is fine).
    if (drive.free < 5 * GB) status = 'bad';
    else if (drive.free < 15 * GB || (percent < 0.10 && drive.free < 100 * GB)) status = 'warn';
    return { ...drive, percent, status };
  });
  rated.sort((a, b) => (a.name === systemDrive ? -1 : b.name === systemDrive ? 1 : a.name.localeCompare(b.name)));
  const status = worst(rated.map(drive => drive.status));
  const line = drive => `${drive.name} ${formatBytes(drive.free)} free of ${formatBytes(drive.size)} (${Math.round(drive.percent * 100)}%)`;
  const problems = rated.filter(drive => drive.status !== 'ok');
  const summary = status === 'ok' ? line(rated[0]) : `${problems.map(line).join('; ')}`;
  const detail = status === 'ok'
    ? (rated.length > 1 ? rated.slice(1).map(line).join('. ') : '')
    : 'Windows needs free space to install updates and run smoothly. Clearing junk files is a quick way to get some back.';
  return result(status, summary, detail, status === 'ok' ? null : { label: 'Open Clean', page: 'clean' });
}

function evalDiskHealth(disks) {
  const list = asArray(disks).filter(Boolean);
  if (!list.length) return result('unknown', 'Windows did not report the health of your drives.', 'This is normal on some virtual machines and unusual drive controllers.');
  const label = disk => `${disk.name || 'Drive'} (${disk.health})`;
  const bad = list.filter(disk => /unhealthy/i.test(disk.health));
  const warn = list.filter(disk => /warning/i.test(disk.health));
  const unknown = list.filter(disk => !/healthy|warning|unhealthy/i.test(String(disk.health)));
  if (bad.length) return result('bad', `${bad.map(label).join(', ')} reports it is failing.`, 'Back up your important files now and consider replacing this drive.');
  if (warn.length) return result('warn', `${warn.map(label).join(', ')} reports a warning.`, 'Back up your important files and check this drive again soon.');
  if (unknown.length === list.length) return result('unknown', 'Windows reported an unclear drive status.');
  const healthy = list.length - unknown.length;
  if (unknown.length) return result('ok', `${plural(healthy, 'drive reports', 'drives report')} it is healthy.`, `${plural(unknown.length, 'drive did', 'drives did')} not report a status.`);
  return result('ok', list.length === 1 ? `${list[0].name || 'Your drive'} reports it is healthy.` : `All ${list.length} drives report they are healthy.`);
}

function evalRestart(flags) {
  const system = [];
  if (flags && flags.servicing) system.push('Windows servicing');
  if (flags && flags.windowsUpdate) system.push('Windows Update');
  if (system.length) return result('warn', 'A restart is waiting to finish an update.', `Waiting on: ${system.join(', ')}. Restart Windows when it suits you.`);
  if (flags && flags.fileRename) return result('info', 'An installer asked for a restart.', 'This is common after installing programs. Restart Windows when it suits you.');
  return result('ok', 'No restart is waiting.');
}

function evalUpdates(history, now = Date.now()) {
  const IGNORED = /KB2267602|Security Intelligence|Definition Update|Malicious Software Removal/i; // Defender and MSRT updates install almost daily
  const list = asArray(history).filter(item => item && item.date && !IGNORED.test(String(item.title || ''))).map(item => ({ time: Date.parse(item.date), result: Number(item.result) }))
    .filter(item => Number.isFinite(item.time)).sort((a, b) => b.time - a.time);
  if (!list.length) return result('info', 'Windows has no update history to show.', 'This can happen on a fresh install.', { label: 'Open Windows Update', open: 'windows-update' });
  const lastSuccess = list.find(item => item.result === 2 || item.result === 3);
  const failedRecently = list.filter(item => item.result === 4 && now - item.time <= 14 * DAY && (!lastSuccess || item.time > lastSuccess.time));
  const action = { label: 'Open Windows Update', open: 'windows-update' };
  if (!lastSuccess) return result('warn', 'No update has installed successfully yet.', '', action);
  const days = Math.max(0, Math.floor((now - lastSuccess.time) / DAY));
  const age = days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  let status = days > 120 ? 'bad' : days > 45 ? 'warn' : 'ok';
  let detail = status === 'ok' ? '' : 'Updates include security fixes. Check for updates in Windows Update.';
  if (failedRecently.length) {
    status = worst([status, 'warn']);
    detail = `${plural(failedRecently.length, 'update failed', 'updates failed')} to install in the last 14 days. ${detail}`.trim();
  }
  return result(status, `Last update installed ${age}.`, detail, status === 'ok' ? null : action);
}

function evalSecurity(info) {
  const products = asArray(info && info.products).map(String).filter(Boolean);
  const defender = info && info.defender ? info.defender : null;
  const other = products.filter(name => !/windows defender|microsoft defender/i.test(name));
  const security = { label: 'Open Windows Security', open: 'security' };
  const passive = Boolean(defender) && /passive/i.test(String(defender.mode || ''));
  if (defender && defender.service && defender.realTime && !passive) {
    const age = Number(defender.sigAge);
    if (Number.isFinite(age) && age > 30) return result('bad', `Microsoft Defender definitions are ${age} days old.`, 'Update the definitions in Windows Security.', security);
    if (Number.isFinite(age) && age > 7) return result('warn', `Microsoft Defender definitions are ${age} days old.`, 'Update the definitions in Windows Security.', security);
    return result('ok', 'Microsoft Defender is on and protecting this PC.', Number.isFinite(age) ? `Definitions are ${age === 0 ? 'from today' : plural(age, 'day', 'days') + ' old'}.` : '');
  }
  if (other.length) return result('info', `Protected by ${other.join(', ')}.`, 'Nexus cannot check the settings of other antivirus programs.');
  if (passive) return result('info', 'Microsoft Defender is running alongside another security program.', 'Nexus cannot check the settings of other antivirus programs.');
  if (defender) return result('bad', 'Real-time protection is turned off.', 'Turn it on in Windows Security so threats are blocked as they appear.', security);
  if (products.length) return result('info', `Windows reports: ${products.join(', ')}.`, 'Nexus could not read more details about it.', security);
  return result('unknown', 'Windows did not report an antivirus program.', 'Nexus could not read the security status on this PC.', security);
}

function evalFirewall(profiles) {
  const list = asArray(profiles).filter(Boolean);
  if (!list.length) return result('unknown', 'Windows did not report the firewall status.');
  const off = list.filter(profile => !profile.enabled);
  const security = { label: 'Open Windows Security', open: 'security' };
  if (!off.length) return result('ok', 'Windows Firewall is on for all network types.');
  const names = off.map(profile => profile.name).join(', ');
  if (off.length === list.length) return result('bad', 'Windows Firewall is off.', 'If you use another firewall program this is fine. Otherwise turn it back on.', security);
  return result('warn', `Windows Firewall is off for: ${names}.`, 'If you use another firewall program this is fine. Otherwise turn it back on.', security);
}

function evalSystemFiles(state, isAdmin) {
  if (!isAdmin) return result('unknown', 'Needs administrator access to check.', 'The installed Nexus app always starts as administrator.');
  const value = String(state || '').trim();
  if (/^healthy$/i.test(value)) return result('ok', 'No damage found in the Windows component store.');
  if (/^repairable$/i.test(value)) return result('bad', 'Some Windows files are damaged but can be repaired.', 'Open Command Prompt as administrator and run: DISM /Online /Cleanup-Image /RestoreHealth');
  if (/^nonrepairable$/i.test(value)) return result('bad', 'Some Windows files are damaged and cannot be repaired automatically.', 'A Windows repair install or reset may be needed. Back up your files first.');
  return result('unknown', 'Windows did not give a clear answer.');
}

const DEVICE_CODES = { 10: 'cannot start', 12: 'not enough resources', 28: 'driver not installed', 31: 'not working properly', 37: 'driver failed to start', 39: 'driver damaged or missing', 43: 'stopped after reporting a problem', 52: 'driver is not signed' };
function evalDrivers(devices) {
  const list = asArray(devices).filter(device => device && Number(device.code) !== 0 && Number(device.code) !== 22);
  if (!list.length) return result('ok', 'No devices are reporting problems.');
  const describe = device => `${device.name || 'Unknown device'} (${DEVICE_CODES[Number(device.code)] || `error ${device.code}`})`;
  const shown = list.slice(0, 3).map(describe).join('; ');
  const more = list.length > 3 ? ` and ${list.length - 3} more` : '';
  return result('warn', `${plural(list.length, 'device has', 'devices have')} a driver problem.`, `${shown}${more}.`, { label: 'Open Device Manager', open: 'device-manager' });
}

function evalStability(counts) {
  const crashes = Number(counts && counts.crashes) || 0;
  const shutdowns = Number(counts && counts.shutdowns) || 0;
  const disk = Number(counts && counts.disk) || 0;
  const parts = [];
  if (crashes) parts.push(plural(crashes, 'blue-screen crash', 'blue-screen crashes'));
  if (shutdowns) parts.push(plural(shutdowns, 'unexpected shutdown', 'unexpected shutdowns'));
  if (disk) parts.push(plural(disk, 'disk error', 'disk errors'));
  if (!parts.length) return result('ok', 'No crashes or disk errors in the last 30 days.');
  let status = 'warn';
  if (crashes >= 1 || shutdowns >= 3 || disk >= 5) status = 'bad';
  const detail = disk ? 'Disk errors can also come from USB drives. If they keep happening on an internal drive, back up your files.' : 'Crashes can come from drivers, overheating or failing hardware.';
  return result(status, `${parts.join(', ')} in the last 30 days.`, detail);
}

function evalStartup(count) {
  const n = Number(count);
  if (!Number.isFinite(n)) return result('unknown', 'Windows did not report the startup apps.');
  if (n > 20) return result('warn', `${n} apps start with Windows.`, 'A long startup list can slow down boot. Turn off the ones you do not need.', { label: 'Manage startup apps', page: 'startup' });
  return result('ok', `${plural(n, 'app starts', 'apps start')} with Windows.`);
}

function evalAppUpdates(info) {
  const open = { label: 'Open App updates', page: 'apps' };
  if (!info || !info.consent) return result('info', 'Not checked yet.', 'Open App updates once to turn this on. It uses winget, which is built into Windows.', open);
  const count = Number(info.count);
  if (!Number.isFinite(count)) return result('unknown', 'Nexus could not check your apps for updates.');
  if (count === 0) return result('ok', 'All your apps are up to date.');
  const detail = 'Updating keeps your apps secure and working well.';
  return result(count >= 10 ? 'warn' : 'info', `${plural(count, 'app has', 'apps have')} an update available.`, detail, { label: 'Update apps', page: 'apps' });
}

function evalUptime(seconds) {
  const days = Math.floor(Number(seconds) / 86400);
  if (!Number.isFinite(days)) return result('unknown', 'Windows did not report how long it has been running.');
  if (days > 30) return result('warn', `Windows has been running for ${days} days without a restart.`, 'A restart finishes updates and clears out memory. Choose Restart, not Shut down.');
  return result('ok', days < 1 ? 'Windows restarted today.' : `Windows has been running for ${plural(days, 'day', 'days')}.`);
}

function evalJunk(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n)) return result('unknown', 'Nexus could not measure junk files.');
  if (n >= 2 * GB) return result('warn', `${formatBytes(n)} of junk files can be removed.`, 'These are temporary files and caches that Windows and apps leave behind.', { label: 'Open Clean', page: 'clean' });
  return result('ok', n < 50 * 1048576 ? 'Very little junk found.' : `${formatBytes(n)} of junk files. Nothing urgent.`);
}

// ---------------------------------------------------------------------------------------------
// PowerShell (gathers raw facts only)
// ---------------------------------------------------------------------------------------------
const PS_PREFIX = "$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'; try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false } catch { }\n";

const SCRIPTS = {
  disks: "ConvertTo-Json -InputObject @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object { [pscustomobject]@{ name = [string]$_.DeviceID; size = [double]$_.Size; free = [double]$_.FreeSpace } }) -Compress",
  physicalDisks: "ConvertTo-Json -InputObject @(Get-PhysicalDisk | ForEach-Object { [pscustomobject]@{ name = [string]$_.FriendlyName; health = [string]$_.HealthStatus } }) -Compress",
  restart: [
    "$servicing = Test-Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Component Based Servicing\\RebootPending'",
    "$wu = Test-Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update\\RebootRequired'",
    "$rename = $false; try { $v = (Get-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager' -Name PendingFileRenameOperations -ErrorAction Stop).PendingFileRenameOperations; $rename = (@($v | Where-Object { $_ }).Count -gt 0) } catch { $rename = $false }",
    "ConvertTo-Json -InputObject ([pscustomobject]@{ servicing = [bool]$servicing; windowsUpdate = [bool]$wu; fileRename = [bool]$rename }) -Compress"
  ].join('\n'),
  updates: [
    "$session = New-Object -ComObject Microsoft.Update.Session",
    "$entries = $session.CreateUpdateSearcher().QueryHistory(0, 60) | Where-Object { $_.Operation -eq 1 } | ForEach-Object { [pscustomobject]@{ date = $_.Date.ToUniversalTime().ToString('o'); result = [int]$_.ResultCode; title = [string]$_.Title } }",
    "ConvertTo-Json -InputObject @($entries) -Compress"
  ].join('\n'),
  security: [
    "$products = @(Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntivirusProduct -ErrorAction SilentlyContinue | ForEach-Object { [string]$_.displayName })",
    "$def = $null",
    "try { $mp = Get-MpComputerStatus -ErrorAction Stop; $def = [pscustomobject]@{ service = [bool]$mp.AMServiceEnabled; realTime = [bool]$mp.RealTimeProtectionEnabled; sigAge = [int]$mp.AntivirusSignatureAge; mode = [string]$mp.AMRunningMode } } catch { $def = $null }",
    "ConvertTo-Json -InputObject ([pscustomobject]@{ products = @($products); defender = $def }) -Compress -Depth 4"
  ].join('\n'),
  firewall: "ConvertTo-Json -InputObject @(Get-NetFirewallProfile | ForEach-Object { [pscustomobject]@{ name = [string]$_.Name; enabled = ([string]$_.Enabled -eq 'True') } }) -Compress",
  systemFiles: "(Repair-WindowsImage -Online -CheckHealth).ImageHealthState.ToString()",
  drivers: "ConvertTo-Json -InputObject @(Get-CimInstance Win32_PnPEntity | Where-Object { $_.ConfigManagerErrorCode -ne 0 } | ForEach-Object { [pscustomobject]@{ name = [string]$_.Name; code = [int]$_.ConfigManagerErrorCode } }) -Compress",
  stability: [
    "$since = (Get-Date).AddDays(-30)",
    "function Get-Events($filter) { try { return @(Get-WinEvent -FilterHashtable $filter -ErrorAction Stop) } catch { if ($_.FullyQualifiedErrorId -like 'NoMatchingEventsFound*') { return @() } throw } }",
    "$crashes = @(Get-Events @{ LogName = 'System'; Id = 1001; StartTime = $since } | Where-Object { $_.ProviderName -eq 'BugCheck' -or $_.ProviderName -eq 'Microsoft-Windows-WER-SystemErrorReporting' }).Count",
    "$shutdowns = @(Get-Events @{ LogName = 'System'; ProviderName = 'Microsoft-Windows-Kernel-Power'; Id = 41; StartTime = $since }).Count",
    "$disk = @(Get-Events @{ LogName = 'System'; ProviderName = 'disk'; Id = 7, 11, 15, 51, 52, 153; StartTime = $since }).Count",
    "ConvertTo-Json -InputObject ([pscustomobject]@{ crashes = [int]$crashes; shutdowns = [int]$shutdowns; disk = [int]$disk }) -Compress"
  ].join('\n')
};

function runPowerShell(script, timeout = 90000) {
  const encoded = Buffer.from(PS_PREFIX + script, 'utf16le').toString('base64');
  return new Promise((resolve, reject) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { windowsHide: true, timeout, maxBuffer: 8 * 1024 * 1024, encoding: 'utf8' },
      (error, stdout, stderr) => {
        if (error) { const message = String(stderr || error.message || 'failed').trim().split('\n')[0].slice(0, 160); reject(new Error(message)); return; }
        resolve(String(stdout || '').replace(/^\uFEFF/, '').trim());
      });
  });
}

async function fetchJson(key, timeout) {
  const output = await runPowerShell(SCRIPTS[key], timeout);
  if (!output) throw new Error('No answer from Windows.');
  return JSON.parse(output);
}

// ---------------------------------------------------------------------------------------------
// The checks, in the order they are shown
// ---------------------------------------------------------------------------------------------
const CHECKS = [
  { id: 'disk-space', title: 'Free disk space', run: async () => evalDiskSpace(await fetchJson('disks'), process.env.SystemDrive || 'C:') },
  { id: 'disk-health', title: 'Drive health', run: async () => evalDiskHealth(await fetchJson('physicalDisks')) },
  { id: 'updates', title: 'Windows Update', run: async () => evalUpdates(await fetchJson('updates')) },
  { id: 'app-updates', title: 'App updates', run: async context => {
    if (!context.appUpdatesConsent) return evalAppUpdates({ consent: false });
    const outcome = await apps.check({ accept: true, timeout: 90000 });
    if (outcome.missing) return result('unknown', 'Windows Package Manager (winget) was not found.', 'Install or repair "App Installer" from the Microsoft Store to check app updates.');
    if (!outcome.supported || outcome.error) throw new Error(outcome.message || 'Could not check app updates.');
    return evalAppUpdates({ consent: true, count: outcome.entries.length });
  } },
  { id: 'restart', title: 'Pending restart', run: async () => evalRestart(await fetchJson('restart')) },
  { id: 'security', title: 'Antivirus', run: async () => evalSecurity(await fetchJson('security')) },
  { id: 'firewall', title: 'Firewall', run: async () => evalFirewall(await fetchJson('firewall')) },
  { id: 'system-files', title: 'Windows system files', run: async () => {
    const admin = await cleaner.isAdmin();
    if (!admin) return evalSystemFiles('', false);
    return evalSystemFiles(await runPowerShell(SCRIPTS.systemFiles, 180000), true);
  } },
  { id: 'drivers', title: 'Device drivers', run: async () => evalDrivers(await fetchJson('drivers')) },
  { id: 'stability', title: 'Crashes and disk errors', run: async () => evalStability(await fetchJson('stability', 120000)) },
  { id: 'startup', title: 'Startup apps', run: async () => {
    const list = await startup.list();
    if (!list.supported || list.error) throw new Error('Could not read the startup list.');
    return evalStartup(list.entries.filter(entry => entry.enabled).length);
  } },
  { id: 'uptime', title: 'Time since last restart', run: async () => evalUptime(os.uptime()) },
  { id: 'junk', title: 'Junk files', run: async () => {
    const scan = await cleaner.scan();
    if (!scan || !scan.supported) throw new Error('Not available');
    return evalJunk(scan.categories.filter(item => item.defaultOn && item.bytes).reduce((sum, item) => sum + item.bytes, 0));
  } }
];

function definitions() { return CHECKS.map(({ id, title }) => ({ id, title })); }

async function runOne(check, context) {
  try {
    const outcome = await check.run(context || {});
    return { id: check.id, title: check.title, ...outcome };
  } catch (error) {
    const message = error && error.message ? String(error.message).split('\n')[0].slice(0, 160) : 'It did not finish.';
    return { id: check.id, title: check.title, ...result('unknown', 'Nexus could not run this check on this PC.', message) };
  }
}

// Runs every check (a few at a time) and reports progress as each one starts and finishes.
async function run(onProgress = () => {}, concurrency = 3, context = {}) {
  const results = new Array(CHECKS.length);
  if (process.platform !== 'win32') {
    for (let index = 0; index < CHECKS.length; index++) {
      const check = CHECKS[index];
      onProgress({ id: check.id, state: 'running' });
      results[index] = { id: check.id, title: check.title, ...result('unknown', 'Health checks run on Windows.') };
      onProgress({ id: check.id, state: 'done', result: results[index] });
    }
    return results;
  }
  let next = 0;
  async function worker() {
    while (next < CHECKS.length) {
      const index = next++;
      const check = CHECKS[index];
      onProgress({ id: check.id, state: 'running' });
      results[index] = await runOne(check, context);
      onProgress({ id: check.id, state: 'done', result: results[index] });
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, CHECKS.length) }, worker));
  return results;
}

// Where the "fix" buttons go. The window can only ask for one of these names.
const OPEN_TARGETS = Object.freeze({
  'windows-update': { uri: 'ms-settings:windowsupdate' },
  storage: { uri: 'ms-settings:storagesense' },
  security: { uri: 'windowsdefender:' },
  'device-manager': { exe: 'mmc.exe', args: ['devmgmt.msc'] }
});

module.exports = {
  definitions, run, OPEN_TARGETS, SCRIPTS, PS_PREFIX,
  evaluate: { evalDiskSpace, evalDiskHealth, evalRestart, evalUpdates, evalSecurity, evalFirewall, evalSystemFiles, evalDrivers, evalStability, evalStartup, evalUptime, evalJunk, evalAppUpdates }
};
