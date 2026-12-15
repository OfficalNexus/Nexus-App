'use strict';
// Nexus startup manager (main process only).
//
// It works the same way Task Manager's Startup tab does: it never deletes an app or its Run entry.
// It only changes the "approved" flag that Windows keeps in
//   ...\Explorer\StartupApproved\{Run, Run32, StartupFolder}
// so every change can be undone by turning the app back on (here or in Task Manager).
// The window can only send an entry id. The actual registry name and location always come from a fresh scan here.
const powershell = require('./powershell');

const SOURCES = Object.freeze({
  'user-run': { label: 'Your account', approval: 'Run' },
  'machine-run': { label: 'All users', approval: 'Run' },
  'machine-run32': { label: 'All users (32-bit)', approval: 'Run32' },
  'user-folder': { label: 'Your account (Startup folder)', approval: 'StartupFolder' },
  'machine-folder': { label: 'All users (Startup folder)', approval: 'StartupFolder' },
  'inventory': { label: 'Windows startup inventory', approval: null }
});

// ---------------------------------------------------------------------------------------------
// Pure helpers (covered by test-startup.js)
// ---------------------------------------------------------------------------------------------
function isSensitive(entry) {
  const windir = String(process.env.SystemRoot || process.env.windir || 'C:\\Windows').toLowerCase();
  const path = String(entry.path || '').toLowerCase();
  if (windir && path.startsWith(windir + '\\')) return true;
  return /securityhealth|defender|msmpeng/i.test(`${entry.name} ${entry.path}`);
}

