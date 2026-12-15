// Run with: node test-powershell.js   (needs PowerShell 7 "pwsh" on the PATH, otherwise it only checks the basics)
const assert = require('assert');
const { spawnSync } = require('child_process');
const powershell = require('./powershell');

assert.ok(/System32\\WindowsPowerShell\\v1\.0\\powershell\.exe$/i.test(powershell.DEFAULT_EXE), 'PowerShell is always started by its full Windows path');
assert.ok(/^[A-Za-z]:\\/.test(powershell.DEFAULT_EXE), 'the path is absolute');
assert.ok(!/ExecutionPolicy|EncodedCommand|WindowStyle/i.test(powershell.PREFIX + powershell.PREFIX_STRICT), 'no suspicious flags in the prefix');
assert.ok(!(powershell.PREFIX + powershell.PREFIX_STRICT).includes('"'), 'the prefix has no double quotes');

const found = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['pwsh']);
if (found.status !== 0) { console.log('powershell tests passed (pwsh not found, skipped the live checks)'); process.exit(0); }
const exe = String(found.stdout).trim().split(/\r?\n/)[0];

(async () => {
  const run = (script, options = {}) => powershell.run(script, { exe, ...options });

  const out = await run("function Add-One([int]$x) { return ($x + 1) }\n$r = foreach ($i in 1..3) { Add-One $i }\nConvertTo-Json -InputObject @($r) -Compress");
  assert.strictEqual(out, '[2,3,4]', 'multi-line scripts work');

  await assert.rejects(run("Write-Output 'before'\nthrow 'boom happened'\nWrite-Output 'after'"), error => /boom happened/.test(error.message));
  await assert.rejects(run("$x = Get-Item '/this/path/does/not/exist'\nWrite-Output 'must not print'"), error => !/must not print/.test(error.message));

  const lenient = await run("Get-Item '/this/path/does/not/exist' -ErrorAction SilentlyContinue\nWrite-Output 'after'", { strict: false });
  assert.strictEqual(lenient, 'after', 'lenient mode keeps going after a non-fatal error');

  assert.strictEqual(await run("Write-Output 'Café Ñandú 日本語 Привет'"), 'Café Ñandú 日本語 Привет', 'other languages come back intact');

  const quoted = await run("Write-Output ('single ' + [char]34 + 'double' + [char]34 + ' $notAVariable')");
  assert.strictEqual(quoted, 'single "double" $notAVariable', 'single quotes, dollar signs and [char]34 cover everything a script needs');

  await assert.rejects(run('Start-Sleep -Seconds 6', { timeout: 700 }), error => /too long/.test(error.message));
  assert.deepStrictEqual(await Promise.all([1, 2, 3, 4].map(n => run(`Write-Output ${n}`))), ['1', '2', '3', '4']);
  await assert.rejects(run('Write-Output "quoted"'), error => /double quotes/.test(error.message));

  console.log('powershell tests passed');
})().catch(error => { console.error(error); process.exit(1); });
