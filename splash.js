(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const splash = $('splash');
  const layer = document.querySelector('.interaction-layer');
  const core = $('core');
  const particles = [...document.querySelectorAll('.stars i')];
  if (!splash || !layer) return;

  // ---- Match the app: theme, accent, motion and sound come from the saved Nexus settings ----
  let settings = {};
  try { settings = (JSON.parse(localStorage.getItem('nexus-tools-v11') || '{}').settings) || {}; } catch (_) { /* Use defaults. */ }
  document.body.classList.toggle('dark', settings.dark !== false);
  document.body.classList.toggle('no-motion', settings.animations === false);
  document.documentElement.dataset.accent = ['violet', 'aqua', 'rose', 'lime', 'amber'].includes(settings.accent) ? settings.accent : 'violet';
  const soundOn = settings.sound !== false;
  const volume = Number.isFinite(settings.volume) ? Math.max(0, Math.min(100, settings.volume)) : 20;

  // ---- Soft audio cues (decorative, never blocks startup) ----
  let audioContext = null;
  let masterGain = null;
  function getAudio() {
    if (!soundOn || volume === 0) return null;
    if (audioContext) return audioContext;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioContext = new Ctx();
      masterGain = audioContext.createGain();
      masterGain.gain.value = 0.055 * Math.min(2, volume / 20);
      masterGain.connect(audioContext.destination);
      return audioContext;
    } catch (_) { return null; }
  }
  function playTone(frequency, duration, type = 'sine', level = 0.45, offset = 0) {
    const context = getAudio();
    if (!context || !masterGain) return;
    try {
      if (context.state === 'suspended') context.resume().catch(() => {});
      const start = context.currentTime + offset;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(80, frequency * 1.18), start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), start + Math.min(0.018, duration * 0.22));
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(masterGain);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.025);
    } catch (_) { /* Audio is decorative. */ }
  }
  const stages = ['start', 'interface', 'permissions', 'updates', 'ready'];
  const notes = [392, 494, 587, 659, 784];
  function milestone(stage) {
    const index = stages.indexOf(stage);
    if (index < 0) return;
    playTone(notes[index], index === 4 ? 0.18 : 0.11, index === 4 ? 'triangle' : 'sine', index === 4 ? 0.62 : 0.36);
    if (index === 4) playTone(1047, 0.16, 'sine', 0.28, 0.06);
  }

  // ---- Live progress. The real startup steps come from the main process. ----
  const fill = $('loader-fill');
  const bar = $('loader');
  const percentText = $('stage-percent');
  const labelText = $('stage-label');
  const detailText = $('stage-detail');
  const versionText = $('version');

  let payload = { stage: 'start', percent: 6, ceiling: 30, label: 'Starting Nexus', detail: 'Getting everything ready', startedAt: Date.now(), minMs: 3500 };
  const history = [payload];   // every step reported so far, in order
  let shownEntry = null;       // the step whose text is on screen
  let stageAt = Date.now();
  let shown = 0;
  let lastFrame = 0;

  function apply(next) {
    if (!next || typeof next !== 'object') return;
    const changed = next.stage !== payload.stage || next.label !== payload.label;
    payload = { ...payload, ...next };
    if (changed) { stageAt = Date.now(); history.push(payload); if (history.length > 24) history.shift(); }
    if (payload.version) versionText.textContent = `Version ${payload.version}`;
  }

  // The text always matches the bar: a step is announced when the bar reaches it, even if the real work finished sooner.
  function syncText() {
    let entry = history[0];
    for (const item of history) if (item.percent <= shown + 1.5) entry = item;
    if (entry === shownEntry) return;
    const stageChanged = !shownEntry || entry.stage !== shownEntry.stage;
    shownEntry = entry;
    labelText.textContent = entry.label;
    detailText.textContent = entry.detail || '';
    if (stageChanged) milestone(entry.stage);
    splash.setAttribute('aria-busy', entry.stage === 'ready' ? 'false' : 'true');
  }

  function frame(now) {
    const dt = Math.min(64, now - (lastFrame || now));
    lastFrame = now;
    const real = Math.max(0, Math.min(100, payload.percent));
    const ceiling = Math.max(real, Math.min(100, payload.ceiling));
    // Between real steps the bar creeps slowly toward the next step, so it always feels alive.
    const creep = real + (ceiling - real) * (1 - Math.exp(-(Date.now() - stageAt) / 2600));
    // It also never outruns a steady ramp, so a very fast start still reads as a loading sequence.
    const ramp = (Date.now() - payload.startedAt) / Math.max(1, payload.minMs) * 100;
    const target = Math.max(shown, Math.min(creep, ramp));
    shown += (target - shown) * (1 - Math.exp(-dt / 130));
    if (target - shown < 0.05) shown = target;
    syncText();
    const rounded = Math.min(100, Math.round(shown));
    fill.style.width = `${Math.min(100, shown).toFixed(2)}%`;
    percentText.textContent = `${rounded}%`;
    bar.setAttribute('aria-valuenow', String(rounded));
    requestAnimationFrame(frame);
  }

  const bridge = window.nexusSplash;
  if (bridge) {
    bridge.onProgress(apply);
    bridge.onExit(() => splash.classList.add('exit'));
    bridge.getState().then(apply).catch(() => {});
  }
  requestAnimationFrame(frame);

  // ---- Little touches: the emblem leans toward your pointer, particles scatter, clicks burst ----
  let pointer = { x: 260, y: 165 };
  let pointerFrame = 0;
  let lastClickAt = 0;
  function updatePointer() {
    pointerFrame = 0;
    const rect = layer.getBoundingClientRect();
    const x = pointer.x - rect.left;
    const y = pointer.y - rect.top;
    if (core) {
      core.style.setProperty('--px', (Math.max(-1, Math.min(1, x / rect.width * 2 - 1))).toFixed(3));
      core.style.setProperty('--py', (Math.max(-1, Math.min(1, y / rect.height * 2 - 1))).toFixed(3));
    }
    particles.forEach(particle => {
      const dx = particle.offsetLeft + particle.offsetWidth / 2 - x;
      const dy = particle.offsetTop + particle.offsetHeight / 2 - y;
      const distance = Math.hypot(dx, dy);
      if (distance > 105) { particle.style.setProperty('--particle-x', '0px'); particle.style.setProperty('--particle-y', '0px'); particle.style.scale = '1'; return; }
      const force = (1 - distance / 105) * 18;
      const length = Math.max(1, distance);
      particle.style.setProperty('--particle-x', `${dx / length * force}px`);
      particle.style.setProperty('--particle-y', `${dy / length * force}px`);
      particle.style.scale = `${1 + (1 - distance / 105) * 0.8}`;
    });
  }
  function createBurst(event) {
    const rect = layer.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const now = performance.now();
    if (now - lastClickAt < 85) return;
    lastClickAt = now;
    const ring = document.createElement('span');
    ring.className = 'click-burst';
    ring.style.left = `${x}px`; ring.style.top = `${y}px`;
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), 700);
    const colors = ['var(--accent)', 'var(--accent-2)', 'var(--good)'];
    for (let index = 0; index < 10; index += 1) {
      const particle = document.createElement('span');
      const angle = index / 10 * Math.PI * 2;
      const distance = 26 + Math.random() * 28;
      particle.className = 'click-particle';
      particle.style.left = `${x}px`; particle.style.top = `${y}px`;
      particle.style.setProperty('--burst-x', `${Math.cos(angle) * distance}px`);
      particle.style.setProperty('--burst-y', `${Math.sin(angle) * distance}px`);
      particle.style.setProperty('--particle-color', colors[index % 3]);
      layer.appendChild(particle);
      setTimeout(() => particle.remove(), 680);
    }
    playTone(240 + Math.random() * 80, 0.075, 'triangle', 0.5);
    playTone(620 + Math.random() * 100, 0.09, 'sine', 0.28, 0.035);
  }
  layer.addEventListener('pointermove', event => {
    pointer = { x: event.clientX, y: event.clientY };
    if (!pointerFrame) pointerFrame = requestAnimationFrame(updatePointer);
  }, { passive: true });
  layer.addEventListener('pointerdown', event => { if (event.button === 0) { getAudio(); createBurst(event); } });
  layer.addEventListener('pointerleave', () => {
    if (core) { core.style.setProperty('--px', '0'); core.style.setProperty('--py', '0'); }
    particles.forEach(particle => { particle.style.setProperty('--particle-x', '0px'); particle.style.setProperty('--particle-y', '0px'); particle.style.scale = '1'; });
  });
})();
