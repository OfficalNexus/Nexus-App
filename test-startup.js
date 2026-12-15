// Run with: node test-startup.js
// Tests the list handling in plain JavaScript. If PowerShell 7 (pwsh) is installed, it also syntax-checks the
// Windows scripts and runs their pure string/byte logic. The registry parts only run on Windows.
const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const startup = require('./startup');

// ---- parseEntries ----
const raw = [
  { source: 'user-run', name: 'Discord', label: 'Discord', command: '"C:\\Users\\a\\Discord\\Update.exe" --processStart Discord.exe', path: 'C:\\Users\\a\\Discord\\Update.exe', publisher: 'Discord Inc.', exists: true, enabled: true },
  { source: 'machine-run', name: 'SecurityHealth', label: 'SecurityHealth', command: '%windir%\\system32\\SecurityHealthSystray.exe', path: 'C:\\Windows\\system32\\SecurityHealthSystray.exe', publisher: 'Microsoft Corporation', exists: true, enabled: true },
  { source: 'user-folder', name: 'Steam.lnk', label: 'Steam', command: 'C:\\Steam\\steam.exe', path: 'C:\\Steam\\steam.exe', publisher: 'Valve', exists: false, enabled: false },
  { source: 'user-run', name: 'Discord', label: 'Discord', command: 'duplicate', path: '', enabled: true },
  { source: 'weird-place', name: 'Evil', label: 'Evil', command: 'x', path: 'x', enabled: true },
  { source: 'machine-run32', name: 'zeta', label: 'Zeta', command: 'z', path: 'z', enabled: true },
  null, { source: 'user-run', name: '' }
];
const entries = startup.parseEntries(raw);
assert.strictEqual(entries.length, 4, 'duplicates, unknown locations and empty names are dropped');
assert.deepStrictEqual(entries.map(e => e.name), ['Discord', 'SecurityHealth', 'Zeta', 'Steam'], 'enabled first, then A to Z');
assert.strictEqual(entries[0].id, 'user-run|Discord');
assert.strictEqual(entries.find(e => e.name === 'Steam').id, 'user-folder|Steam.lnk', 'the id keeps the real file name');
assert.strictEqual(entries.find(e => e.name === 'SecurityHealth').sensitive, true);
assert.strictEqual(entries.find(e => e.name === 'Discord').sensitive, false);
assert.strictEqual(entries.find(e => e.name === 'Steam').exists, false);
assert.strictEqual(entries.find(e => e.name === 'Steam').enabled, false);
assert.strictEqual(entries.find(e => e.name === 'Zeta').sourceLabel, 'All users (32-bit)');
assert.deepStrictEqual(startup.parseEntries(undefined), []);
assert.strictEqual(startup.parseEntries({ source: 'user-run', name: 'Single', label: 'Single' }).length, 1, 'one item (not an array) is accepted');
assert.strictEqual(startup.isSensitive({ name: 'Antivirus Tray', path: 'C:\\Program Files\\Windows Defender\\x.exe' }), true);

(async () => {
  if (process.platform !== 'win32') {
    const result = await startup.list();
    assert.strictEqual(result.supported, false);
    const set = await startup.setEnabled('user-run|Discord', false);
    assert.strictEqual(set.ok, false);
  }

  // ---- PowerShell checks (optional) ----
  const which = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['pwsh']);
  if (which.status !== 0) { console.log('startup tests passed (pwsh not found, skipped PowerShell checks)'); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-startup-'));
  const parse = (name, body) => {
    const file = path.join(dir, name + '.ps1');
    fs.writeFileSync(file, body);
    const code = `$e=$null;$t=$null;[void][System.Management.Automation.Language.Parser]::ParseFile('${file.replace(/\\/g, '/')}',[ref]$t,[ref]$e);if($e.Count){$e|%{Write-Output ('ERR '+$_.Extent.StartLineNumber+': '+$_.Message)};exit 1}`;
    execFileSync('pwsh', ['-NoProfile', '-Command', code], { stdio: 'pipe' });
  };
  assert.ok(!startup.SCRIPTS.list.includes('"') && !startup.SCRIPTS.set.includes('"'), 'startup scripts have no double quotes');
  parse('list', startup.PS_PREFIX + startup.SCRIPTS.list);
  parse('set', startup.PS_PREFIX + startup.SCRIPTS.set);

  // Program-path parsing
  process.env.TESTWIN = 'C:\\Windows';
  const cases = [
    ['"C:\\Program Files\\Foo\\foo.exe" --silent', 'C:\\Program Files\\Foo\\foo.exe'],
    ['C:\\Program Files\\Foo\\foo.exe -minimized', 'C:\\Program Files\\Foo\\foo.exe'],
    ['"C:\\x y\\a.exe"', 'C:\\x y\\a.exe'],
    ['C:\\Foo\\bar.exe', 'C:\\Foo\\bar.exe'],
    ['%TESTWIN%\\system32\\SecurityHealthSystray.exe', 'C:\\Windows\\system32\\SecurityHealthSystray.exe'],
    ['rundll32.exe shell32.dll,Control_RunDLL', 'rundll32.exe'],
    ['cmd /c start something', 'cmd'],
    ['C:\\Tools\\run.BAT arg', 'C:\\Tools\\run.BAT']
  ];
  const script = startup.PS_EXE_PATH + '\n' + cases.map(([input]) => `Write-Output (Get-ExePath '${input.replace(/'/g, "''")}')`).join('\n');
  const out = execFileSync('pwsh', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
  cases.forEach(([input, expected], index) => assert.strictEqual(out[index], expected, `Get-ExePath(${input}) gave ${out[index]}`));

  // On/off flag bytes (what Task Manager writes)
  const flagScript = `function New-Flag([bool]$enable) { $bytes = New-Object byte[] 12; if ($enable) { $bytes[0] = 2 } else { $bytes[0] = 3; [BitConverter]::GetBytes([DateTime]::UtcNow.ToFileTimeUtc()).CopyTo($bytes, 4) }; return ,$bytes }
$a = New-Flag $true; $b = New-Flag $false
Write-Output (($a | % { $_ }) -join ',')
Write-Output (($b | % { $_ }) -join ',')`;
  const flags = execFileSync('pwsh', ['-NoProfile', '-Command', flagScript], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
  assert.strictEqual(flags[0], '2,0,0,0,0,0,0,0,0,0,0,0', 'enabled flag');
  const disabled = flags[1].split(',').map(Number);
  assert.strictEqual(disabled.length, 12);
  assert.deepStrictEqual(disabled.slice(0, 4), [3, 0, 0, 0], 'disabled flag starts with 3');
  assert.ok(disabled.slice(4).some(n => n !== 0), 'disabled flag carries a timestamp');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('startup tests passed (including PowerShell checks)');
})().catch(error => { console.error(error); process.exit(1); });
