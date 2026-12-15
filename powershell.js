'use strict';
// The one place Nexus starts Windows PowerShell.
//
//  - It starts the program by its FULL path inside the Windows folder, never by name. Nexus runs as administrator,
//    so it must never pick up a look-alike powershell.exe from the install folder or PATH.
//  - It passes plain script text with -Command. It does not use "-ExecutionPolicy Bypass", "-EncodedCommand" or
//    hidden window styles, the flags that security tools treat as suspicious.
//  - Scripts here only gather information, plus the single documented startup-flag change in startup.js.
//  - Scripts must not contain double-quote characters. That keeps the Windows command line unambiguous. Use single
//    quotes, or [char]34 when a double quote is really needed. run() refuses a script that breaks this rule.
const { execFile } = require('child_process');
const path = require('path');

const SYSTEM_ROOT = process.env.SystemRoot || process.env.windir || 'C:\\Windows';
const DEFAULT_EXE = path.win32.join(SYSTEM_ROOT, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const MAX_OUTPUT = 8 * 1024 * 1024;

const PREFIX = "$WarningPreference = 'SilentlyContinue'; $ProgressPreference = 'SilentlyContinue'; try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false } catch { }\n";
const PREFIX_STRICT = "$ErrorActionPreference = 'Stop'; " + PREFIX;

// PowerShell prints errors over several lines (and, in newer versions, with colour codes). Keep the useful line.
function firstLine(text, fallback) {
  const lines = String(text || '').replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const useful = lines.find(line => !/^(Exception|Error):?$/i.test(line) && !/^(At line:|Line \||\+ |CategoryInfo|FullyQualifiedErrorId)/i.test(line));
  return (useful || lines[0] || fallback || 'failed').slice(0, 160);
}

// strict: true  -> any error stops the script and fails the call (used by checks that must never guess).
// strict: false -> ordinary PowerShell behaviour, for scripts that tolerate non-fatal errors.
function run(script, { timeout = 90000, strict = true, exe = DEFAULT_EXE } = {}) {
  const text = (strict ? PREFIX_STRICT : PREFIX) + String(script);
  if (text.includes('"')) return Promise.reject(new Error('A PowerShell script may not contain double quotes.'));
  return new Promise((resolve, reject) => {
    execFile(exe, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', text],
      { windowsHide: true, timeout, maxBuffer: MAX_OUTPUT, encoding: 'utf8' },
      (error, stdout, stderr) => {
        if (error) {
          if (error.killed || error.signal) reject(new Error('PowerShell took too long.'));
          else reject(new Error(firstLine(stderr, error.message)));
          return;
        }
        resolve(String(stdout || '').replace(/^\uFEFF/, '').trim());
      });
  });
}

module.exports = { run, DEFAULT_EXE, PREFIX, PREFIX_STRICT };
