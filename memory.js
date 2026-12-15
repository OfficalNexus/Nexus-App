'use strict';
const os = require('os');
const powershell = require('./powershell');

function stats() {
  const total = os.totalmem();
  const free = os.freemem();
  return { supported: process.platform === 'win32', total, free, used: Math.max(0, total - free), percent: total ? Math.round((total - free) / total * 100) : 0 };
}

async function trimIdleApps() {
  if (process.platform !== 'win32') return { ok: false, message: 'Memory tools are available in the Windows build.' };
  // EmptyWorkingSet is a documented Windows API. It asks eligible user-session apps to release
  // reclaimable pages; it does not terminate processes, change files, or purge the Windows standby list.
  const script = `Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class NexusMemory {
  [DllImport("psapi.dll", SetLastError=true)] public static extern bool EmptyWorkingSet(IntPtr hProcess);
}
'@
$current = (Get-Process -Id $PID).SessionId
$excluded = @('Nexus','explorer','dwm','csrss','winlogon','services','lsass','svchost','audiodg','SearchHost','StartMenuExperienceHost','ShellExperienceHost')
$trimmed = 0
$skipped = 0
Get-Process | Where-Object { $_.SessionId -eq $current -and $_.Id -ne $PID } | ForEach-Object {
  if ($excluded -contains $_.ProcessName) { $skipped++; return }
  try { if ([NexusMemory]::EmptyWorkingSet($_.Handle)) { $trimmed++ } } catch { $skipped++ }
}
[pscustomobject]@{ trimmed = $trimmed; skipped = $skipped } | ConvertTo-Json -Compress`;
  try {
    const output = await powershell.run(script, { timeout: 60000, strict: false });
    const result = JSON.parse(output || '{}');
    return { ok: true, trimmed: Number(result.trimmed) || 0, skipped: Number(result.skipped) || 0, message: 'Reclaimable memory was requested from eligible user apps.' };
  } catch (_) { return { ok: false, message: 'Windows could not trim app memory.' }; }
}

async function purgeStandbyList() {
  if (process.platform !== 'win32') return { ok: false, message: 'Standby-list tools are available in the Windows build.' };
  // These are the native Windows memory-list commands used by RAMMap-style utilities.
  // Run the deeper safe sequence: flush modified pages, purge normal standby pages,
  // then purge low-priority standby pages. This does not delete files or terminate processes.
  const script = `Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class NexusStandby {
  [DllImport("ntdll.dll")] public static extern int NtSetSystemInformation(int infoClass, ref int command, int length);
  [DllImport("kernel32.dll", SetLastError=true)] public static extern IntPtr GetCurrentProcess();
  [DllImport("kernel32.dll", SetLastError=true)] public static extern bool SetSystemFileCacheSize(UIntPtr minimum, UIntPtr maximum, uint flags);
  [DllImport("advapi32.dll", SetLastError=true)] public static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);
  [DllImport("advapi32.dll", SetLastError=true, CharSet=CharSet.Unicode)] public static extern bool LookupPrivilegeValue(string systemName, string name, out Luid luid);
  [DllImport("advapi32.dll", SetLastError=true)] public static extern bool AdjustTokenPrivileges(IntPtr token, bool disableAll, ref TokenPrivileges privileges, int bufferLength, IntPtr previous, IntPtr returnLength);
  [StructLayout(LayoutKind.Sequential)] public struct Luid { public uint LowPart; public int HighPart; }
  [StructLayout(LayoutKind.Sequential)] public struct TokenPrivileges { public uint Count; public Luid Luid; public uint Attributes; }
  public const uint TokenAdjustPrivileges = 0x20, TokenQuery = 0x8, Enabled = 0x2;
  public static bool EnableQuotaPrivilege() {
    IntPtr token;
    if (!OpenProcessToken(GetCurrentProcess(), TokenAdjustPrivileges | TokenQuery, out token)) return false;
    Luid luid;
    if (!LookupPrivilegeValue(null, "SeIncreaseQuotaPrivilege", out luid)) return false;
    TokenPrivileges privileges = new TokenPrivileges { Count = 1, Luid = luid, Attributes = Enabled };
    return AdjustTokenPrivileges(token, false, ref privileges, 0, IntPtr.Zero, IntPtr.Zero);
  }
}
'@
$commands = @(3, 4, 5)
$statuses = @()
foreach ($command in $commands) {
  $value = [int]$command
  $statuses += [int][NexusStandby]::NtSetSystemInformation(80, [ref]$value, 4)
}
$privilege = [NexusStandby]::EnableQuotaPrivilege()
$fileCache = [NexusStandby]::SetSystemFileCacheSize([UIntPtr]::new([UInt64]::MaxValue), [UIntPtr]::new([UInt64]::MaxValue), 0)
$fileCacheError = if ($fileCache) { 0 } else { [Runtime.InteropServices.Marshal]::GetLastWin32Error() }
[pscustomobject]@{ statuses = $statuses; privilege = $privilege; fileCache = $fileCache; fileCacheError = $fileCacheError } | ConvertTo-Json -Compress`;
  try {
    const output = await powershell.run(script, { timeout: 30000, strict: false });
    const result = JSON.parse(output || '{}');
    const statuses = Array.isArray(result.statuses) ? result.statuses.map(Number) : [];
    if (statuses.length === 3 && statuses.every(status => status === 0)) {
      if (result.fileCache) return { ok: true, message: 'Windows flushed the system file cache and purged normal and low-priority standby memory. Windows may rebuild the cache as needed.' };
      return { ok: true, message: `Standby memory was purged, but Windows did not flush the system file cache (error ${Number(result.fileCacheError) || 'unknown'}).` };
    }
    const failed = statuses.find(status => status !== 0);
    return { ok: false, message: `Windows refused part of the deep standby-memory request (status ${failed ?? 'unknown'}).` };
  } catch (_) { return { ok: false, message: 'Windows could not purge standby memory.' }; }
}

module.exports = { stats, trimIdleApps, purgeStandbyList };
