(() => {
  const values = {
    cpu: document.getElementById('cpu'), memory: document.getElementById('memory'), gpu: document.getElementById('gpu'),
    temperature: document.getElementById('temperature')
  };
  const bars = { cpu: document.getElementById('cpu-bar'), memory: document.getElementById('memory-bar'), gpu: document.getElementById('gpu-bar') };
  const format = value => { const n = Number(value) || 0; if (n < 1024) return `${Math.round(n)} B`; const units = ['KB','MB','GB','TB']; let v = n, i = -1; do { v /= 1024; i++; } while (v >= 1024 && i < units.length - 1); return `${v >= 100 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`; };
  let settings = { cpu: true, memory: true, gpu: true, temperature: false };
  const applySettings = next => {
    settings = { ...settings, ...(next || {}) };
    document.querySelectorAll('[data-metric]').forEach(node => { node.hidden = settings[node.dataset.metric] !== true; });
  };
  const applyOpacity = value => { const alpha = Math.max(.05, Math.min(1, Number(value) || .92)); document.body.style.setProperty('--panel-alpha', alpha.toFixed(2)); };
  const setMetric = (key, text, width) => {
    if (values[key]) values[key].textContent = text;
    if (bars[key]) bars[key].style.width = `${Math.min(100, Math.max(0, Number(width) || 0))}%`;
  };
  window.nexusOverlay?.onSettings?.(applySettings);
  window.nexusOverlay?.onOpacity?.(applyOpacity);
  window.nexusOverlay?.onMetrics?.(metrics => {
    const c = Number(metrics?.cpu?.usage) || 0, m = metrics?.memory;
    const usage = Number(m?.usage) || 0, gpuUsage = Number.isFinite(Number(metrics?.gpu?.usage)) ? Number(metrics.gpu.usage) : null;
    setMetric('cpu', `${c}%`, c); setMetric('memory', m ? `${usage}%` : '—', usage); setMetric('gpu', gpuUsage === null ? '—' : `${gpuUsage}%`, gpuUsage || 0);
    if (values.memory) values.memory.title = m ? `${format(m.used)} used of ${format(m.total)}` : '';
    const temperature = Number(metrics?.gpu?.temperature);
    if (values.temperature) values.temperature.textContent = Number.isFinite(temperature) ? `${Math.round(temperature)}°C` : '—';
  });
  applySettings(settings);
  applyOpacity(.92);
})();