function parseEntries(raw) {
  const list = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(item => item && SOURCES[item.source] && item.name);
  const seen = new Set();
  const entries = [];
  for (const item of list) {
    const id = `${item.source}|${item.name}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const entry = {
      id,
      source: item.source,
      sourceLabel: SOURCES[item.source].label,
      name: String(item.label || item.name),
      command: String(item.command || ''),
      path: String(item.path || ''),
      publisher: String(item.publisher || ''),
      exists: item.exists === true,
      enabled: item.enabled !== false,
      manageable: item.manageable !== false
    };
    entry.sensitive = isSensitive(entry);
    entries.push(entry);
  }
  entries.sort((a, b) => (a.enabled === b.enabled ? a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) : a.enabled ? -1 : 1));
  return entries;
}

// ---------------------------------------------------------------------------------------------
// PowerShell (reads and flips the approval flag only)
// ---------------------------------------------------------------------------------------------
const PS_PREFIX = powershell.PREFIX_STRICT;

// Turns a Run-key command such as  "C:\\Program Files\\App\\app.exe" --silent  into just the program path.
const PS_EXE_PATH = [
  "function Get-ExePath([string]$cmd) {",
  "  $c = [Environment]::ExpandEnvironmentVariables($cmd.Trim())",
  "  if ($c.StartsWith([string][char]34)) { $end = $c.IndexOf([char]34, 1); if ($end -gt 0) { return $c.Substring(1, $end - 1) } }",
  "  $m = [regex]::Match($c, '^(.*?\\.(exe|com|bat|cmd|lnk|msc|cpl|scr))(\\s|$)', 'IgnoreCase')",
  "  if ($m.Success) { return $m.Groups[1].Value }",
  "  return $c.Split(' ')[0]",
  "}"
].join('\n');

const SCRIPT_LIST = [
  PS_EXE_PATH,
  "$result = New-Object System.Collections.ArrayList",
  "function Test-Enabled([string]$sub, [string]$valueName) {",
  "  $disabled = $false",
  "  foreach ($root in @([Microsoft.Win32.Registry]::CurrentUser, [Microsoft.Win32.Registry]::LocalMachine)) {",
  "    try {",
  "      $k = $root.OpenSubKey('Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\' + $sub)",
  "      if ($k -ne $null) { $v = $k.GetValue($valueName); if (($v -is [byte[]]) -and $v.Length -ge 1 -and (($v[0] -band 1) -eq 1)) { $disabled = $true }; $k.Close() }",
  "    } catch { }",
  "  }",
  "  return (-not $disabled)",
  "}",
  "function Add-Entry([string]$source, [string]$name, [string]$label, [string]$command, [string]$approval) {",
  "  $path = Get-ExePath $command",
  "  $exists = $false; $publisher = ''",
  "  try { if ($path -and (Test-Path -LiteralPath $path -PathType Leaf)) { $exists = $true; $publisher = [string](Get-Item -LiteralPath $path).VersionInfo.CompanyName } } catch { }",
  "  [void]$result.Add([pscustomobject]@{ source = $source; name = $name; label = $label; command = $command; path = $path; publisher = $publisher; exists = $exists; enabled = (Test-Enabled $approval $name) })",
  "}",
  "$runKeys = @(",
  "  @{ root = [Microsoft.Win32.Registry]::CurrentUser; sub = 'Software\\Microsoft\\Windows\\CurrentVersion\\Run'; source = 'user-run'; approval = 'Run' },",
  "  @{ root = [Microsoft.Win32.Registry]::LocalMachine; sub = 'Software\\Microsoft\\Windows\\CurrentVersion\\Run'; source = 'machine-run'; approval = 'Run' },",
  "  @{ root = [Microsoft.Win32.Registry]::LocalMachine; sub = 'Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run'; source = 'machine-run32'; approval = 'Run32' }",
  ")",
  "foreach ($rk in $runKeys) {",
  "  $k = $rk.root.OpenSubKey($rk.sub)",
  "  if ($k -ne $null) {",
  "    foreach ($n in $k.GetValueNames()) { if ($n -ne '') { $v = [string]$k.GetValue($n, '', [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames); Add-Entry $rk.source $n $n $v $rk.approval } }",
  "    $k.Close()",
  "  }",
  "}",
  "$shell = $null",
  "$folders = @(",
  "  @{ dir = [Environment]::GetFolderPath('Startup'); source = 'user-folder' },",
  "  @{ dir = [Environment]::GetFolderPath('CommonStartup'); source = 'machine-folder' }",
  ")",
  "foreach ($f in $folders) {",
  "  if ($f.dir -and (Test-Path -LiteralPath $f.dir)) {",
  "    foreach ($file in @(Get-ChildItem -LiteralPath $f.dir -File -Force | Where-Object { $_.Name -ne 'desktop.ini' })) {",
  "      $target = $file.FullName",
  "      if ($file.Extension -eq '.lnk') { try { if ($shell -eq $null) { $shell = New-Object -ComObject WScript.Shell }; $t = [string]$shell.CreateShortcut($file.FullName).TargetPath; if ($t) { $target = $t } } catch { } }",
  "      Add-Entry $f.source $file.Name $file.BaseName $target 'StartupFolder'",
  "    }",
  "  }",
  "}",
  "# Win32_StartupCommand is the same broad Windows inventory used by Task Manager-style startup views.",
  "# It catches registered startup commands that are not exposed by the five direct locations above.",
  "try {",
  "  foreach ($item in @(Get-CimInstance Win32_StartupCommand -ErrorAction SilentlyContinue)) {",
  "    $name = [string]$item.Name; $command = [string]$item.Command",
  "    if (-not $name -or -not $command) { continue }",
  "    $duplicate = @($result | Where-Object { ([string]$_.name -eq $name) -or ([string]$_.command -eq $command) }).Count -gt 0",
  "    if (-not $duplicate) {",
  "      $path = Get-ExePath $command; $exists = $false; $publisher = ''",
  "      try { if ($path -and (Test-Path -LiteralPath $path -PathType Leaf)) { $exists = $true; $publisher = [string](Get-Item -LiteralPath $path).VersionInfo.CompanyName } } catch { }",
  "      [void]$result.Add([pscustomobject]@{ source = 'inventory'; name = $name; label = $name; command = $command; path = $path; publisher = $publisher; exists = $exists; enabled = $true; manageable = $false })",
  "    }",
  "  }",
  "} catch { }",
  "ConvertTo-Json -InputObject @($result) -Compress"
].join('\n');

// The name and source come in as base64 JSON, so nothing typed by anyone can break out of the script.
const SCRIPT_SET = [
  "$p = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)) | ConvertFrom-Json",
  "$map = @{ 'user-run' = 'Run'; 'machine-run' = 'Run'; 'machine-run32' = 'Run32'; 'user-folder' = 'StartupFolder'; 'machine-folder' = 'StartupFolder' }",
  "$sub = $map[[string]$p.source]",
  "if (-not $sub) { throw 'Unknown startup location.' }",
  "$path = 'Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\' + $sub",
  "$name = [string]$p.name",
  "function New-Flag([bool]$enable) {",
  "  $bytes = New-Object byte[] 12",
  "  if ($enable) { $bytes[0] = 2 } else { $bytes[0] = 3; [BitConverter]::GetBytes([DateTime]::UtcNow.ToFileTimeUtc()).CopyTo($bytes, 4) }",
  "  return ,$bytes",
  "}",
  "$kind = [Microsoft.Win32.RegistryValueKind]::Binary",
  "$user = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey($path)",
  "try { $user.SetValue($name, (New-Flag ([bool]$p.enable)), $kind) } finally { $user.Close() }",
  "if ([bool]$p.enable) {",
  "  $machine = [Microsoft.Win32.Registry]::LocalMachine.OpenSubKey($path, $true)",
  "  if ($machine -ne $null) {",
  "    try { $v = $machine.GetValue($name); if (($v -is [byte[]]) -and $v.Length -ge 1 -and (($v[0] -band 1) -eq 1)) { $machine.SetValue($name, (New-Flag $true), $kind) } } finally { $machine.Close() }",
  "  }",
  "}",
  "ConvertTo-Json -InputObject ([pscustomobject]@{ ok = $true }) -Compress"
].join('\n');

const runPowerShell = (script, timeout = 60000) => powershell.run(script, { timeout, strict: true });

// ---------------------------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------------------------
let lastScan = [];

async function list() {
  if (process.platform !== 'win32') return { supported: false, entries: [], message: 'The startup manager is available in the Windows build.' };
  try {
    const output = await runPowerShell(SCRIPT_LIST);
    const entries = parseEntries(output ? JSON.parse(output) : []);
    lastScan = entries;
    return { supported: true, entries, message: '' };
  } catch (error) {
    return { supported: true, entries: [], error: true, message: 'Nexus could not read the startup list.' };
  }
}

async function setEnabled(id, enabled) {
  if (process.platform !== 'win32') return { ok: false, message: 'The startup manager is available in the Windows build.' };
  const wanted = enabled === true;
  // Only ids from Nexus's own latest scan are accepted, and the registry name always comes from that scan.
  if (!lastScan.length) await list();
  const entry = lastScan.find(item => item.id === String(id));
  if (!entry) return { ok: false, message: 'That startup app is no longer in the list.', entries: lastScan };
  try {
    const payload = Buffer.from(JSON.stringify({ source: entry.source, name: entry.id.slice(entry.source.length + 1), enable: wanted }), 'utf8').toString('base64');
    await runPowerShell(`$payload = '${payload}'\n${SCRIPT_SET}`);
  } catch (_) {
    return { ok: false, message: 'Windows did not allow that change.', entries: lastScan };
  }
  const after = await list();
  const updated = after.entries.find(item => item.id === entry.id);
  if (!updated || updated.enabled !== wanted) return { ok: false, message: 'The change did not stick. Windows may be managing this item.', entries: after.entries };
  return { ok: true, entry: updated, entries: after.entries };
}

module.exports = { list, setEnabled, parseEntries, isSensitive, SOURCES, SCRIPTS: { list: SCRIPT_LIST, set: '$payload = \'e30=\'\n' + SCRIPT_SET }, PS_EXE_PATH, PS_PREFIX };
