(() => {
  'use strict';
  const { icon, escape, heading, toggle, notice, empty } = window.UI;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const defaults = { sound: true, hoverSound: true, clickSound: true, volume: 20, animations: true, dark: false };
  const storageKey = 'nexus-tools-v11';
  const lastSeenVersionKey = 'nexus-last-seen-version';
  const builtInChangelog = {
    '1.9.9': ['Added subtle synthesized audio cues that land on loading-bar milestones.', 'Added a soft two-tone click chirp and neon particle burst when the splash is clicked.', 'Audio is generated locally with Web Audio, uses no external files, and never blocks startup if unavailable.'],
    '1.9.8': ['Made the loading bar itself continuously live instead of only pulsing after completion.', 'Added a nonstop energy wave, moving highlight, flowing gradient colors, glowing head, and breathing track glow across the entire loading line.', 'The live bar continues moving while the rest of the animated splash runs and until the cinematic handoff finishes.'],
    '1.9.7': ['Made the startup loading line fill all the way to the end instead of looping as an indeterminate strip.', 'Kept the entire splash scene alive with a glowing progress head, moving light sweep, pulsing completion state, and continuously animated background.', 'Added a smooth cinematic fade from the completed splash into the main Nexus window.'],
    '1.9.6': ['Rebuilt the startup splash as a cinematic Nexus launch sequence.', 'Added animated neon orbit rings, a moving grid, particles, scan light, layered glow, and staged launch telemetry.', 'The six-second minimum startup timing and main app behavior remain unchanged.'],
    '1.9.5': ['Updated the visible Nexus wording to match the upcoming Game Launcher direction.', 'Replaced FPS profile and backup messaging with simple game-library and launch-ready language.', 'No launcher functionality, updater behavior, or settings behavior was changed in this wording-only update.'],
    '1.9.4': ['Restored the visible Check for updates button in the toolbar.', 'Manual checks now open a live NVIDIA-style progress panel with percentage, downloaded amount, speed, and remaining time.', 'The existing silent updater backend and verified Install and restart flow remain in place.'],
    '1.9.3': ['Updated the Windows .exe, desktop shortcut, and Start Menu icon with the new Nexus logo.', 'The in-app Nexus interface and splash branding remain unchanged.', 'No updater, game-profile, or Clean-page behavior was changed.'],
    '1.9.2': ['Added a six-second animated Nexus startup experience with staged loading feedback.', 'Refined the interface with richer card depth, toolbar glass, smoother app handoff, and a subtle Home-page light sweep.', 'Kept the updater, game-profile safety, and Windows junk-file cleaner behavior unchanged.'],
    '1.9.0': ['Added a Clean page with a broom icon for removing Windows junk files.', 'Cleans %TEMP%, Windows Temp, Prefetch, the thumbnail cache, Windows Update downloads, crash dumps, browser caches, the Recycle Bin and the DNS cache.', 'Nexus now asks for administrator access when it opens so system folders can be cleaned.'],
    '1.8.1': ['Added a smooth full-turn animation when the refresh icon is clicked.', 'The refresh motion gives clear feedback while Nexus checks for updates.', 'The green update icon and silent installation behavior remain unchanged.'],
    '1.8.0': ['Added a soft live-light background with drifting aurora motion.', 'Improved Home and Settings navigation with a sliding page transition and animated active indicator.', 'Added staggered content entrance motion while respecting the animations setting.'],
    '1.7.2': ['Polished bold typography across navigation, metrics, and window labels.', 'Fixed the Home screen version fallback so it shows the current app version immediately.', 'Kept spacing, colors, animations, and the Discord-style updater unchanged.'],
    '1.7.1': ['Refined Nexus typography with bold, clearer text throughout the interface.', 'Added stronger heading hierarchy and a polished Windows-native font stack.', 'Kept the existing colors, layout, animations, and updater behavior unchanged.'],
    '1.7.0': ['Disabled accidental text selection in the Nexus interface.', 'Double-clicking UI text no longer highlights or copies it.', 'Buttons, controls, sliders, and app interactions continue to work normally.'],
    '1.6.8': ['Made the toolbar update check silent, without opening the old update dialog.', 'Clicking the green update icon now immediately closes Nexus and installs the downloaded update.', 'The refresh icon changes to the install icon only after an update is ready.'],
    '1.6.7': ['Fixed the updater toolbar so the refresh and green install icons are mutually exclusive.', 'The refresh icon is shown only when no update is ready.', 'The green download/install icon is shown only after an update has finished downloading.'],
    '1.6.6': ['Changed the toolbar updater to an icon-only control.', 'The refresh icon checks for updates when no update is available.', 'The supplied green download icon appears when an update is ready to install.'],
    '1.6.5': ['Updated the toolbar updater to show Check for updates when no update is available.', 'Added a download/install icon and Install update label when a downloaded update is ready.', 'Kept the detailed progress and install dialog available when the updater is opened.'],
    '1.6.4': ['Removed the Current focus section from Home.', 'Moved What’s new lower onto the Home page in a dedicated release-notes card.', 'Kept the full changelog available from the new Home-page card.'],
    '1.6.3': ['Added an NVIDIA-style update panel with live percentage, downloaded size, speed, and remaining time.', 'Added verified-ready, preparing-installation, and retry states.', 'Kept the existing silent per-user installer and GitHub updater backend unchanged.'],
    '1.6.2': ['Simplified the sidebar to Home and Settings only.', 'Temporarily removed the old device testing, tuning, history, profiles, and game tabs from the visible interface.', 'Updated Home to focus on the new FPS Game Profile Manager direction.'],
    '1.6.1': ['Improved the Windows release asset publishing so the installer, latest.yml, and blockmap arrive together.', 'Reworked Nexus into an FPS Game Profile Manager.', 'Added backup-first Optimize and Restore actions for verified reversible game profiles.'],
    '1.6.0': ['Reworked Nexus into an FPS Game Profile Manager.', 'Detects installed games from major launchers and Windows game entries.', 'Added backup-first Optimize and Restore actions for verified reversible game profiles.'],
    '1.5.6': ['Added a safe DualShock 4 tuning page with controller detection and live input diagnostics.', 'Added observed sampling-rate and stick-drift readings.', 'Added a saved local dead-zone profile without changing controller hardware.'],
    '1.5.5': ['Changed the Windows desktop and Start Menu icon to the new controller artwork.', 'The supplied controller logo is now used by the installer and application shortcuts.'],
    '1.5.3': ['Added a What’s new window after updates.', 'Added a toolbar shortcut so release notes can be opened anytime.', 'Improved update messaging with a clear version and change summary.'],
    '1.5.2': ['Introduced the new geometric Nexus logo in the sidebar and title bar.', 'Added a modern gradient emblem with light and dark theme support.'],
    '1.5.1': ['Improved the Windows installer update flow.', 'Fixed update packaging so the installer and update metadata are delivered together.'],
    '1.5.0': ['Added the Electron updater with silent install and restart.', 'Added read-only device scanning and safe tuning target choices.']
  };
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch (_) { /* Use defaults for invalid data. */ }
  const state = {
    page: 'home',
    settings: { ...defaults, ...(stored.settings || {}) },
    history: Array.isArray(stored.history) ? stored.history : [],
    profiles: Array.isArray(stored.profiles) ? stored.profiles : [],
    duration: [5, 10, 20].includes(stored.duration) ? stored.duration : 10,
    deadzone: Number.isFinite(stored.deadzone) ? stored.deadzone : 10,
    tuningRate: [300, 500, 1000].includes(stored.tuningRate) ? stored.tuningRate : 500,
    tuningDevice: stored.tuningDevice || ''
  };
  function renderUpdateDialog() {
    const dialog = $('#update-dialog');
    if (!dialog) return;
    const s = updateState || { status: 'idle' };
    const title = $('#update-title'), message = $('#update-message');
    const bar = $('#update-progress'), barFill = bar?.firstElementChild, button = $('#restart-app'), retry = $('#retry-update');
    const details = $('#update-details');
    const formatBytes = value => { const n = Number(value) || 0; if (n < 1024) return `${n} B`; const units = ['KB', 'MB', 'GB']; let size = n; let unit = -1; do { size /= 1024; unit += 1; } while (size >= 1024 && unit < units.length - 1); return `${size.toFixed(size >= 100 ? 0 : size >= 10 ? 1 : 2)} ${units[unit]}`; };
    const formatSpeed = value => `${formatBytes(value)}/s`;
    const formatEta = (transferred, total, speed) => { const remaining = total > transferred && speed > 0 ? Math.ceil((total - transferred) / speed) : 0; if (!remaining) return 'Calculating…'; const minutes = Math.floor(remaining / 60); return minutes ? `${minutes}m ${remaining % 60}s left` : `${remaining}s left`; };
    $('#update-version').textContent = appVersion;
    bar.hidden = true;
    if (details) details.hidden = true;
    button.hidden = true;
    button.disabled = false;
    button.textContent = 'Install and restart';
    if (retry) { retry.hidden = true; retry.disabled = false; retry.textContent = 'Try again'; }
    if (s.status === 'checking') { title.textContent = 'Checking for updates…'; message.textContent = 'Connecting to the Nexus update feed.'; }
    else if (s.status === 'downloading') {
      title.textContent = `Downloading Nexus ${s.version || ''}…`.replace(' …', '…');
      message.textContent = 'You can keep using Nexus while the update downloads.';
      bar.hidden = false; barFill.style.width = `${s.percent || 0}%`;
      if (details) { details.hidden = false; $('#update-percent').textContent = `${s.percent || 0}%`; $('#update-transferred').textContent = s.total ? `${formatBytes(s.transferred)} / ${formatBytes(s.total)}` : formatBytes(s.transferred); $('#update-speed').textContent = s.bytesPerSecond ? formatSpeed(s.bytesPerSecond) : 'Starting…'; $('#update-eta').textContent = formatEta(s.transferred, s.total, s.bytesPerSecond); }
    }
    else if (s.status === 'ready') {
      title.textContent = `Nexus ${s.version} is ready to install`;
      message.textContent = s.notes || 'Download verified. Restart Nexus to finish installing the update.';
      button.hidden = false;
    }
    else if (s.status === 'installing') { title.textContent = 'Preparing installation…'; message.textContent = 'Nexus is closing safely and installing the verified update.'; button.hidden = false; button.disabled = true; button.textContent = 'Installing…'; }
    else if (s.status === 'none') { title.textContent = 'You’re up to date'; message.textContent = 'Nexus is running the latest version.'; }
    else if (s.status === 'dev') { title.textContent = 'Updates run in the installed app'; message.textContent = 'This is a development build, so update checks are turned off.'; }
    else if (s.status === 'error') { title.textContent = 'Update check unavailable'; message.textContent = 'The update feed could not be reached. You can try again.'; if (retry) retry.hidden = false; }
    else { title.textContent = 'Check for updates'; message.textContent = 'Nexus will check the official update feed.'; }
    const toolbarButton = $('#update-button');
    if (toolbarButton) {
      toolbarButton.classList.toggle('has-update', s.status === 'ready');
      const refreshIcon = toolbarButton.querySelector('.update-refresh-icon');
      const downloadImage = toolbarButton.querySelector('.update-download-image');
      const label = toolbarButton.querySelector('.update-label');
      const ready = s.status === 'ready';
      if (refreshIcon) refreshIcon.hidden = ready;
      if (downloadImage) downloadImage.hidden = !ready;
      if (label) label.textContent = ready ? 'Install and restart' : 'Check for updates';
      toolbarButton.disabled = s.status === 'checking' || s.status === 'downloading';
      toolbarButton.setAttribute('aria-label', ready ? 'Install and restart' : 'Check for updates');
      toolbarButton.title = ready ? 'Install and restart' : 'Check for updates';
    }
  }
  window.aurora?.onUpdateState?.(state => { updateState = state; renderUpdateDialog(); });
  window.aurora?.getUpdateState?.().then(state => { if (state) { updateState = state; renderUpdateDialog(); } }).catch(() => {});
  const pageTitles = { home: 'Home', clean: 'Clean', settings: 'Settings' };
  let appVersion = '1.9.8';
  let updateState = { status: 'idle' };
  function changelogEntries(version = appVersion, notes = '') {
    const external = String(notes || '').split(/\n+/).map(item => item.replace(/^[-*•]\s*/, '').trim()).filter(Boolean);
    return external.length ? external : (builtInChangelog[version] || ['Bug fixes and small improvements for a smoother Nexus experience.']);
  }
  function showChangelog(version = appVersion, notes = '') {
    const dialog = $('#changelog-dialog');
    if (!dialog) return;
    $('#changelog-title').textContent = `What’s new in Nexus ${version}`;
    $('#changelog-intro').textContent = version === appVersion ? 'Here are the latest changes in this version.' : `Changes included in Nexus ${version}.`;
    $('#changelog-list').innerHTML = changelogEntries(version, notes).map(item => `<div class="changelog-item"><span class="changelog-check">${icon('check')}</span><span>${escape(item)}</span></div>`).join('');
    if (!dialog.open) dialog.showModal();
  }
  function markVersionSeen(version) {
    try { localStorage.setItem(lastSeenVersionKey, version); } catch (_) { /* Optional convenience only. */ }
  }
  window.aurora?.version?.().then(v => {
    if (!v) return;
    appVersion = v;
    const previous = localStorage.getItem(lastSeenVersionKey);
    const versionLabel = $('.sidebar-version');
    if (versionLabel) versionLabel.innerHTML = `Nexus ${escape(appVersion)} <span>·</span> Windows`;
    $('#update-version').textContent = appVersion;
    if (previous && previous !== appVersion) showChangelog(appVersion);
    markVersionSeen(appVersion);
  }).catch(() => {});
  let audioContext;
  let toastTimer;
  let mouseTimer;
  let mouseStart = 0;
  let mouseLast = null;
  let mouseIntervals = [];
  let mouseRunning = false;
  let mouseResult = null;
  let keyboardEnabled = true;
  let keyCount = 0;
  let keyLog = [];
  const pressedKeys = new Set();
  let controllerEnabled = true;
  let controllerFrame;
  let controllerId = '';
  let selectedController = null;
  let scannedDevices = [];
  let deviceScanMessage = '';
  let deviceScanBusy = false;
  let hasScannedDevices = false;
  let ds4TuneFrame;
  let ds4TuneStarted = 0;
  let ds4TuneSamples = 0;
  let ds4LeftDrift = [];
  let ds4RightDrift = [];
  let games = [];
  let gameScanBusy = false;
  let gameScanMessage = '';
  let gameActionBusy = '';

  function save() {
    try {
      const { settings, history, profiles, duration, deadzone, tuningRate, tuningDevice } = state;
      localStorage.setItem(storageKey, JSON.stringify({ settings, history, profiles, duration, deadzone, tuningRate, tuningDevice }));
      return true;
    } catch (_) {
      toast('Changes could not be saved. Local storage is unavailable.');
      return false;
    }
  }

  function applyAppearance() {
    document.body.classList.toggle('dark', Boolean(state.settings.dark));
    document.body.classList.toggle('no-motion', !state.settings.animations);
  }

  function fillIcons() {
    $$('[data-icon]').forEach(node => { node.innerHTML = icon(node.dataset.icon); });
  }

  function toast(message) {
    $('#toast-message').textContent = message;
    $('#toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 3300);
  }

  function ripple(event) {
    const target = event.target.closest('button');
    if (!target || target.disabled || target.classList.contains('window-control')) return;
    const rect = target.getBoundingClientRect();
    const ring = document.createElement('i');
    ring.className = 'click-ripple';
    ring.style.left = `${event.clientX - rect.left}px`;
    ring.style.top = `${event.clientY - rect.top}px`;
    target.appendChild(ring);
    setTimeout(() => ring.remove(), 480);
  }

  function sound(type = 'click') {
    const settings = state.settings;
    if (!settings.sound || Number(settings.volume) <= 0) return;
    if (type === 'hover' && !settings.hoverSound) return;
    if (type === 'click' && !settings.clickSound) return;
    if (type === 'hover' && (!audioContext || audioContext.state !== 'running')) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === 'suspended') audioContext.resume();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const start = audioContext.currentTime;
      const length = type === 'hover' ? 0.035 : 0.08;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(type === 'hover' ? 520 : 420, start);
      oscillator.frequency.exponentialRampToValueAtTime(type === 'hover' ? 590 : 570, start + length);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, settings.volume / 100 * 0.07), start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(start);
      oscillator.stop(start + length + 0.01);
    } catch (_) { /* Audio must never interrupt a device test. */ }
  }

  let cleanState = { scan: null, scanning: false, busy: false, current: '', selected: new Set(), results: {}, message: '' };
  const formatSize = value => {
    const n = Number(value) || 0;
    if (n < 1024) return `${n} B`;
    const units = ['KB', 'MB', 'GB', 'TB'];
    let size = n, unit = -1;
    do { size /= 1024; unit++; } while (size >= 1024 && unit < units.length - 1);
    return `${size >= 100 ? size.toFixed(0) : size.toFixed(1)} ${units[unit]}`;
  };
  function cleanSelectedBytes() {
    if (!cleanState.scan) return 0;
    return cleanState.scan.categories.filter(item => cleanState.selected.has(item.id)).reduce((sum, item) => sum + (item.bytes || 0), 0);
  }
  function cleanPage() {
    const scan = cleanState.scan;
    const busy = cleanState.scanning || cleanState.busy;
    const action = `<button class="button secondary" id="scan-clean" ${busy ? 'disabled' : ''}>${cleanState.scanning ? 'Scanning…' : 'Rescan'}</button>`;
    let body;
    if (cleanState.scanning && !scan) body = '<div class="device-empty">Measuring junk files…</div>';
    else if (!scan) body = `<div class="device-empty"><strong>Nothing scanned yet</strong><p>${escape(cleanState.message || 'Click Rescan to see how much junk Nexus can remove.')}</p></div>`;
    else if (!scan.supported) body = `<div class="device-empty"><strong>Cleaning is not available here</strong><p>${escape(scan.message)}</p></div>`;
    else {
      const rows = scan.categories.map(item => {
        const locked = item.adminOnly && !scan.isAdmin;
        const result = cleanState.results[item.id];
        const size = item.bytes === null ? 'No files' : `${formatSize(item.bytes)}${item.files ? ` · ${item.files.toLocaleString()} files` : ''}`;
        const status = cleanState.current === item.id ? '<span class="badge purple">Cleaning…</span>' : result ? `<span class="badge ${result.ok ? 'green' : 'neutral'}">${result.ok ? (result.bytes ? `Freed ${formatSize(result.bytes)}` : 'Done') : 'Not cleaned'}</span>` : locked ? '<span class="badge neutral">Needs administrator</span>' : '';
        return `<label class="card clean-row ${locked ? 'locked' : ''}"><input type="checkbox" data-clean="${escape(item.id)}" ${cleanState.selected.has(item.id) && !locked ? 'checked' : ''} ${locked || busy ? 'disabled' : ''}><span class="clean-check" aria-hidden="true"><span class="nav-icon">${icon('check')}</span></span><span class="clean-text"><strong>${escape(item.label)}</strong><small>${escape(result?.message && !result.ok ? result.message : item.description)}${result && result.ok && result.skipped ? ' ' + escape(result.message) : ''}</small></span><span class="clean-size">${escape(size)}${status ? `<br>${status}` : ''}</span></label>`;
      }).join('');
      const selected = cleanState.selected.size;
      const total = formatSize(cleanSelectedBytes());
      body = `${scan.isAdmin ? '' : notice('Nexus is not running as administrator, so system folders are turned off. The installed Nexus app always starts as administrator.')}<section class="clean-list">${rows}</section>
        <div class="clean-footer card"><div><strong>${selected ? `${selected} selected · about ${total}` : 'Nothing selected'}</strong><small>Files that Windows or an app is using are skipped, never forced.</small></div><div class="row"><button class="button secondary" id="clean-all" ${busy ? 'disabled' : ''}>Select all</button><button class="button" id="run-clean" ${busy || !selected ? 'disabled' : ''}>${cleanState.busy ? 'Cleaning…' : 'Clean selected'} <span class="nav-icon">${icon('broom')}</span></button></div></div>`;
    }
    return heading('Clean', 'Remove temporary files and caches that Windows and apps leave behind.', action) +
      notice('Nexus only deletes files inside fixed Windows junk folders. Your documents, games, downloads and settings are never touched. Emptying the Recycle Bin cannot be undone.') + body;
  }
  async function scanClean() {
    if (cleanState.scanning || cleanState.busy || !window.aurora?.cleanScan) return;
    cleanState.scanning = true; cleanState.message = ''; cleanState.results = {};
    if (state.page === 'clean') render();
    try {
      const scan = await window.aurora.cleanScan();
      cleanState.scan = scan;
      if (scan?.supported) {
        cleanState.selected = new Set(scan.categories.filter(item => item.defaultOn && !(item.adminOnly && !scan.isAdmin)).map(item => item.id));
      }
    } catch (_) { cleanState.scan = null; cleanState.message = 'The scan could not be completed.'; }
    finally { cleanState.scanning = false; if (state.page === 'clean') render(); }
  }
  async function runClean() {
    const scan = cleanState.scan;
    if (!scan || cleanState.busy) return;
    const ids = scan.categories.filter(item => cleanState.selected.has(item.id) && !(item.adminOnly && !scan.isAdmin)).map(item => item.id);
    if (!ids.length) return;
    const withBin = ids.includes('recycle-bin');
    const ok = await confirmClear('Clean selected junk?', `Nexus will delete about ${formatSize(cleanSelectedBytes())} from ${ids.length} location${ids.length === 1 ? '' : 's'}.${withBin ? ' The Recycle Bin will be emptied permanently.' : ''} Files in use are skipped.`, 'Clean');
    if (!ok) return;
    cleanState.busy = true; cleanState.results = {};
    let freed = 0;
    for (const id of ids) {
      cleanState.current = id; if (state.page === 'clean') render();
      try { const result = await window.aurora.cleanRun(id); cleanState.results[id] = result; if (result?.ok) freed += result.bytes || 0; }
      catch (_) { cleanState.results[id] = { ok: false, message: 'This could not be cleaned.' }; }
    }
    cleanState.current = ''; cleanState.busy = false;
    toast(freed ? `Cleaned ${formatSize(freed)} of junk.` : 'Clean finished. There was nothing to remove.');
    if (state.page === 'clean') render();
  }

  function navigate(page) {
    if (!(page in pageTitles)) return;
    if (mouseRunning) stopMouse(false);
    cancelAnimationFrame(controllerFrame);
    pressedKeys.clear();
    state.page = page;
    $$('.nav-button').forEach(button => {
      const selected = button.dataset.page === page;
      button.classList.toggle('active', selected);
      if (selected) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    $('#breadcrumb').textContent = pageTitles[page];
    render();
    $('#page').focus({ preventScroll: true });
    window.scrollTo(0, 0);
    document.querySelector('.workspace')?.scrollTo(0, 0);
  }

  function homePage() {
    return heading('Nexus Game Launcher.', 'A simple home for your games and launchers.') +
      `<section class="welcome"><div><h2>Your games, ready to play</h2><p>Nexus is evolving into a simple home for your game library. Find your games, keep everything organized, and get ready to launch from one place.</p><button class="button" data-page="settings">Open settings <span class="nav-icon">${icon('arrow')}</span></button></div><div class="welcome-symbol"><span class="nav-icon">${icon('profiles')}</span></div></section>
      ${notice('Nexus is being prepared around simple game discovery and organization. Unsupported games remain detection-only until their launcher experience is ready.')}
      <section class="card whats-new-home"><div class="row space-between"><div><h2>What’s new</h2><p class="small-copy">The latest changes in Nexus.</p></div><span class="badge purple">Nexus ${escape(appVersion)}</span></div><div class="whats-new-list">${changelogEntries(appVersion).slice(0, 3).map(item => `<div class="whats-new-item"><span class="changelog-check">${icon('check')}</span><span>${escape(item)}</span></div>`).join('')}</div><button class="button secondary" id="home-changelog">View full changelog <span class="nav-icon">${icon('arrow')}</span></button></section>`;
  }

  function iconButtonArrow() { return `<span class="nav-icon">${icon('arrow')}</span>`; }

  function mousePage() {
    return heading('Mouse test', 'Check pointer-event timing while you move your mouse.') +
      notice('These are application-level pointer events, not raw USB polling or end-to-end latency. Display refresh rate, event batching, system load, and pauses affect the result. This tool cannot verify 1,000–8,000 Hz hardware polling.') +
      `<section class="split"><article class="card"><h2>Run a quick test</h2><p class="small-copy">Choose a duration, then move in circles inside the test area.</p><label class="form-label" for="test-duration">Test duration</label><div class="row"><select id="test-duration">${[5, 10, 20].map(value => `<option value="${value}" ${state.duration === value ? 'selected' : ''}>${value} seconds</option>`).join('')}</select><button class="button" id="start-mouse">Start test</button><button class="button secondary" id="stop-mouse" disabled>Stop</button></div><div id="mouse-area" class="test-area"><span class="nav-icon">${icon('mouse')}</span><strong id="mouse-instruction">Your test starts here</strong><small id="mouse-status">Click Start test, then keep your mouse moving in this area.</small></div><div class="progress-track"><div id="mouse-progress" class="progress-fill"></div></div><div class="field-hint" id="mouse-time">Ready when you are</div></article>
      <article class="card"><div class="row space-between"><h2>Results</h2><span class="badge neutral" id="mouse-result-label">No test yet</span></div><p class="small-copy" style="margin-bottom:20px">Numbers only appear after real movement.</p><div class="metrics"><div class="metric"><small>Observed event rate</small><b id="event-rate">—</b></div><div class="metric"><small>Average interval</small><b id="event-interval">—</b></div><div class="metric"><small>Interval variation</small><b id="event-variation">—</b></div><div class="metric"><small>Timing samples</small><b id="event-samples">0</b></div></div><ul class="helper-list"><li>Keep moving for the whole test.</li><li>Pauses lower the observed event rate.</li><li>Use the same movement for comparisons.</li><li>Variation is timing spread, not input latency.</li></ul></article></section>`;
  }

  const keyCodes = ['Escape', ...Array.from({ length: 10 }, (_, i) => `Digit${(i + 1) % 10}`), ...'QWERTYUIOPASDFGHJKLZXCVBNM'.split('').map(value => `Key${value}`), 'ShiftLeft', 'ControlLeft', 'AltLeft', 'Space', 'Enter', 'Backspace', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'];
  function keyLabel(code) {
    const names = { Escape: 'Esc', ShiftLeft: 'Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', Space: 'Space', Enter: 'Enter', Backspace: '⌫', ArrowLeft: '←', ArrowUp: '↑', ArrowDown: '↓', ArrowRight: '→' };
    return names[code] || code.replace(/^Key|^Digit/, '');
  }

  function keyboardPage() {
    return heading('Keyboard test', 'Press a few keys and check what this app receives.', `<button class="button secondary" id="clear-keys">Clear test</button>`) +
      notice('This checks key registration inside the app. It does not measure switch latency or change debounce settings. Windows may intercept shortcuts before they reach this window.') +
      `<section class="split"><article class="card"><h2>Live key feedback</h2>${toggle('keyboard-enabled', 'Listen for keys', 'Off stops key capture. On shows your key presses below.', keyboardEnabled)}<div class="key-grid">${keyCodes.map(code => `<span class="key" data-code="${code}">${keyLabel(code)}</span>`).join('')}</div><p class="field-hint" style="margin-top:18px">Click a blank part of this window before testing. Keys light up while held.</p></article><article class="card"><h2>Recent key presses</h2><p class="small-copy" style="margin-bottom:17px"><b id="key-count">${keyCount}</b> key presses in this session</p><div id="key-events">${keyLog.length ? keyRows() : empty('keyboard', 'Nothing pressed yet', 'Press any key to see it here.')}</div></article></section>`;
  }

  function keyRows() {
    return keyLog.map(entry => `<div class="key-event"><strong>${escape(entry.name)}</strong><span>${escape(entry.time)}</span></div>`).join('');
  }

  function controllerPage() {
    return heading('Controller test', 'Connect a controller, then press one of its buttons.') +
      notice('Works with controllers exposed by the Windows browser gamepad interface. Button labels are generic for unmapped devices. Dead zone changes only this visualizer, not your controller or games.') +
      `<section class="split"><article class="card"><div class="row space-between"><h2>Live input</h2><span class="badge neutral" id="controller-badge">Looking for a controller</span></div>${toggle('controller-enabled', 'Live monitoring', 'Off stops reading input. On resumes sticks, triggers, and buttons.', controllerEnabled)}<div id="controller-connection">${empty('controller', 'Waiting for your controller', 'Connect via USB or Bluetooth and press a button to make it visible.')}</div><div id="controller-input" hidden><label class="form-label" for="controller-select">Controller</label><select id="controller-select" style="width:100%"></select><p id="controller-name" class="field-hint"></p><div class="stick-grid"><div><div class="stick-disc"><i class="stick-marker" id="left-stick"></i></div><h3>Left stick</h3><small id="left-coordinates">X 0.00 · Y 0.00</small></div><div><div class="stick-disc"><i class="stick-marker" id="right-stick"></i></div><h3>Right stick</h3><small id="right-coordinates">X 0.00 · Y 0.00</small></div></div><div class="trigger"><span>Left trigger</span><div class="progress-track"><div class="progress-fill" id="left-trigger"></div></div><span id="left-trigger-value">0%</span></div><div class="trigger"><span>Right trigger</span><div class="progress-track"><div class="progress-fill" id="right-trigger"></div></div><span id="right-trigger-value">0%</span></div><h3 style="margin-top:21px;font-size:12px">Buttons</h3><div class="controller-buttons" id="controller-buttons"></div></div></article>
      <article class="card"><h2>Visualizer settings</h2><label class="form-label" for="deadzone">Preview dead zone</label><div class="range-row"><input type="range" id="deadzone" min="0" max="30" value="${state.deadzone}"><output id="deadzone-value">${state.deadzone}%</output></div><p class="small-copy">Small stick movements below this threshold are hidden in the diagram. The coordinates still show raw input.</p><ul class="helper-list"><li>Let go of the sticks to check for drift.</li><li>Press each button to see it light up.</li><li>Device battery data is not available here.</li><li>This app never alters device settings.</li></ul></article></section>`;
  }

  function devicesPage() {
    const groups = scannedDevices.reduce((result, device) => { const key = device.className || 'Other'; (result[key] ||= []).push(device); return result; }, {});
    const categoryIcon = { Mouse: 'mouse', Keyboard: 'keyboard', Controller: 'controller' };
    const content = deviceScanBusy ? '<div class="device-empty">Reading supported gaming input devices…</div>' : deviceScanMessage && !scannedDevices.length ? `<div class="device-empty"><strong>No supported input devices found</strong><p>${escape(deviceScanMessage)}</p></div>` : scannedDevices.length ? Object.entries(groups).sort(([a], [b]) => a.localeCompare(b)).map(([group, devices]) => `<section class="device-group"><div class="device-group-title"><h3>${escape(group)}</h3><span>${devices.length} device${devices.length === 1 ? '' : 's'}</span></div>${devices.map(device => `<article class="device-row"><div class="device-leading">${icon(categoryIcon[device.className] || 'controller')}</div><div class="device-details"><strong>${escape(device.name)}</strong><small>${escape(device.instanceId || 'Instance ID unavailable')}</small></div><span class="badge ${String(device.status).toLowerCase() === 'ok' ? 'green' : 'neutral'}">${escape(device.status)}</span></article>`).join('')}</section>`).join('') : '<div class="device-empty"><strong>No scan performed yet</strong><p>Click Scan devices to find your mouse, keyboard, and controller.</p></div>';
    return heading('Devices', 'Find supported gaming input devices without listing unrelated Windows hardware.', `<button class="button" id="scan-devices" ${deviceScanBusy ? 'disabled' : ''}>${deviceScanBusy ? 'Scanning…' : 'Scan devices'} <span class="nav-icon">${icon('arrow')}</span></button>`) + notice('Read-only focused scan. Nexus looks for mice, keyboards, and controllers such as PlayStation DualShock 4 and DualSense 5. It does not install drivers, change firmware, alter polling settings, or overclock anything.') + `<section class="card devices-card"><div class="row space-between"><div><h2>Gaming input devices</h2><p class="small-copy">Only supported mouse, keyboard, and controller entries reported as present by Windows.</p></div><span class="badge neutral">${scannedDevices.length} found</span></div><div class="device-list">${content}</div></section>`;
  }

  function tuningPage() {
    return heading('DualShock 4 tuning', 'Safe controller diagnostics and local profile settings.') +
      notice('Nexus can inspect a DualShock 4 through the Windows gamepad interface. These tools do not install drivers, change firmware, or overclock the controller hardware. The observed rate is application sampling, not a USB polling measurement.') +
      `<section class="split"><article class="card"><div class="row space-between"><h2>DualShock 4 status</h2><span class="badge neutral" id="ds4-status">Looking for controller</span></div><p id="ds4-device" class="small-copy" style="margin:14px 0 18px">Connect your DualShock 4 by USB or Bluetooth, then keep this page open.</p><div class="metrics"><div class="metric"><small>Observed samples/s</small><b id="ds4-rate">—</b></div><div class="metric"><small>Samples recorded</small><b id="ds4-samples">0</b></div><div class="metric"><small>Left stick drift</small><b id="ds4-left-drift">—</b></div><div class="metric"><small>Right stick drift</small><b id="ds4-right-drift">—</b></div></div><button class="button secondary" id="reset-ds4-test" style="margin-top:20px">Reset live check</button></article><article class="card"><h2>Safe local profile</h2><label class="form-label" for="ds4-deadzone">Stick dead zone</label><div class="range-row"><input type="range" id="ds4-deadzone" min="0" max="30" value="${state.deadzone}"><output id="ds4-deadzone-value">${state.deadzone}%</output></div><p class="small-copy">This only changes how Nexus displays stick input and remembers your preference. It does not change the DualShock 4 or your games.</p><div class="notice" style="margin-top:20px;margin-bottom:0"><span class="nav-icon">${icon('shield')}</span><p>Real polling-rate changes require device-specific driver support. Nexus will not apply an unsafe universal overclock.</p></div></article></section>`;
  }
  function gamesPage() {
    const content = gameScanBusy ? '<div class="device-empty">Looking through installed game libraries…</div>' : gameScanMessage && !games.length ? `<div class="device-empty"><strong>No installed games found</strong><p>${escape(gameScanMessage)}</p></div>` : games.length ? games.map(game => `<article class="card game-card"><div class="game-leading">${icon('profiles')}</div><div class="game-details"><div class="row space-between"><h3>${escape(game.name)}</h3><span class="badge ${game.supported ? 'green' : 'neutral'}">${game.supported ? 'Profile available' : 'Detection only'}</span></div><p>${escape(game.launcher)} · ${escape(game.installPath)}</p><small>${escape(game.profileReason)}</small></div><div class="game-actions"><button class="button ${game.supported ? '' : 'secondary'}" data-optimize-game="${escape(game.id)}" ${!game.supported || gameActionBusy ? 'disabled' : ''}>${gameActionBusy === game.id ? 'Optimizing…' : 'Optimize'}</button><button class="button secondary" data-restore-game="${escape(game.id)}" ${gameActionBusy ? 'disabled' : ''}>Restore</button></div></article>`).join('') : '<div class="device-empty"><strong>No scan performed yet</strong><p>Click Scan games to find installed games without listing normal Windows programs.</p></div>';
    return heading('Game Library', 'Find installed games and get them ready to launch from one place.', `<button class="button" id="scan-games" ${gameScanBusy ? 'disabled' : ''}>${gameScanBusy ? 'Scanning…' : 'Scan games'} <span class="nav-icon">${icon('arrow')}</span></button>`) + notice('Nexus reads launcher manifests and Windows game entries. It lists games only, never every executable. Game actions remain safe and reversible, with a backup created before any supported change.') + `<section class="game-list">${content}</section>`;
  }
  function historyPage() {
    const action = state.history.length ? `<div class="row"><button class="button secondary" id="export-history"><span class="nav-icon">${icon('download')}</span>Export JSON</button><button class="button secondary" id="clear-history">Clear history</button></div>` : '';
    return heading('Test history', 'Review your real pointer-event tests. Saved only on this computer.', action) +
      (state.history.length ? `<article class="card table-wrap"><table><thead><tr><th>Date</th><th>Test</th><th>Event rate</th><th>Average interval</th><th>Samples</th></tr></thead><tbody>${state.history.map(entry => `<tr><td>${escape(new Date(entry.date).toLocaleString())}</td><td>Mouse · ${entry.duration}s</td><td>${entry.rate.toFixed(1)} events/s</td><td>${entry.mean.toFixed(2)} ms</td><td>${entry.samples}</td></tr>`).join('')}</tbody></table></article>${notice('Event rate is an estimate of what this application received, not your USB polling setting. Results from different test methods are not directly comparable.')}` : `<article class="card">${empty('history', 'No tests saved yet', 'Run a mouse test and move inside the test area. A completed test with enough samples saves automatically.')}<div style="text-align:center;padding-bottom:15px"><button class="button" data-page="mouse">Run a mouse test</button></div></article>`);
  }

  function profilesPage() {
    return heading('Profiles', 'Save your favorite app preferences and switch between them.') +
      notice('Profiles store sound, theme, animation, test duration, and the visualizer dead zone. They do not change device polling rates or game settings.') +
      `<article class="card"><h2>Save current preferences</h2><p class="small-copy">Give this setup a name, like Quiet mode or Evening gaming.</p><form class="profile-form" id="profile-form"><input type="text" id="profile-name" maxlength="40" required placeholder="Profile name" aria-label="Profile name"><button class="button" type="submit"><span class="nav-icon">${icon('plus')}</span>Save profile</button></form></article>
      <section class="profile-list">${state.profiles.length ? state.profiles.map(profile => `<article class="card profile-card"><span class="tool-icon" style="margin:0;width:38px;height:38px">${icon('profiles')}</span><div><h3>${escape(profile.name)}</h3><p>${profile.settings.dark ? 'Dark' : 'Light'} theme · Sounds ${profile.settings.sound ? 'on' : 'off'} · ${profile.duration}s mouse test</p></div><button class="button secondary" data-apply-profile="${escape(profile.id)}">Apply</button><button class="icon-button" aria-label="Delete ${escape(profile.name)} profile" data-delete-profile="${escape(profile.id)}"><span class="nav-icon">${icon('trash')}</span></button></article>`).join('') : `<article class="card">${empty('profiles', 'Your profiles will appear here', 'Change a few settings, then save them with a name.')}</article>`}</section>`;
  }

  function settingsPage() {
    const s = state.settings;
    return heading('Settings', 'Simple controls. Changes are saved automatically.') +
      `<div class="settings-width"><section class="card settings-card"><h2>Appearance</h2>${toggle('dark', 'Dark theme', 'Switch between a light and dark interface.', s.dark)}${toggle('animations', 'Subtle animations', 'Gentle page transitions and hover effects. Off makes changes instant.', s.animations)}</section>
      <section class="card settings-card"><h2>Sound feedback</h2>${toggle('sound', 'Enable sounds', 'The master switch for all interface sounds.', s.sound)}${toggle('hoverSound', 'Hover sounds', 'A soft tone when you move over a button.', s.hoverSound)}${toggle('clickSound', 'Click sounds', 'A small sound when you click a button.', s.clickSound)}<label class="form-label" for="volume">Volume</label><div class="range-row"><input id="volume" type="range" min="0" max="100" value="${s.volume}"><output id="volume-value">${s.volume}%</output><button class="button secondary" id="test-sound" ${s.sound ? '' : 'disabled'}>Test sound</button></div><p class="field-hint">Hover audio begins after your first click. Individual preferences are remembered even when all sounds are off.</p></section>
      <section class="card settings-card"><h2>About Nexus</h2><p class="small-copy">Version ${appVersion} · Local peripheral tools for Windows 10/11.<br>Real pointer events, keyboard feedback, and gamepad visualization. No device scanning, hardware overclocking, firmware updates, or background services.</p><div class="row" style="margin-top:20px"><button class="button secondary" id="reset-settings">Restore default settings</button></div></section></div>`;
  }

  function render() {
    const pages = { home: homePage, clean: cleanPage, games: gamesPage, mouse: mousePage, keyboard: keyboardPage, controller: controllerPage, devices: devicesPage, tuning: tuningPage, history: historyPage, profiles: profilesPage, settings: settingsPage };
    const page = $('#page');
    page.innerHTML = pages[state.page]();
    page.classList.remove('enter');
    void page.offsetWidth;
    page.classList.add('enter');
    if (state.page === 'settings') syncSoundControls();
    if (state.page === 'mouse' && mouseResult) updateMouseMetrics(mouseResult);
    if (state.page === 'controller') {
      controllerId = '';
      if (controllerEnabled) controllerLoop();
      else {
        $('#controller-badge').textContent = 'Monitoring paused';
        $('#controller-connection').innerHTML = empty('controller', 'Monitoring is off', 'Turn on Live monitoring to read your controller input.');
      }
    }
    if (state.page === 'devices' && !deviceScanBusy && !hasScannedDevices) scanDevices();
    if (state.page === 'tuning') { resetDs4Tune(); ds4TuneLoop(); } else cancelAnimationFrame(ds4TuneFrame);
    if (state.page === 'clean' && !cleanState.scan && !cleanState.scanning && !cleanState.message) scanClean();
    if (state.page === 'games' && !gameScanBusy && !games.length && !gameScanMessage) scanGames();
    fillIcons();
  }

  async function scanDevices() {
    if (deviceScanBusy || !window.aurora?.scanDevices) return;
    deviceScanBusy = true;
    hasScannedDevices = true;
    deviceScanMessage = '';
    render();
    try {
      const result = await window.aurora.scanDevices();
      scannedDevices = Array.isArray(result?.devices) ? result.devices : [];
      deviceScanMessage = result?.message || '';
    } catch (_) {
      scannedDevices = [];
      deviceScanMessage = 'The device scan could not be completed.';
    } finally {
      deviceScanBusy = false;
      if (state.page === 'devices') render();
    }
  }

  async function scanGames() {
    if (gameScanBusy || !window.aurora?.discoverGames) return;
    gameScanBusy = true; gameScanMessage = ''; render();
    try { games = await window.aurora.discoverGames(); gameScanMessage = games.length ? '' : 'No installed game manifests were found.'; }
    catch (_) { games = []; gameScanMessage = 'The game scan could not be completed.'; }
    finally { gameScanBusy = false; if (state.page === 'games') render(); }
  }

  function syncSoundControls() {
    for (const key of ['hoverSound', 'clickSound', 'volume']) {
      if ($(`#${key}`)) $(`#${key}`).disabled = !state.settings.sound;
    }
    if ($('#test-sound')) $('#test-sound').disabled = !state.settings.sound || Number(state.settings.volume) === 0;
  }

  function analyzeMouse() {
    if (!mouseIntervals.length) return null;
    const mean = mouseIntervals.reduce((sum, value) => sum + value, 0) / mouseIntervals.length;
    const variance = mouseIntervals.reduce((sum, value) => sum + (value - mean) ** 2, 0) / mouseIntervals.length;
    return { mean, variation: Math.sqrt(variance), rate: 1000 / mean, samples: mouseIntervals.length };
  }

  function updateMouseMetrics(result) {
    if (!$('#event-rate') || !result) return;
    $('#event-rate').innerHTML = `${result.rate.toFixed(1)} <em>events/s</em>`;
    $('#event-interval').innerHTML = `${result.mean.toFixed(2)} <em>ms</em>`;
    $('#event-variation').innerHTML = `${result.variation.toFixed(2)} <em>ms</em>`;
    $('#event-samples').textContent = result.samples;
    $('#mouse-result-label').textContent = mouseRunning ? 'Recording' : 'Measured events';
  }

  function startMouse() {
    if (mouseRunning) return;
    mouseRunning = true;
    mouseIntervals = [];
    mouseLast = null;
    mouseResult = null;
    mouseStart = performance.now();
    $('#start-mouse').disabled = true;
    $('#stop-mouse').disabled = false;
    $('#test-duration').disabled = true;
    $('#mouse-area').classList.add('running');
    $('#mouse-instruction').textContent = 'Keep moving your mouse here';
    $('#mouse-status').textContent = 'Move continuously in circles until the timer finishes.';
    $('#event-rate').textContent = '—';
    $('#event-interval').textContent = '—';
    $('#event-variation').textContent = '—';
    $('#event-samples').textContent = '0';
    $('#mouse-result-label').textContent = 'Recording';
    mouseTimer = setInterval(() => {
      const elapsed = (performance.now() - mouseStart) / 1000;
      const remaining = Math.max(0, state.duration - elapsed);
      $('#mouse-progress').style.width = `${Math.min(100, elapsed / state.duration * 100)}%`;
      $('#mouse-time').textContent = `${remaining.toFixed(1)} seconds remaining`;
      updateMouseMetrics(analyzeMouse());
      if (elapsed >= state.duration) stopMouse(true);
    }, 100);
  }

  function stopMouse(complete) {
    clearInterval(mouseTimer);
    mouseRunning = false;
    mouseLast = null;
    mouseResult = analyzeMouse();
    if ($('#start-mouse')) {
      $('#start-mouse').disabled = false;
      $('#stop-mouse').disabled = true;
      $('#test-duration').disabled = false;
      $('#mouse-area').classList.remove('running');
      $('#mouse-instruction').textContent = complete ? 'Test finished' : 'Test stopped';
      $('#mouse-status').textContent = complete ? 'Start another test to compare your results.' : 'This stopped test was not saved.';
      $('#mouse-time').textContent = complete ? 'Complete' : 'Stopped';
      updateMouseMetrics(mouseResult);
    }
    if (complete && mouseResult && mouseResult.samples >= 20) {
      state.history.unshift({ ...mouseResult, duration: state.duration, date: new Date().toISOString() });
      state.history = state.history.slice(0, 100);
      if (save()) toast('Mouse test saved to your history.');
    } else if (complete) {
      if ($('#mouse-result-label')) $('#mouse-result-label').textContent = 'Not enough movement';
      toast('Not enough movement to save a result. Try moving for the whole test.');
    }
  }

  document.addEventListener('pointermove', event => {
    if (!mouseRunning) return;
    const area = $('#mouse-area');
    if (!area || !area.contains(event.target)) { mouseLast = null; return; }
    const timestamp = performance.now();
    if (mouseLast !== null && timestamp > mouseLast && mouseIntervals.length < 100000) mouseIntervals.push(timestamp - mouseLast);
    mouseLast = timestamp;
  }, { passive: true });
  document.addEventListener('pointerout', event => {
    const area = $('#mouse-area');
    if (mouseRunning && area && area.contains(event.target) && !area.contains(event.relatedTarget)) mouseLast = null;
  }, { passive: true });

  document.addEventListener('keydown', event => {
    if (state.page !== 'keyboard' || !keyboardEnabled || event.target.closest('input, select, textarea')) return;
    if (event.code === 'Tab') return;
    const key = $(`[data-code="${event.code}"]`);
    if (key) key.classList.add('pressed');
    pressedKeys.add(event.code);
    if (!event.repeat) {
      keyCount += 1;
      keyLog.unshift({ name: event.code === 'Space' ? 'Space' : event.key, time: new Date().toLocaleTimeString() });
      keyLog = keyLog.slice(0, 8);
      $('#key-count').textContent = keyCount;
      $('#key-events').innerHTML = keyRows();
    }
    if (!event.target.closest('button') && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  document.addEventListener('keyup', event => {
    pressedKeys.delete(event.code);
    $$('[data-code]').find(node => node.dataset.code === event.code)?.classList.remove('pressed');
  });
  window.addEventListener('blur', () => {
    pressedKeys.clear();
    $$('.key.pressed').forEach(node => node.classList.remove('pressed'));
    if (mouseRunning) { stopMouse(false); toast('Mouse test stopped because the window lost focus.'); }
  });

  function gamepads() {
    try { return [...navigator.getGamepads()].filter(Boolean); } catch (_) { return []; }
  }

  function controllerLoop() {
    cancelAnimationFrame(controllerFrame);
    if (state.page !== 'controller' || !controllerEnabled) return;
    const pads = gamepads();
    const selector = $('#controller-select');
    if (!pads.length) {
      $('#controller-badge').textContent = 'Not detected yet';
      $('#controller-connection').hidden = false;
      $('#controller-input').hidden = true;
      controllerId = '';
    } else {
      $('#controller-badge').textContent = 'Connected';
      $('#controller-connection').hidden = true;
      $('#controller-input').hidden = false;
      const listId = pads.map(pad => `${pad.index}:${pad.id}`).join('|');
      if (selector.dataset.list !== listId) {
        selector.innerHTML = pads.map(pad => `<option value="${pad.index}">${escape(pad.id)}</option>`).join('');
        selector.dataset.list = listId;
        if (pads.some(pad => pad.index === selectedController)) selector.value = String(selectedController);
      }
      const pad = pads.find(item => item.index === Number(selector.value)) || pads[0];
      if (controllerId !== `${pad.index}:${pad.id}`) {
        controllerId = `${pad.index}:${pad.id}`;
        $('#controller-name').textContent = `${pad.mapping === 'standard' ? 'Standard layout' : 'Generic layout'} · ${pad.buttons.length} buttons · ${pad.axes.length} axes`;
        $('#controller-buttons').innerHTML = pad.buttons.map((_, i) => `<span data-button="${i}">B${i + 1}</span>`).join('');
      }
      for (const [name, offset] of [['left', 0], ['right', 2]]) {
        const x = pad.axes[offset] || 0;
        const y = pad.axes[offset + 1] || 0;
        const magnitude = Math.hypot(x, y);
        const px = magnitude < state.deadzone / 100 ? 0 : x;
        const py = magnitude < state.deadzone / 100 ? 0 : y;
        $(`#${name}-stick`).style.left = `${50 + px * 44}%`;
        $(`#${name}-stick`).style.top = `${50 + py * 44}%`;
        $(`#${name}-coordinates`).textContent = `X ${x.toFixed(2)} · Y ${y.toFixed(2)}`;
      }
      pad.buttons.forEach((button, i) => {
        $(`[data-button="${i}"]`)?.classList.toggle('pressed', button.pressed);
      });
      for (const [name, index] of [['left', 6], ['right', 7]]) {
        const value = Math.round((pad.buttons[index]?.value || 0) * 100);
        $(`#${name}-trigger`).style.width = `${value}%`;
        $(`#${name}-trigger-value`).textContent = `${value}%`;
      }
    }
    controllerFrame = requestAnimationFrame(controllerLoop);
  }

  function isDualShock4Pad(pad) {
    const id = String(pad?.id || '').toLowerCase();
    return /dualshock|wireless controller|sony.*controller|054c[- ]?(05c4|09cc)/.test(id);
  }
  function resetDs4Tune() {
    ds4TuneStarted = performance.now();
    ds4TuneSamples = 0;
    ds4LeftDrift = [];
    ds4RightDrift = [];
  }
  function ds4TuneLoop() {
    cancelAnimationFrame(ds4TuneFrame);
    if (state.page !== 'tuning') return;
    const pads = gamepads().filter(isDualShock4Pad);
    const status = $('#ds4-status');
    if (!status) return;
    if (!pads.length) {
      status.textContent = 'Not detected';
      status.className = 'badge neutral';
      $('#ds4-device').textContent = 'Connect your DualShock 4 by USB or Bluetooth, then keep this page open.';
      $('#ds4-rate').textContent = '—';
      $('#ds4-samples').textContent = '0';
      $('#ds4-left-drift').textContent = '—';
      $('#ds4-right-drift').textContent = '—';
      ds4TuneFrame = requestAnimationFrame(ds4TuneLoop);
      return;
    }
    const pad = pads[0];
    if (!ds4TuneStarted) resetDs4Tune();
    ds4TuneSamples += 1;
    const left = Math.hypot(pad.axes?.[0] || 0, pad.axes?.[1] || 0);
    const right = Math.hypot(pad.axes?.[2] || 0, pad.axes?.[3] || 0);
    ds4LeftDrift.push(left); ds4RightDrift.push(right);
    if (ds4LeftDrift.length > 360) ds4LeftDrift.shift();
    if (ds4RightDrift.length > 360) ds4RightDrift.shift();
    const elapsed = Math.max(.001, (performance.now() - ds4TuneStarted) / 1000);
    status.textContent = 'Connected';
    status.className = 'badge green';
    $('#ds4-device').textContent = `${pad.id || 'DualShock 4'} · Windows gamepad interface`;
    $('#ds4-rate').textContent = (ds4TuneSamples / elapsed).toFixed(1);
    $('#ds4-samples').textContent = String(ds4TuneSamples);
    $('#ds4-left-drift').textContent = `${(ds4LeftDrift.reduce((a,b)=>a+b,0)/ds4LeftDrift.length*100).toFixed(1)}%`;
    $('#ds4-right-drift').textContent = `${(ds4RightDrift.reduce((a,b)=>a+b,0)/ds4RightDrift.length*100).toFixed(1)}%`;
    ds4TuneFrame = requestAnimationFrame(ds4TuneLoop);
  }

  async function confirmClear(title, description, confirmLabel = 'Clear') {
    const dialog = $('#confirmation');
    $('#confirmation button[value="confirm"]').textContent = confirmLabel;
    $('#confirm-title').textContent = title;
    $('#confirm-description').textContent = description;
    dialog.returnValue = 'cancel';
    dialog.showModal();
    return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true }));
  }

  document.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.id !== 'test-sound') sound('click');
    if (button.id === 'window-minimize') { window.aurora?.window?.minimize(); return; }
    if (button.id === 'window-maximize') {
      const maximized = await window.aurora?.window?.toggleMaximize();
      button.setAttribute('aria-label', maximized ? 'Restore' : 'Maximize');
      button.classList.toggle('is-maximized', Boolean(maximized));
      return;
    }
    if (button.id === 'window-close') { window.aurora?.window?.close(); return; }
    if (button.id === 'update-button') {
      if (updateState.status === 'ready') {
        renderUpdateDialog();
        $('#update-dialog')?.showModal();
      } else if (updateState.status !== 'downloading') {
        const refreshIcon = button.querySelector('.update-refresh-icon');
        if (refreshIcon) {
          refreshIcon.classList.remove('is-refreshing');
          void refreshIcon.offsetWidth;
          refreshIcon.classList.add('is-refreshing');
          window.setTimeout(() => refreshIcon.classList.remove('is-refreshing'), 700);
        }
        updateState = { status: 'checking' };
        renderUpdateDialog();
        $('#update-dialog')?.showModal();
        const result = await window.aurora?.checkForUpdate?.();
        if (result) { updateState = result; renderUpdateDialog(); }
      }
      return;
    }
    if (button.id === 'reset-ds4-test') { resetDs4Tune(); toast('DualShock 4 live check reset.'); return; }
    if (button.id === 'changelog-button' || button.id === 'home-changelog') {
      showChangelog();
      return;
    }
    if (button.id === 'changelog-close') {
      $('#changelog-dialog')?.close();
      return;
    }
    if (button.id === 'restart-app') {
      if (updateState.status !== 'ready') return;
      button.disabled = true;
      updateState = { ...updateState, status: 'installing' };
      renderUpdateDialog();
      let started = false;
      try { started = await window.aurora?.installUpdate?.(); } catch (_) {}
      if (!started) { updateState = { ...updateState, status: 'error' }; renderUpdateDialog(); toast('The update could not be installed. Try again.'); }
      return;
    }
    if (button.id === 'retry-update') {
      updateState = { status: 'checking' }; renderUpdateDialog();
      const result = await window.aurora?.checkForUpdate?.();
      if (result) { updateState = result; renderUpdateDialog(); }
      return;
    }
    if (button.id === 'update-later') { $('#update-dialog').close(); return; }
    if (button.dataset.page) { navigate(button.dataset.page); return; }
    if (button.id === 'quick-settings') navigate('settings');
    if (button.id === 'start-mouse') startMouse();
    if (button.id === 'stop-mouse') stopMouse(false);
    if (button.id === 'scan-devices') { hasScannedDevices = false; scanDevices(); }
    if (button.id === 'scan-clean') { scanClean(); return; }
    if (button.id === 'run-clean') { runClean(); return; }
    if (button.id === 'clean-all' && cleanState.scan) {
      cleanState.selected = new Set(cleanState.scan.categories.filter(item => !(item.adminOnly && !cleanState.scan.isAdmin)).map(item => item.id));
      render(); return;
    }
    if (button.id === 'scan-games') { games = []; gameScanMessage = ''; scanGames(); }
    if (button.dataset.optimizeGame) {
      const game = games.find(item => item.id === button.dataset.optimizeGame); if (!game) return;
      gameActionBusy = game.id; render();
      try { const result = await window.aurora.optimizeGame(game); toast(result?.message || 'Optimization finished.'); if (result?.ok) game.backup = result.backup || true; }
      catch (_) { toast('Optimization could not be completed.'); }
      finally { gameActionBusy = ''; render(); }
    }
    if (button.dataset.restoreGame) {
      const game = games.find(item => item.id === button.dataset.restoreGame); if (!game) return;
      gameActionBusy = game.id; render();
      try { const result = await window.aurora.restoreGame(game); toast(result?.message || 'Restore finished.'); }
      catch (_) { toast('Restore could not be completed.'); }
      finally { gameActionBusy = ''; render(); }
    }
    if (button.id === 'clear-keys') {
      keyCount = 0; keyLog = []; pressedKeys.clear(); render(); toast('Keyboard test cleared.');
    }
    if (button.id === 'test-sound') sound('test');
    if (button.id === 'reset-settings') {
      state.settings = { ...defaults }; applyAppearance();
      const persisted = save(); render();
      if (persisted) toast('Default settings restored.');
    }
    if (button.id === 'clear-history' && await confirmClear('Clear test history?', 'This removes your saved mouse tests from this computer. Profiles and settings are kept.')) {
      state.history = [];
      const persisted = save(); render();
      if (persisted) toast('Test history cleared.');
    }
    if (button.id === 'export-history') {
      const data = { app: 'Nexus 1.1', method: 'Application pointer-event timing; not raw USB polling or latency', tests: state.history };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a'); link.href = url; link.download = 'nexus-test-history.json'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast('History export requested.');
    }
    if (button.dataset.applyProfile) {
      const profile = state.profiles.find(item => item.id === button.dataset.applyProfile);
      if (!profile) return;
      state.settings = { ...defaults, ...profile.settings }; state.duration = profile.duration; state.deadzone = profile.deadzone;
      applyAppearance();
      const persisted = save(); render();
      if (persisted) toast(`“${profile.name}” applied to app preferences.`);
    }
    if (button.dataset.deleteProfile) {
      state.profiles = state.profiles.filter(item => item.id !== button.dataset.deleteProfile);
      const persisted = save(); render();
      if (persisted) toast('Profile deleted.');
    }
  });

  document.addEventListener('pointerover', event => {
    const button = event.target.closest('button');
    if (button && !button.disabled && !button.contains(event.relatedTarget)) sound('hover');
  }, { passive: true });
  document.addEventListener('pointerdown', ripple, { passive: true });

  $('#window-drag-area')?.addEventListener('dblclick', () => $('#window-maximize')?.click());

  document.addEventListener('change', event => {
    const element = event.target;
    const id = element.id;
    if (id in defaults && element.type === 'checkbox') {
      state.settings[id] = element.checked;
      $(`#${id}-state`).textContent = element.checked ? 'On' : 'Off';
      applyAppearance(); save(); syncSoundControls();
    }
    if (element.dataset && element.dataset.clean) {
      if (element.checked) cleanState.selected.add(element.dataset.clean); else cleanState.selected.delete(element.dataset.clean);
      render(); return;
    }
    if (id === 'test-duration') { state.duration = Number(element.value); save(); }
    if (id === 'keyboard-enabled') {
      keyboardEnabled = element.checked;
      $('#keyboard-enabled-state').textContent = keyboardEnabled ? 'On' : 'Off';
      if (!keyboardEnabled) { pressedKeys.clear(); $$('.key.pressed').forEach(node => node.classList.remove('pressed')); }
    }
    if (id === 'controller-enabled') {
      controllerEnabled = element.checked;
      $('#controller-enabled-state').textContent = controllerEnabled ? 'On' : 'Off';
      if (controllerEnabled) {
        $('#controller-connection').innerHTML = empty('controller', 'Waiting for your controller', 'Connect via USB or Bluetooth and press a button to make it visible.');
        controllerLoop();
      }
      else { cancelAnimationFrame(controllerFrame); $('#controller-badge').textContent = 'Monitoring paused'; }
    }
    if (id === 'controller-select') { selectedController = Number(element.value); controllerId = ''; }
    if (id === 'tuning-device') { state.tuningDevice = element.value; save(); }
    if (id === 'tuning-rate') { state.tuningRate = Number(element.value); save(); }
    if (id === 'ds4-deadzone') { state.deadzone = Number(element.value); $('#ds4-deadzone-value').textContent = `${state.deadzone}%`; save(); }
  });

  document.addEventListener('input', event => {
    if (event.target.id === 'volume') {
      state.settings.volume = Number(event.target.value); $('#volume-value').textContent = `${state.settings.volume}%`; save(); syncSoundControls();
    }
    if (event.target.id === 'deadzone') {
      state.deadzone = Number(event.target.value); $('#deadzone-value').textContent = `${state.deadzone}%`; save();
    }
  });

  document.addEventListener('submit', event => {
    if (event.target.id !== 'profile-form') return;
    event.preventDefault();
    const name = $('#profile-name').value.trim();
    if (!name) { $('#profile-name').focus(); return; }
    if (state.profiles.length >= 30) { toast('You can save up to 30 profiles. Delete one to add another.'); return; }
    state.profiles.push({ id: crypto.randomUUID(), name, settings: { ...state.settings }, duration: state.duration, deadzone: state.deadzone });
    const persisted = save(); render();
    if (persisted) toast(`“${name}” saved.`);
  });

  for (const eventName of ['copy', 'cut', 'selectstart', 'contextmenu']) {
    document.addEventListener(eventName, event => event.preventDefault());
  }
  applyAppearance();
  fillIcons();
  render();
})();
