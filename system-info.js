'use strict';
const os = require('os');
const powershell = require('./powershell');
let gpuUsageCache = { at: 0, value: null };
let gpuTemperatureCache = { at: 0, value: null };

function cpuSnapshot() {
  return os.cpus().reduce((total, cpu) => {
    const times = cpu.times;
    return { idle: total.idle + times.idle, total: total.total + times.user + times.nice + times.sys + times.irq + times.idle };
  }, { idle: 0, total: 0 });
}

async function cpuUsage() {
  const before = cpuSnapshot();
  await new Promise(resolve => setTimeout(resolve, 180));
  const after = cpuSnapshot();
  const total = after.total - before.total;
  const idle = after.idle - before.idle;
  return total > 0 ? Math.max(0, Math.min(100, Math.round((1 - idle / total) * 100))) : 0;
}

async function gpuUsage() {
  if (process.platform !== 'win32') return null;
  if (Date.now() - gpuUsageCache.at < 700) return gpuUsageCache.value;
  const script = `$samples = @(Get-Counter -Counter '\\GPU Engine(*)\\Utilization Percentage' -ErrorAction SilentlyContinue).CounterSamples
if ($samples.Count -gt 0) { [math]::Round(($samples | Measure-Object -Property CookedValue -Maximum).Maximum) } else { 'null' }`;
  try {
    const value = String(await powershell.run(script, { timeout: 5000, strict: false })).trim();
    const number = Number(value);
    gpuUsageCache = { at: Date.now(), value: Number.isFinite(number) ? Math.max(0, Math.min(100, number)) : null };
    return gpuUsageCache.value;
  } catch (_) { gpuUsageCache = { at: Date.now(), value: null }; return null; }
}

async function gpuTemperature() {
  if (process.platform !== 'win32') return null;
  if (Date.now() - gpuTemperatureCache.at < 5000) return gpuTemperatureCache.value;
  const script = `if (Get-Command nvidia-smi -ErrorAction SilentlyContinue) { nvidia-smi --query-gpu=temperature.gpu --format=csv,noheader,nounits } else { 'null' }`;
  try {
    const lines = String(await powershell.run(script, { timeout: 4000, strict: false })).split(/\r?\n/).map(line => Number(line.trim())).filter(Number.isFinite);
    gpuTemperatureCache = { at: Date.now(), value: lines.length ? Math.max(0, Math.min(120, Math.round(lines[0]))) : null };
    return gpuTemperatureCache.value;
  } catch (_) { gpuTemperatureCache = { at: Date.now(), value: null }; return null; }
}

async function live() {
  const [usage, gpu, temperature] = await Promise.all([cpuUsage(), gpuUsage(), gpuTemperature()]);
  const total = os.totalmem();
  const free = os.freemem();
  return {
    cpu: { usage, cores: os.cpus().length },
    memory: { total, free, used: Math.max(0, total - free), usage: total ? Math.round((total - free) / total * 100) : 0 },
    gpu: { usage, temperature },
    uptime: os.uptime(),
    checkedAt: Date.now()
  };
}

async function windowsDetails() {
  if (process.platform !== 'win32') return { os: {}, gpus: [], drives: [] };
  const script = `$os = Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,BuildNumber,LastBootUpTime
$gpus = @(Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM,DriverVersion,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate)
$drives = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | Select-Object DeviceID,Size,FreeSpace)
[pscustomobject]@{ os = $os; gpus = $gpus; drives = $drives } | ConvertTo-Json -Compress -Depth 4`;
  try {
    const parsed = JSON.parse(await powershell.run(script, { timeout: 12000, strict: false }) || '{}');
    return { os: parsed.os || {}, gpus: Array.isArray(parsed.gpus) ? parsed.gpus : parsed.gpus ? [parsed.gpus] : [], drives: Array.isArray(parsed.drives) ? parsed.drives : parsed.drives ? [parsed.drives] : [] };
  } catch (_) { return { os: {}, gpus: [], drives: [] }; }
}

async function info() {
  const [current, details] = await Promise.all([live(), windowsDetails()]);
  return {
    supported: process.platform === 'win32',
    computer: os.hostname(),
    platform: process.platform,
    arch: process.arch,
    cpu: { model: os.cpus()[0]?.model || 'Unknown processor', ...current.cpu },
    memory: current.memory,
    gpu: current.gpu,
    uptime: current.uptime,
    os: details.os,
    gpus: details.gpus,
    drives: details.drives,
    checkedAt: current.checkedAt
  };
}

module.exports = { info, live };
