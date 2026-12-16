(() => {
  try {
    'use strict';
  const ui = window.UI || {};
  const icon = ui.icon || (() => '<span></span>');
  const escape = ui.escape || (value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])));
  const heading = ui.heading || ((title, description, action = '') => `<header class="page-heading"><div><h1>${escape(title)}</h1><p>${escape(description)}</p></div>${action}</header>`);
  const toggle = ui.toggle || ((key, title, description, checked) => `<label class="setting-row" for="${key}"><span><strong>${escape(title)}</strong><small>${escape(description)}</small></span><input id="${key}" type="checkbox" ${checked ? 'checked' : ''}></label>`);
  const notice = ui.notice || (text => `<div class="notice"><p>${escape(text)}</p></div>`);
  const empty = ui.empty || ((symbol, title, description) => `<div class="empty-state"><h3>${escape(title)}</h3><p>${escape(description)}</p></div>`);
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const defaults = { animations: true, dark: true, accent: 'monochrome' };
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ settings: state.settings, history: state.history, profiles: state.profiles, duration: state.duration, deadzone: state.deadzone, tuningRate: state.tuningRate, tuningDevice: state.tuningDevice, lastPage: state.page }));
      localStorage.setItem(lastPageKey, state.page);
      return true;
    } catch (_) { return false; }
  }
  function applyAppearance() {
    document.documentElement.dataset.accent = 'monochrome';
    document.body.classList.toggle('no-motion', state.settings.animations === false);
    document.body.classList.add('dark');
  }
  function fillIcons() {
    document.querySelectorAll('[data-icon]').forEach(node => {
      node.innerHTML = icon(node.dataset.icon);
    });
  }
  let generalPreferences = { rememberWindowBounds: false, showNotifications: true, openLastPage: false, pauseBackgroundWhileGaming: true };
  function toast(message) {
    if (generalPreferences && generalPreferences.showNotifications === false) return;
    const node = $('#toast');
    if (!node) return;
    const text = $('#toast-message');
    if (text) text.textContent = String(message || '');
    node.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => node.classList.remove('show'), 3300);
  }

  const storageKey = 'nexus-tools-v11';
  const lastPageKey = 'nexus-last-page-v1';
  const lastSeenVersionKey = 'nexus-last-seen-version';
  const builtInChangelog = {
    '2.5.6': ['Added a Report a bug button in Settings > About Nexus for beta users.', 'The button opens a prefilled GitHub Issue form with the Nexus version and structured fields for steps, expected behavior, actual behavior, and environment details.', 'Bug reports do not silently upload files, private data, logs, passwords, or tokens. Users choose what they submit in their browser.', 'Added a consistent Nexus Beta bug-report template so reports can be reviewed and grouped later.', 'The updater, beta channel, performance changes, Health, Cleaner, Startup, GameGuard, monochrome design, and sound-free behavior remain preserved.'],
    '2.5.5': ['Reduced idle background work so Nexus uses fewer resources when it is open but not actively being used.', 'PC Overview live readings now pause while Nexus is hidden or unfocused and resume automatically when the window becomes active.', 'Overview updates use adaptive scheduling instead of a permanent one-second timer, reducing repeated IPC calls and temporary objects during idle use.', 'Game awareness and the existing smoothness improvements remain active with adaptive polling and no unnecessary hidden-window redraws.', 'The updater, beta channel, installer, changelog popup, Health, Cleaner, Startup, GameGuard, monochrome design, and sound-free behavior remain preserved.', 'Nexus still does not inject into games, read game memory, install drivers, or change game files. Electron and Chromium still use a normal baseline amount of memory for a desktop application.'],
    '2.5.4': ['Improved overall smoothness by updating live PC metrics in place instead of rebuilding the entire Overview page every second.', 'Reduced background work: game awareness now adapts its check rate when Nexus is hidden or not focused, while keeping the fast response when Nexus is active.', 'Pointer hover and Home-core effects are now coalesced to animation frames, reducing layout reads and unnecessary visual work during fast mouse movement.', 'Reduced unnecessary redraws without changing the Nexus design, updater, beta channel behavior, or live monitoring values.', 'Startup and active pages remain responsive while Health, Cleaner, Startup, GameGuard, monochrome styling, and sound-free behavior are preserved.', 'Nexus still does not inject into games, read game memory, install drivers, or change game files.'],
    '2.5.3': ['Fixed the startup What’s new popup for beta versions: Nexus now matches 2.5.3-beta.1 to the 2.5.3 changelog instead of showing only a generic message.', 'The changelog lookup now understands prerelease suffixes such as beta.1, beta.2, and test builds while keeping the full normal-version notes.', 'The popup continues to appear when the installed version changes and the full release notes remain available from the Home page.', 'Beta users continue on the beta update path and can receive this update after 2.5.2-beta.1.', 'The Overlay tab remains available as a Coming soon page while the feature is redesigned for a future version.', 'The removed FPS counter is not restored with an unreliable value. Nexus continues to avoid game injection, anti-cheat hooks, and game-memory reading.', 'The beta installer, blockmap, latest.yml manifest, release title, and changelog now use consistent Nexus Beta naming.', 'Existing updater download, progress, install, restart, stable-channel separation, Health, Cleaner, Startup, GameGuard, monochrome design, and sound-free behavior remain preserved.'],
    '2.5.2': ['Beta channel update: users who enable Beta updates can move from the stable 2.5.0 line into the beta update path and continue receiving later beta builds.', 'The Overlay tab now clearly says Coming soon while the feature is redesigned for a future version. Broken FPS output and controls were removed instead of showing an unreliable number.', 'The overlay work keeps the safety boundary intact: no game injection, anti-cheat hooks, game-memory reading, driver installation, or game-file changes.', 'Beta packaging now includes a Windows installer, blockmap, and latest.yml updater manifest so beta clients can receive the next prerelease through the in-app updater.', 'Improved release notes and beta labeling make it clearer which changes are for beta testers and which releases are stable.', 'Preserved the existing monochrome interface, sound-free behavior, updater flow, Health checks, Cleaner, Startup manager, GameGuard protection, and user-controlled preferences.', 'Preserved safe telemetry behavior: CPU, memory, and Windows GPU readings are used only when available, and unsupported values are not invented.', 'This beta remains separate from the stable channel. Users who keep Beta updates disabled continue using stable releases only.'],
    '2.6.0': ['Game awareness: when a game seems to be running, Nexus asks before scans, cleaning and app updates, skips background update checks, and shows a Game running badge. It never touches the game.', 'Safer launching: PowerShell is now started by its full Windows path without the Bypass or EncodedCommand flags that security tools distrust.', 'Smoother, livelier hover effects on tabs, cards and rows, with a glow that follows your pointer. Decorative animation rests when Nexus is in the background, and the heavy blur effects are gone.', 'The update list no longer redraws while an app is updating, so clicks are never missed.'],
    '2.5.0': ['New Apps page. It finds apps that have a newer version using Windows Package Manager (winget), which is built into Windows, and updates them one at a time or all together.', 'Nexus never downloads or runs installers itself, and nothing is accepted until you click the button that says so.', 'The Health page has a new App updates check.'],
    '2.4.0': ['New Startup page. See every app that starts with Windows and turn the ones you do not need on or off, the same way Task Manager does. Nothing is deleted and you can turn any app back on.', 'The Health page now links straight to it when many apps start with Windows.'],
    '2.3.0': ['New Health page. It runs 12 read-only checks on drives, Windows Update, antivirus, firewall, system files, drivers, crashes and startup, and shows what needs attention. Nothing on your PC is changed.', 'Beta updates: turn them on in Settings to get new versions first, while they are still being tested.', 'Home now leads with the health check, and shows the result of your last check.'],
    '2.2.0': ['New step-by-step installer with a branded welcome screen, install location choice, progress page and a Run Nexus option when it finishes.', 'The right-side scrollbar is replaced by a slim accent-colored one that only appears while you scroll or point at the edge. Pages now use the full width.', 'Updating from an older version still installs silently and keeps your existing install folder.'],
    '2.1.0': ['New startup screen in the Nexus design. Its loading bar follows the real startup steps instead of a timer.', 'The update refresh button now spins while Nexus checks or downloads, and turns once when you are up to date.', 'Nexus now calls itself a Windows Checker in the window title, sidebar and startup screen.'],
    '1.9.9': ['Improved startup milestone feedback and splash responsiveness.', 'Refined the loading presentation while keeping startup lightweight.', 'Startup feedback never blocks the app from opening.'],
    '2.0.2': ['Updated the external Windows app and installer icon with the new Nexus logo.', 'The in-app design and logo remain unchanged.', 'No updater, cleaner, game-detection, or safety behavior was changed.'],
    '2.0.1': ['Maintenance update for the Nexus updater test.', 'No design, cleaner, game-detection, or safety behavior was changed.', 'The Windows installer and updater metadata were refreshed for a reliable update check.'],
    '2.0.0': ['A completely new look: a midnight theme by default, bundled Chakra Petch and Manrope fonts, and a living ambient background.', 'New Home with an animated Nexus core and live status for updates, permissions and cleaning.', 'The Clean page now has a live gauge that counts up, fills while cleaning and confirms what was freed.', 'Settings gained an accent color picker, springy switches and a sliding sidebar highlight.'],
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
  let updateSpinWanted = false;
  let updateSpinTimer = 0;
  function finishUpdateSpin() {
    clearTimeout(updateSpinTimer);
    const icon = $('#update-button .update-refresh-icon'), button = $('#update-button');
    if (icon) icon.classList.remove('is-checking');
    if (button) { button.classList.remove('is-busy'); button.removeAttribute('aria-busy'); }
  }
  // Spins for as long as Nexus is checking, downloading or installing. When the work ends, the icon finishes
  // its current turn and stops, so a quick "up to date" answer still shows exactly one smooth full rotation.
  function syncUpdateSpin(status) {
    const icon = $('#update-button .update-refresh-icon'), button = $('#update-button');
    if (!icon || !button) return;
    const busy = status === 'checking' || status === 'downloading' || status === 'installing';
    updateSpinWanted = busy;
    if (busy) {
      clearTimeout(updateSpinTimer);
      icon.classList.add('is-checking');
      button.classList.add('is-busy');
      button.setAttribute('aria-busy', 'true');
    } else if (icon.classList.contains('is-checking')) {
      clearTimeout(updateSpinTimer);
      updateSpinTimer = setTimeout(finishUpdateSpin, 1800); // safety net if animation events never arrive
    }
  }
  $('#update-button .update-refresh-icon')?.addEventListener('animationiteration', () => { if (!updateSpinWanted) finishUpdateSpin(); });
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
      const ready = s.status === 'ready';
      if (refreshIcon) refreshIcon.hidden = ready;
      if (downloadImage) downloadImage.hidden = !ready;
      const busyLabel = s.status === 'checking' ? 'Checking for updates…' : s.status === 'downloading' ? `Downloading update… ${s.percent || 0}%` : s.status === 'installing' ? 'Installing update…' : '';
      const label = ready ? 'Install update' : busyLabel || 'Check for updates';
      toolbarButton.setAttribute('aria-label', label);
      toolbarButton.title = label;
      syncUpdateSpin(s.status);
    }
  }
  window.aurora?.onUpdateState?.(next => { updateState = next; renderUpdateDialog(); refreshHomeTiles(); });
  Promise.resolve(window.aurora?.getUpdateState?.()).then(next => { if (next) { updateState = next; renderUpdateDialog(); refreshHomeTiles(); } }).catch(() => {});
  Promise.resolve(window.aurora?.isAdmin?.()).then(value => { adminState = Boolean(value); refreshHomeTiles(); }).catch(() => {});
  Promise.resolve(window.aurora?.getUpdateConfig?.()).then(config => { betaUpdates = Boolean(config && config.beta); automaticUpdateChecks = Boolean(config && config.automatic); refreshHomeTiles(); if (state.page === 'settings') render(); }).catch(() => {});
  let startupPreferences = { startWithWindows: false, startMinimized: false, openAutomatically: true, closeToTray: false };
  Promise.resolve(window.aurora?.getStartupPreferences?.()).then(config => {
    if (config) startupPreferences = { startWithWindows: config.startWithWindows === true, startMinimized: config.startMinimized === true, openAutomatically: config.openAutomatically !== false, closeToTray: config.closeToTray === true };
    if (state.page === 'settings') render();
  }).catch(() => {});
  Promise.resolve(window.aurora?.getGeneralPreferences?.()).then(config => {
    if (config) generalPreferences = { rememberWindowBounds: config.rememberWindowBounds === true, showNotifications: config.showNotifications !== false, openLastPage: config.openLastPage === true, pauseBackgroundWhileGaming: config.pauseBackgroundWhileGaming !== false };
    const rememberedPage = stored.lastPage || localStorage.getItem(lastPageKey);
    const validPages = ['home', 'overview', 'overlay', 'health', 'apps', 'startup', 'clean', 'memory', 'settings'];
    if (generalPreferences.openLastPage && validPages.includes(rememberedPage) && rememberedPage !== state.page) navigate(rememberedPage);
    if (state.page === 'settings') render();
  }).catch(() => {});
  const pageTitles = { home: 'Home', overview: 'PC Overview', overlay: 'Overlay', health: 'Health', apps: 'Apps', startup: 'Startup', clean: 'Clean', memory: 'Memory', settings: 'Settings' };
  let appVersion = '2.6.0';
  let updateState = { status: 'idle' };
  function changelogEntries(version = appVersion, notes = '') {
    const external = String(notes || '').split(/\n+/).map(item => item.replace(/^[-*•]\s*/, '').trim()).filter(Boolean);
    const baseVersion = String(version).match(/^\d+\.\d+\.\d+/)?.[0] || String(version);
    return external.length ? external : (builtInChangelog[version] || builtInChangelog[baseVersion] || ['Bug fixes and small improvements for a smoother Nexus experience.']);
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
  Promise.resolve(window.aurora?.version?.()).then(v => {
    if (!v) return;
    appVersion = v;
    const previous = localStorage.getItem(lastSeenVersionKey);
    const versionLabel = $('.sidebar-version');
    if (versionLabel) versionLabel.innerHTML = `Nexus ${escape(appVersion)} <span>·</span> Windows`;
    $('#update-version').textContent = appVersion;
    if (previous && previous !== appVersion) showChangelog(appVersion);
    markVersionSeen(appVersion);
  }).catch(() => {});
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

  let adminState = null;
  let betaUpdates = false;
  let automaticUpdateChecks = false;
  let gameGuardOn = true;
  let gameInfo = { running: false, games: [], antiCheat: false, checkedAt: 0 };
  let gameCheck = null;
  let appsState = { ready: false, consent: false, checked: false, loading: false, supported: true, missing: false, error: false, message: '', entries: [], rows: {}, batch: { running: false, total: 0, done: 0, ok: 0, failed: 0, stop: false }, shownFrac: 0 };
  let startupState = { entries: [], supported: true, loading: false, loaded: false, error: false, message: '', busyId: '', shownFrac: 0 };
  let healthState = { defs: [], results: {}, started: new Set(), running: false, done: false, loading: false, attempted: false, message: '', shownFrac: 0 };
  let memoryState = { stats: null, loading: false, trimming: false, message: '' };
  let overviewState = { info: null, loading: false, message: '' };
  let overviewLiveTimer = 0;
  let overlayState = { visible: false, moving: false, loading: false, loaded: false, opacity: 0.92, settings: { cpu: true, memory: true, gpu: true, fps: false, temperature: false } };
  let cleanState = { scan: null, scanning: false, busy: false, current: '', selected: new Set(), results: {}, message: '', done: false, freed: 0, skipped: 0, sessionFreed: 0, progress: 0, shownBytes: 0, shownFrac: 0, barsShown: false };
  let cleanCountFrame = 0;
  let renderedPage = '';
  let mouseRunning = false;
  let mouseIntervals = [];
  let mouseLast = null;
  let mouseResult = null;
  let mouseStart = 0;
  let mouseTimer = 0;
  let keyboardEnabled = true;
  let keyCount = 0;
  let keyLog = [];
  let pressedKeys = new Set();
  let controllerEnabled = true;
  let selectedController = 0;
  let controllerId = '';
  let controllerFrame = 0;
  let ds4TuneFrame = 0;
  let ds4TuneStarted = 0;
  let ds4TuneSamples = 0;
  let ds4LeftDrift = [];
  let ds4RightDrift = [];
  let deviceScanBusy = false;
  let hasScannedDevices = false;
  let scannedDevices = [];
  let deviceScanMessage = '';
  let gameScanBusy = false;
  let gameScanMessage = '';
  let games = [];
  let gameActionBusy = '';
  let enterTimer = 0;
  const navOrder = ['home', 'overview', 'overlay', 'health', 'apps', 'startup', 'clean', 'memory', 'settings'];
  const formatSize = value => {
    const n = Number(value) || 0;
    if (n < 1024) return `${Math.round(n)} B`;
    const units = ['KB', 'MB', 'GB', 'TB'];
    let size = n, unit = -1;
    do { size /= 1024; unit++; } while (size >= 1024 && unit < units.length - 1);
    return `${size >= 100 ? size.toFixed(0) : size.toFixed(1)} ${units[unit]}`;
  };
  const cleanIcons = { 'temp-user': 'folder', 'temp-windows': 'folder', prefetch: 'bolt', thumbnails: 'image', 'windows-update': 'download', 'crash-reports': 'bug', 'browser-cache': 'globe', 'recycle-bin': 'trash', 'dns-cache': 'refresh', 'delivery-cache': 'download', 'shader-cache': 'image' };
  function selectableItems() {
    const scan = cleanState.scan;
    return scan && scan.supported ? scan.categories.filter(item => !(item.adminOnly && !scan.isAdmin)) : [];
  }
  function cleanSelectedBytes() {
    return selectableItems().filter(item => cleanState.selected.has(item.id)).reduce((sum, item) => sum + (item.bytes || 0), 0);
  }
  function cleanPhase() { return cleanState.scanning ? 'scanning' : cleanState.busy ? 'cleaning' : cleanState.done ? 'done' : 'idle'; }

  function cleanPage() {
    const scan = cleanState.scan;
    const phase = cleanPhase();
    const busy = phase === 'scanning' || phase === 'cleaning';
    const ready = Boolean(scan && scan.supported);
    const selected = selectableItems().filter(item => cleanState.selected.has(item.id));
    const selectedBytes = cleanSelectedBytes();
    const totalBytes = ready ? scan.categories.reduce((sum, item) => sum + (item.bytes || 0), 0) : 0;
    let value = 0, frac = 0, caption = 'ready to clean', title, text;
    if (!ready && !busy) {
      title = scan && !scan.supported ? 'Cleaning is not available here' : 'Nothing scanned yet';
      text = scan && !scan.supported ? scan.message : (cleanState.message || 'Click Rescan to see how much junk Nexus can remove.');
    } else if (phase === 'scanning') {
      title = 'Measuring your junk files…'; text = 'This only takes a few seconds. Nothing is deleted yet.'; caption = 'scanning';
    } else if (phase === 'cleaning') {
      const item = ready ? scan.categories.find(entry => entry.id === cleanState.current) : null;
      value = cleanState.freed; frac = cleanState.progress; caption = 'freed so far';
      title = 'Cleaning…'; text = item ? `Working on ${item.label}.` : 'Finishing up.';
    } else if (phase === 'done') {
      value = cleanState.freed; frac = 1; caption = 'freed';
      title = cleanState.freed ? `Freed ${formatSize(cleanState.freed)}` : 'Already tidy';
      text = cleanState.skipped ? `${cleanState.skipped} item${cleanState.skipped === 1 ? ' was' : 's were'} in use and left alone.` : (cleanState.freed ? 'Your PC has less junk on it now.' : 'There was nothing to remove from what you selected.');
    } else {
      value = selectedBytes; frac = totalBytes ? Math.min(1, selectedBytes / totalBytes) : 0;
      title = selected.length ? `${formatSize(selectedBytes)} ready to clear` : 'Pick what to clean';
      text = selected.length ? `${selected.length} location${selected.length === 1 ? '' : 's'} selected. Files that Windows or an app is using are skipped, never forced.` : 'Choose at least one location below.';
    }
    const gauge = `<div class="gauge" data-phase="${phase}"><svg viewBox="0 0 140 140" aria-hidden="true"><circle class="ring-bg" cx="70" cy="70" r="60"/><circle class="ring-fg" id="clean-ring" data-frac="${frac}" cx="70" cy="70" r="60" pathLength="1"/></svg><span class="burst"></span><div class="gauge-center"><b id="clean-total" data-value="${value}" ${phase === 'scanning' || (!ready && !busy) ? 'data-blank="1"' : ''}>${escape(formatSize(value))}</b><small>${caption}</small></div></div>`;
    const runLabel = phase === 'cleaning' ? 'Cleaning…' : 'Clean now';
    const copy = `<div class="clean-copy"><h2>${escape(title)}</h2><p>${escape(text)}</p><div class="row"><button class="button big ${phase === 'cleaning' ? 'sweeping' : ''}" id="run-clean" ${busy || !selected.length || !ready ? 'disabled' : ''}>${runLabel} <span class="nav-icon">${icon('broom')}</span></button><button class="button secondary big" id="scan-clean" ${busy ? 'disabled' : ''}>${phase === 'scanning' ? 'Scanning…' : 'Rescan'}</button></div></div>`;
    let grid = '';
    if (ready) {
      const maxBytes = Math.max(1, ...scan.categories.map(item => item.bytes || 0));
      const allOn = selectableItems().every(item => cleanState.selected.has(item.id));
      const tiles = scan.categories.map(item => {
        const locked = item.adminOnly && !scan.isAdmin;
        const result = cleanState.results[item.id];
        const working = cleanState.current === item.id && phase === 'cleaning';
        const width = item.bytes ? Math.max(3, Math.round(item.bytes / maxBytes * 100)) : 0;
        const size = item.bytes === null ? 'Instant' : formatSize(item.bytes);
        const safetyClass = item.safety === 'Safe' ? 'green' : item.safety === 'Permanent' ? 'red' : 'yellow';
        const safety = `<span class="badge ${safetyClass}">${escape(item.safety || 'Caution')}</span>`;
        const resultBadge = result ? `<span class="badge ${result.ok ? 'green' : 'neutral'}">${result.ok ? (result.bytes ? `Freed ${escape(formatSize(result.bytes))}` : 'Done') : 'Not cleaned'}</span>` : locked ? '<span class="badge neutral">Needs admin</span>' : '';
        const badge = working ? '<span class="badge purple">Cleaning…</span>' : `${safety}${resultBadge}`;
        const note = result && !result.ok ? result.message : item.description;
        const bar = item.bytes === null ? '' : `<span class="tile-bar"><i ${cleanState.barsShown ? `style="width:${width}%"` : `style="width:0" data-w="${width}"`}></i></span>`;
        return `<label class="tile ${locked ? 'locked' : ''} ${working ? 'working' : ''}"><input type="checkbox" data-clean="${escape(item.id)}" ${cleanState.selected.has(item.id) && !locked ? 'checked' : ''} ${locked || busy ? 'disabled' : ''}><span class="tile-icon">${icon(cleanIcons[item.id] || 'folder')}</span><span class="tile-text"><strong>${escape(item.label)}</strong><small>${escape(note)}</small></span><span class="tile-meta"><b>${escape(size)}</b>${bar}${badge}</span></label>`;
      }).join('');
      grid = `<div class="clean-bar"><h2>What to clean</h2><button class="link" id="clean-all" ${busy ? 'disabled' : ''}>${allOn ? 'Select none' : 'Select all'}</button></div>${!scan.isAdmin ? notice('Nexus is not running as administrator, so system folders are turned off. The installed Nexus app always starts as administrator.') : ''}<p class="clean-foot"><b>Labels:</b> <span class="badge green">Safe</span> normal cache or temporary cleanup · <span class="badge yellow">Caution</span> Windows or app data may be rebuilt · <span class="badge red">Permanent</span> cannot be undone.</p><section class="clean-grid">${tiles}</section><p class="clean-foot">Nexus only deletes files inside fixed Windows junk folders. Your documents, games, downloads and settings are never touched. Emptying the Recycle Bin cannot be undone.</p>`;
    }
    return heading('Clean', 'Remove temporary files and caches that Windows and apps leave behind.') + `<section class="clean-hero">${gauge}${copy}</section>${grid}`;
  }

  function cleanEffects() {
    const total = $('#clean-total');
    if (total) {
      cancelAnimationFrame(cleanCountFrame);
      const target = Number(total.dataset.value) || 0;
      const from = cleanState.shownBytes || 0;
      if (total.dataset.blank) { total.textContent = '—'; cleanState.shownBytes = 0; }
      else if (from === target || document.body.classList.contains('no-motion')) { total.textContent = formatSize(target); cleanState.shownBytes = target; }
      else {
        const start = performance.now();
        const tick = now => {
          const t = Math.min(1, (now - start) / 850);
          const value = from + (target - from) * (1 - Math.pow(1 - t, 3));
          total.textContent = formatSize(value); cleanState.shownBytes = value;
          if (t < 1) cleanCountFrame = requestAnimationFrame(tick); else cleanState.shownBytes = target;
        };
        total.textContent = formatSize(from);
        cleanCountFrame = requestAnimationFrame(tick);
      }
    }
    const ring = $('#clean-ring');
    if (ring) {
      const frac = Number(ring.dataset.frac) || 0;
      ring.style.transition = 'none'; ring.style.strokeDashoffset = String(1 - cleanState.shownFrac);
      void ring.getBoundingClientRect();
      ring.style.transition = ''; ring.style.strokeDashoffset = String(1 - frac);
      cleanState.shownFrac = frac;
    }
    const bars = $$('.tile-bar i[data-w]');
    if (bars.length) {
      requestAnimationFrame(() => requestAnimationFrame(() => bars.forEach(bar => { bar.style.width = `${bar.dataset.w}%`; })));
      cleanState.barsShown = true;
    }
  }

  async function scanClean(auto) {
    if (cleanState.scanning || cleanState.busy || cleanState.pending || !window.aurora?.cleanScan) return;
    cleanState.pending = true;
    const allowed = await allowHeavy('Scanning for junk files', { auto });
    cleanState.pending = false;
    if (!allowed) {
      if (auto) { cleanState.message = 'Scanning is paused while a game is running. Click Rescan when you are done playing.'; if (state.page === 'clean') render(); }
      return;
    }
    cleanState.scanning = true; cleanState.message = ''; cleanState.results = {}; cleanState.done = false; cleanState.barsShown = false;
    if (state.page === 'clean') render();
    try {
      const scan = await window.aurora.cleanScan();
      cleanState.scan = scan;
      if (scan?.supported) {
        adminState = Boolean(scan.isAdmin);
        cleanState.selected = new Set(scan.categories.filter(item => item.defaultOn && !(item.adminOnly && !scan.isAdmin)).map(item => item.id));
      }
    } catch (_) { cleanState.scan = null; cleanState.message = 'The scan could not be completed.'; }
    finally { cleanState.scanning = false; if (state.page === 'clean') render(); refreshHomeTiles(); }
  }

  async function runClean() {
    const scan = cleanState.scan;
    if (!scan || cleanState.busy) return;
    const ids = selectableItems().filter(item => cleanState.selected.has(item.id)).map(item => item.id);
    if (!ids.length) return;
    if (!(await allowHeavy('Cleaning'))) return;
    const withBin = ids.includes('recycle-bin');
    const ok = await confirmClear('Clean selected junk?', `Nexus will delete about ${formatSize(cleanSelectedBytes())} from ${ids.length} location${ids.length === 1 ? '' : 's'}.${withBin ? ' The Recycle Bin will be emptied permanently.' : ''} Files in use are skipped.`, 'Clean');
    if (!ok) return;
    cleanState.busy = true; cleanState.done = false; cleanState.results = {}; cleanState.freed = 0; cleanState.skipped = 0; cleanState.progress = 0; cleanState.shownBytes = 0;
    for (let index = 0; index < ids.length; index++) {
      const id = ids[index];
      cleanState.current = id; if (state.page === 'clean') render();
      let result;
      try { result = await window.aurora.cleanRun(id); } catch (_) { result = { ok: false, message: 'This could not be cleaned.' }; }
      cleanState.results[id] = result;
      if (result?.ok) {
        cleanState.freed += result.bytes || 0; cleanState.skipped += result.skipped || 0;
        const item = scan.categories.find(entry => entry.id === id);
        if (item && item.bytes !== null) { item.bytes = Math.max(0, item.bytes - (result.bytes || 0)); item.files = Math.max(0, (item.files || 0) - (result.files || 0)); }
      }
      cleanState.progress = (index + 1) / ids.length;
    }
    cleanState.current = ''; cleanState.busy = false; cleanState.done = true; cleanState.sessionFreed += cleanState.freed;
    toast(cleanState.freed ? `Cleaned ${formatSize(cleanState.freed)} of junk.` : 'Clean finished. There was nothing to remove.');
    if (state.page === 'clean') render();
    refreshHomeTiles();
  }

  // ---- PC Overview (read-only) ----
  function overviewUptime(seconds) {
    const total = Math.max(0, Number(seconds) || 0);
    const days = Math.floor(total / 86400), hours = Math.floor(total % 86400 / 3600), minutes = Math.floor(total % 3600 / 60);
    return days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes}m` : `${minutes}m`;
  }
  function overviewPage() {
    const s = overviewState.info, cpu = s?.cpu, mem = s?.memory, gpu = s?.gpus?.[0];
    const drives = Array.isArray(s?.drives) ? s.drives.filter(d => Number(d.Size) > 0) : [];
    const osName = s?.os?.Caption || (s ? 'Windows' : 'Waiting for Windows information');
    const gpuName = gpu?.Name || 'Not detected';
    const gpuVersion = gpu?.DriverVersion ? `Driver ${gpu.DriverVersion}` : 'Driver information unavailable';
    const refresh = `<button class="button secondary" id="refresh-overview" ${overviewState.loading ? 'disabled' : ''}>${overviewState.loading ? 'Refreshing…' : 'Refresh'} <span class="nav-icon">${icon('refresh')}</span></button>`;
    const metric = (label, value, detail) => { const id = label.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, ''); return `<article class="card overview-metric"><small>${escape(label)}</small><strong id="overview-${id}-value">${escape(value)}</strong><span id="overview-${id}-detail">${escape(detail || '')}</span></article>`; };
    const driveCards = drives.length ? drives.map(d => { const size = Number(d.Size) || 0, free = Number(d.FreeSpace) || 0; return `<div class="overview-drive"><div class="row space-between"><b>${escape(d.DeviceID || 'Drive')}</b><span>${formatSize(free)} free</span></div><div class="progress-track"><div class="progress-fill" style="width:${Math.max(0, Math.min(100, size ? free / size * 100 : 0))}%"></div></div><small>${formatSize(size)} total</small></div>`; }).join('') : '<p class="field-hint">Storage details are unavailable.</p>';
    return heading('PC Overview', 'A read-only snapshot of the Windows PC running Nexus.', refresh) +
      (overviewState.message ? notice(overviewState.message) : '') +
      `<section class="overview-grid">${metric('CPU usage', cpu ? `${cpu.usage}%` : '—', cpu ? `${cpu.cores} logical cores` : 'Reading processor')}${metric('Memory usage', mem ? `${mem.usage}%` : '—', mem ? `${formatSize(mem.used)} of ${formatSize(mem.total)}` : 'Reading RAM')}${metric('GPU usage', Number.isFinite(Number(s?.gpu?.usage)) ? `${s.gpu.usage}%` : '—', gpu ? gpuName : 'Driver counter unavailable')}${metric('Windows uptime', s ? overviewUptime(s.uptime) : '—', s?.computer || 'Reading system')}</section>` +
      `<section class="split"><article class="card"><div class="row space-between"><h2>Windows</h2><span class="badge green">Read-only</span></div><p class="small-copy">${escape(osName)}</p><div class="overview-details"><span><b>Version</b><em>${escape(s?.os?.Version || '—')}</em></span><span><b>Build</b><em>${escape(s?.os?.BuildNumber || '—')}</em></span><span><b>Architecture</b><em>${escape(s?.arch || '—')}</em></span></div></article><article class="card"><div class="row space-between"><h2>Graphics</h2><span class="badge neutral">GPU</span></div><p class="small-copy">${escape(gpuName)}</p><div class="overview-details"><span><b>Driver</b><em>${escape(gpuVersion)}</em></span><span><b>Resolution</b><em>${gpu?.CurrentHorizontalResolution && gpu?.CurrentVerticalResolution ? `${gpu.CurrentHorizontalResolution} × ${gpu.CurrentVerticalResolution}` : '—'}</em></span><span><b>Refresh rate</b><em>${gpu?.CurrentRefreshRate ? `${gpu.CurrentRefreshRate} Hz` : '—'}</em></span></div></article></section>` +
      `<section class="card"><div class="row space-between"><h2>Storage</h2><span class="badge neutral">Free space</span></div><div class="overview-drives">${driveCards}</div></section>` +
      `<p class="clean-foot">PC Overview only reads information. It does not change drivers, power plans, files, or Windows settings.</p>`;
  }
  async function loadOverview(force = false) {
    if (overviewState.loading || (!force && overviewState.info) || !window.aurora?.systemInfo) return;
    overviewState.loading = true; if (state.page === 'overview') render();
    try { overviewState.info = await window.aurora.systemInfo(); overviewState.message = ''; }
    catch (_) { overviewState.message = 'PC information could not be read.'; }
    overviewState.loading = false; if (state.page === 'overview') render();
  }
  async function updateOverviewLive() {
    if (state.page !== 'overview' || document.hidden || !document.hasFocus() || overviewState.loading || !window.aurora?.systemInfoLive) return;
    try {
      const live = await window.aurora.systemInfoLive();
      overviewState.info = overviewState.info ? { ...overviewState.info, ...live } : live;
      if (state.page === 'overview') updateOverviewMetrics();
    } catch (_) { /* Keep the last good reading visible. */ }
  }
  function updateOverviewMetrics() {
    if (state.page !== 'overview') return;
    const s = overviewState.info, cpu = s?.cpu, mem = s?.memory;
    const values = {
      'cpu-usage': [cpu ? `${cpu.usage}%` : '—', cpu ? `${cpu.cores} logical cores` : 'Reading processor'],
      'memory-usage': [mem ? `${mem.usage}%` : '—', mem ? `${formatSize(mem.used)} of ${formatSize(mem.total)}` : 'Reading RAM'],
      'gpu-usage': [Number.isFinite(Number(s?.gpu?.usage)) ? `${s.gpu.usage}%` : '—', s?.gpus?.[0]?.Name || 'Driver counter unavailable'],
      'windows-uptime': [s ? overviewUptime(s.uptime) : '—', s?.computer || 'Reading system']
    };
    for (const [id, [value, detail]] of Object.entries(values)) {
      const valueNode = $(`#overview-${id}-value`), detailNode = $(`#overview-${id}-detail`);
      if (valueNode && valueNode.textContent !== value) valueNode.textContent = value;
      if (detailNode && detailNode.textContent !== detail) detailNode.textContent = detail;
    }
  }
  function scheduleOverviewLive() {
    clearTimeout(overviewLiveTimer);
    overviewLiveTimer = 0;
    if (state.page !== 'overview') return;
    const delay = document.hidden ? 10000 : (document.hasFocus() ? 1000 : 4000);
    overviewLiveTimer = setTimeout(async () => { await updateOverviewLive(); scheduleOverviewLive(); }, delay);
  }
  function syncOverviewLive() {
    if (state.page === 'overview') scheduleOverviewLive();
    else if (overviewLiveTimer) { clearTimeout(overviewLiveTimer); overviewLiveTimer = 0; }
  }
  function overlayPage() {
    return heading('Overlay', 'A future performance overlay is planned for Nexus.', '') +
      `<section class="split"><article class="card"><div class="row space-between"><h2>Coming soon</h2><span class="badge neutral">Planned</span></div><p class="small-copy">The overlay is temporarily unavailable while we design a reliable version for a future Nexus release.</p><div class="notice" style="margin-top:22px;margin-bottom:0"><span class="nav-icon">${icon('pulse')}</span><p>Nexus will not use game injection, anti-cheat hooks, or game-memory reading. The feature will return only when it can be implemented safely.</p></div></article><article class="card settings-card"><h2>For a future version</h2><p class="small-copy">This tab will later contain the performance overlay controls, supported metrics, and placement options.</p></article></section>`;
  }
  async function loadOverlayState() {
    if (overlayState.loaded || !window.aurora?.overlayState) return;
    overlayState.loaded = true;
    const result = await window.aurora.overlayState();
    overlayState.visible = Boolean(result?.visible); overlayState.moving = Boolean(result?.moving); overlayState.opacity = Number.isFinite(Number(result?.opacity)) ? Number(result.opacity) : overlayState.opacity; overlayState.settings = { ...overlayState.settings, ...(result?.settings || {}) };
    if (state.page === 'overlay') render();
  }
  async function setOverlay(show) {
    if (overlayState.loading) return;
    overlayState.loading = true; render();
    try {
      if (show) await window.aurora.overlayShow(); else await window.aurora.overlayHide();
      overlayState.visible = show;
    } catch (_) { toast('The performance overlay could not be changed.'); }
    overlayState.loading = false; render();
  }
  async function setOverlayMoving(moving) {
    try { const result = await window.aurora?.overlayMove?.(moving); overlayState.moving = Boolean(result?.moving); render(); }
    catch (_) { toast('The overlay movement mode could not be changed.'); }
  }

  // ---- Game awareness ----
  // Nexus only reads which programs are running (like Task Manager). Before heavy tasks it asks first, and it never touches a game.
  function gameLabel() { return gameInfo.games.length ? gameInfo.games.slice(0, 2).join(', ') : 'a protected game'; }
  function applyGameState() {
    const active = gameGuardOn && gameInfo.running;
    document.body.classList.toggle('game', active);
    const pill = $('#game-pill');
    if (pill) { pill.hidden = !active; pill.title = active ? `A game seems to be running: ${gameLabel()}. Nexus asks before heavy tasks.` : ''; }
  }
  function refreshGame(force) {
    if (gameCheck) return gameCheck;
    gameCheck = (async () => {
      if (gameGuardOn && window.aurora?.detectGame) {
        try {
          const info = await window.aurora.detectGame(Boolean(force));
          gameInfo = { running: Boolean(info && info.running), games: Array.isArray(info && info.games) ? info.games : [], antiCheat: Boolean(info && info.antiCheat), checkedAt: Date.now() };
        } catch (_) { gameInfo = { running: false, games: [], antiCheat: false, checkedAt: Date.now() }; }
      } else { gameInfo = { running: false, games: [], antiCheat: false, checkedAt: Date.now() }; }
      applyGameState();
      return gameInfo;
    })().finally(() => { gameCheck = null; });
    return gameCheck;
  }
  // Returns true when it is fine to go ahead. With auto, it never shows a question: it just says "not now".
  async function allowHeavy(what, options = {}) {
    if (!gameGuardOn) return true;
    const info = await refreshGame(true);
    if (!info.running) return true;
    if (options.auto) return false;
    return confirmClear('A game seems to be running', `${gameLabel()} is running. ${what} uses your disk, processor and network, which can cause lag or stutter in the game. It is safer to wait until you are done playing.`, 'Run anyway');
  }
  // Quiet monitor: game awareness refreshes in the background every second. It only changes the
  // small upper-right badge; it never opens a dialog, changes page, or shows scan progress.
  const GAME_POLL_MS = 1000;
  let gamePollTimer = 0;
  const scheduleGameMonitor = () => {
    clearTimeout(gamePollTimer);
    const delay = document.hidden ? 5000 : (document.hasFocus() ? GAME_POLL_MS : 3000);
    gamePollTimer = setTimeout(async () => { if (gameGuardOn) await refreshGame(false); scheduleGameMonitor(); }, delay);
  };
  const startGameMonitor = () => scheduleGameMonitor();
  Promise.resolve(window.aurora?.getGameConfig?.()).then(config => {
    gameGuardOn = !config || config.enabled !== false;
    return refreshGame(false);
  }).then(() => {
    startGameMonitor();
    if (state.page === 'settings') render();
  }).catch(() => { startGameMonitor(); });
  window.addEventListener('focus', () => { scheduleGameMonitor(); if (gameGuardOn && Date.now() - gameInfo.checkedAt > 60000) refreshGame(false).then(() => { if (state.page === 'settings') render(); }); });
  document.addEventListener('visibilitychange', scheduleGameMonitor);
  // Decorative animations rest while Nexus is in the background, so they never use graphics power next to a game.
  const setIdle = () => document.body.classList.toggle('idle', document.hidden || !document.hasFocus());
  window.addEventListener('blur', () => { setIdle(); scheduleOverviewLive(); });
  window.addEventListener('focus', () => { setIdle(); scheduleOverviewLive(); });
  document.addEventListener('visibilitychange', () => { setIdle(); scheduleOverviewLive(); });

  // ---- Apps (winget) ----
  function appsBusy() { return appsState.loading || appsState.batch.running || Object.values(appsState.rows).some(row => row.state === 'running'); }
  async function checkApps(accepted, force, auto) {
    if (appsState.loading || appsState.pending || appsState.batch.running || !window.aurora?.appsCheck) return;
    appsState.pending = true;
    const allowed = await allowHeavy('Checking for app updates', { auto });
    appsState.pending = false;
    if (!allowed) {
      if (auto) { appsState.paused = true; appsState.checked = true; if (state.page === 'apps') render(); }
      return;
    }
    appsState.paused = false;
    appsState.loading = true; appsState.error = false; appsState.message = '';
    if (state.page === 'apps') render();
    let result = null;
    try { result = await window.aurora.appsCheck(Boolean(accepted), Boolean(force)); } catch (_) { result = null; }
    appsState.loading = false;
    if (result && result.needsConsent) { appsState.consent = false; appsState.checked = false; }
    else {
      appsState.checked = true;
      if (!result) { appsState.error = true; appsState.message = 'Nexus could not check for app updates.'; }
      else {
        appsState.consent = true; appsState.supported = result.supported !== false; appsState.missing = Boolean(result.missing); appsState.error = Boolean(result.error);
        appsState.message = result.message || ''; appsState.entries = Array.isArray(result.entries) ? result.entries : []; appsState.rows = {};
      }
    }
    if (state.page === 'apps') render();
  }
  async function updateApp(id) {
    const entry = appsState.entries.find(item => item.id === id);
    if (!entry || !entry.canUpdate || Object.values(appsState.rows).some(row => row.state === 'running')) return false;
    appsState.rows[id] = { state: 'running', percent: null };
    if (state.page === 'apps') render();
    let result = null;
    try { result = await window.aurora.appsUpdate(id); } catch (_) { result = null; }
    appsState.rows[id] = result && result.ok
      ? { state: 'done', restart: Boolean(result.restart), message: result.message }
      : { state: 'failed', message: (result && result.message) || 'The update did not finish.' };
    if (state.page === 'apps') render();
    return Boolean(result && result.ok);
  }
  async function updateAllApps() {
    const queue = appsState.entries.filter(entry => entry.canUpdate && !(appsState.rows[entry.id] && appsState.rows[entry.id].state === 'done'));
    if (!queue.length || appsBusy()) return;
    if (!(await allowHeavy('Updating apps'))) return;
    const ok = await confirmClear('Update all apps?', `Nexus will update ${plural(queue.length, 'app', 'apps')} one after another using winget. Some apps may close, restart or ask for permission. This can take several minutes.`, 'Update all');
    if (!ok) return;
    appsState.batch = { running: true, total: queue.length, done: 0, ok: 0, failed: 0, stop: false };
    if (state.page === 'apps') render();
    for (const entry of queue) {
      if (appsState.batch.stop) break;
      const success = await updateApp(entry.id);
      appsState.batch.done += 1; if (success) appsState.batch.ok += 1; else appsState.batch.failed += 1;
      if (state.page === 'apps') render();
    }
    const summary = appsState.batch;
    appsState.batch = { ...summary, running: false };
    toast(summary.failed ? `${summary.ok} updated, ${summary.failed} could not be updated.` : summary.ok ? `${plural(summary.ok, 'app', 'apps')} updated.` : 'No apps were updated.');
    if (state.page === 'apps') render();
  }
  Promise.resolve(window.aurora?.appsState?.()).then(info => { appsState.consent = Boolean(info && info.consent); appsState.ready = true; if (state.page === 'apps') render(); }).catch(() => { appsState.ready = true; });
  window.aurora?.onAppsProgress?.(update => {
    const row = update && appsState.rows[update.id];
    if (!row || row.state !== 'running' || typeof update.percent !== 'number') return;
    row.percent = update.percent;
    // Only the number changes, so the list is not redrawn four times a second (which could swallow clicks).
    const holder = state.page === 'apps' ? [...document.querySelectorAll('.app-row')].find(node => node.dataset.appId === update.id)?.querySelector('.app-status') : null;
    if (holder) {
      let label = holder.querySelector('b');
      if (!label) { label = document.createElement('b'); holder.appendChild(label); }
      label.textContent = `${update.percent}%`;
    } else if (state.page === 'apps') render();
  });
  function appsPage() {
    const s = appsState;
    const entries = s.entries;
    const isDone = entry => s.rows[entry.id] && s.rows[entry.id].state === 'done';
    const pending = entries.filter(entry => !isDone(entry));
    const updatable = pending.filter(entry => entry.canUpdate);
    const busy = appsBusy();
    const upToDate = s.consent && s.checked && !s.loading && !s.paused && !s.error && !s.missing && s.supported && !entries.length;
    let title, text;
    if (!s.consent) { title = 'Keep your apps up to date'; text = 'Nexus uses Windows Package Manager (winget), which is built into Windows 10 and 11, to find apps that have a newer version. By continuing you accept winget’s source terms.'; }
    else if (s.loading) { title = 'Looking for updates…'; text = 'This can take up to a minute.'; }
    else if (s.paused) { title = 'Paused while a game is running'; text = 'Nexus does not look for app updates while you play. Click Check now when you are done.'; }
    else if (!s.supported) { title = 'App updates are not available here'; text = s.message || 'They work in the Windows build.'; }
    else if (s.missing) { title = 'winget was not found'; text = s.message; }
    else if (s.error) { title = 'Could not check for updates'; text = s.message || 'Please try again.'; }
    else if (s.batch.running) { title = `Updating ${Math.min(s.batch.done + 1, s.batch.total)} of ${s.batch.total}…`; text = 'Keep Nexus open. Some apps may close or ask for permission.'; }
    else if (upToDate) { title = 'All your apps are up to date'; text = 'Nexus checked the apps that winget knows about.'; }
    else if (!s.checked) { title = 'Check for app updates'; text = 'Nexus will look for apps with a newer version.'; }
    else if (!pending.length) { title = 'All done'; text = 'Every app in the list has been updated. Check again to be sure.'; }
    else {
      title = `${plural(pending.length, 'app has', 'apps have')} an update`;
      text = updatable.length < pending.length ? `Nexus can update ${updatable.length} of them with winget. The rest have to be updated in another way.` : 'Update them one at a time, or all together. Nexus uses winget to do it.';
    }
    const total = s.batch.total || entries.length;
    const frac = upToDate ? 1 : s.batch.total ? s.batch.done / s.batch.total : entries.length ? (entries.length - pending.length) / entries.length : 0;
    const phase = s.loading ? 'scanning' : upToDate || (entries.length && !pending.length) ? 'done' : 'idle';
    const gauge = `<div class="gauge" data-phase="${phase}"><svg viewBox="0 0 140 140" aria-hidden="true"><circle class="ring-bg" cx="70" cy="70" r="60"/><circle class="ring-fg" id="apps-ring" data-frac="${frac}" cx="70" cy="70" r="60" pathLength="1"/></svg><span class="burst"></span><div class="gauge-center"><b>${s.consent && s.checked && !s.loading ? pending.length : '—'}</b><small>updates available</small></div></div>`;
    let buttons;
    if (!s.consent) buttons = `<button class="button big" id="apps-accept" ${s.loading ? 'disabled' : ''}>Accept and check <span class="nav-icon">${icon('grid')}</span></button>`;
    else buttons = `${s.batch.running ? '<button class="button big" id="apps-stop">Stop after this one</button>' : `<button class="button big" id="apps-update-all" ${busy || !updatable.length ? 'disabled' : ''}>Update all${updatable.length ? ` (${updatable.length})` : ''}</button>`}<button class="button secondary big" id="apps-check" ${busy ? 'disabled' : ''}>${s.loading ? 'Checking…' : s.checked ? 'Check again' : 'Check now'}</button>`;
    const copy = `<div class="clean-copy"><h2>${escape(title)}</h2><p>${escape(text)}</p><div class="row">${buttons}</div></div>`;
    const rows = entries.map(entry => {
      const row = s.rows[entry.id];
      const initial = (entry.name.match(/[A-Za-z0-9]/) || ['?'])[0].toUpperCase();
      let control;
      if (row && row.state === 'running') control = `<span class="app-status"><span class="check-spin"></span>${typeof row.percent === 'number' ? `<b>${row.percent}%</b>` : ''}</span>`;
      else if (row && row.state === 'done') control = `<span class="badge green">${row.restart ? 'Restart needed' : 'Updated'}</span>`;
      else if (row && row.state === 'failed') control = `<button class="button secondary small" data-app-update="${escape(entry.id)}" ${busy ? 'disabled' : ''}>Try again</button>`;
      else if (entry.canUpdate) control = `<button class="button small" data-app-update="${escape(entry.id)}" ${busy ? 'disabled' : ''}>Update</button>`;
      else control = '<span class="badge neutral">Update elsewhere</span>';
      const note = row && row.state === 'failed' ? row.message : row && row.state === 'done' ? (row.restart ? row.message : '') : (!entry.canUpdate ? entry.note : '');
      return `<div class="app-row" data-app-id="${escape(entry.id)}" data-state="${row ? row.state : 'idle'}"><span class="startup-chip">${escape(initial)}</span><div class="app-text"><strong>${escape(entry.name)}</strong><span>${escape(entry.version)} → ${escape(entry.available)}</span><small>${escape(entry.id)}${entry.source ? ' · ' + escape(entry.source) : ''}</small>${note ? `<small class="app-note ${row && row.state === 'failed' ? 'bad' : ''}">${escape(note)}</small>` : ''}</div><div class="app-control">${control}</div></div>`;
    }).join('');
    const list = entries.length ? `<section class="app-list">${rows}</section><p class="clean-foot">Updates are downloaded and installed by winget, not by Nexus. Some apps need to be closed first. Apps from other sources may not be listed.</p>` : '';
    return heading('App updates', 'Find apps with a newer version and update them.') + `<section class="clean-hero">${gauge}${copy}</section>${list}`;
  }
  function appsEffects() {
    const ring = $('#apps-ring');
    if (!ring) return;
    const frac = Number(ring.dataset.frac) || 0;
    ring.style.transition = 'none'; ring.style.strokeDashoffset = String(1 - appsState.shownFrac);
    void ring.getBoundingClientRect();
    ring.style.transition = ''; ring.style.strokeDashoffset = String(1 - frac);
    appsState.shownFrac = frac;
  }

  // ---- Startup ----
  async function loadStartup(force) {
    if (startupState.loading || !window.aurora?.startupList) return;
    if (startupState.loaded && !force) return;
    startupState.loading = true;
    if (state.page === 'startup') render();
    let result = null;
    try { result = await window.aurora.startupList(); } catch (_) { result = null; }
    startupState.loading = false; startupState.loaded = true;
    if (result) { startupState.supported = result.supported !== false; startupState.entries = Array.isArray(result.entries) ? result.entries : []; startupState.error = Boolean(result.error); startupState.message = result.message || ''; }
    else { startupState.error = true; startupState.message = 'Nexus could not read the startup list.'; }
    if (state.page === 'startup') render();
  }
  function startupPage() {
    const s = startupState;
    const total = s.entries.length;
    const on = s.entries.filter(entry => entry.enabled).length;
    const reading = s.loading && !s.loaded;
    let title, text;
    if (reading) { title = 'Reading startup apps…'; text = 'This takes a moment.'; }
    else if (!s.supported) { title = 'Startup manager is not available here'; text = s.message || 'It works in the Windows build.'; }
    else if (s.error) { title = 'Could not read the startup list'; text = s.message || 'Please try again.'; }
    else if (!total) { title = 'No startup apps found'; text = 'Nothing is set to start with Windows in the places Nexus can see.'; }
    else {
      title = `${plural(on, 'app starts', 'apps start')} with Windows`;
      text = on > 20 ? 'That is a lot. Turning off the ones you do not need can make Windows start faster.' : 'Turn off anything you do not need. You can turn it back on at any time.';
    }
    const frac = total ? on / total : 0;
    const gauge = `<div class="gauge" data-phase="idle"><svg viewBox="0 0 140 140" aria-hidden="true"><circle class="ring-bg" cx="70" cy="70" r="60"/><circle class="ring-fg" id="startup-ring" data-frac="${frac}" cx="70" cy="70" r="60" pathLength="1"/></svg><div class="gauge-center"><b>${on}</b><small>of ${total} turned on</small></div></div>`;
    const copy = `<div class="clean-copy"><h2>${escape(title)}</h2><p>${escape(text)}</p><div class="row"><button class="button secondary big" id="scan-startup" ${s.loading || s.busyId ? 'disabled' : ''}>${s.loading ? 'Reading…' : 'Rescan'}</button></div></div>`;
    const rows = s.entries.map(entry => {
      const initial = (entry.name.match(/[A-Za-z0-9]/) || ['?'])[0].toUpperCase();
      const busy = s.busyId === entry.id;
      const meta = [entry.publisher, entry.sourceLabel, entry.manageable === false ? 'Info only' : ''].filter(Boolean).join(' · ');
      const disabled = s.busyId || entry.manageable === false;
      return `<label class="startup-row ${entry.enabled ? '' : 'off'}"><span class="startup-chip">${escape(initial)}</span><span class="startup-text"><strong>${escape(entry.name)}${entry.exists ? '' : '<em class="startup-flag">File not found</em>'}</strong><small>${escape(meta)}</small><code title="${escape(entry.command)}">${escape(entry.path || entry.command)}</code></span><span class="startup-control">${busy ? '<span class="check-spin"></span>' : ''}<span class="toggle-wrapper"><input type="checkbox" data-startup="${escape(entry.id)}" ${entry.enabled ? 'checked' : ''} ${disabled ? 'disabled' : ''} aria-label="Start ${escape(entry.name)} with Windows"><span class="toggle-track"></span></span></span></label>`;
    }).join('');
    const list = total ? `<section class="startup-list">${rows}</section><p class="clean-foot">Changes apply the next time you sign in to Windows. Nexus only switches apps on or off, like Task Manager does. It never deletes them. Some apps from the Microsoft Store are not shown here.</p>` : '';
    return heading('Startup', 'Choose which apps start when Windows does.') + `<section class="clean-hero">${gauge}${copy}</section>${list}`;
  }
  function startupEffects() {
    const ring = $('#startup-ring');
    if (!ring) return;
    const frac = Number(ring.dataset.frac) || 0;
    ring.style.transition = 'none'; ring.style.strokeDashoffset = String(1 - startupState.shownFrac);
    void ring.getBoundingClientRect();
    ring.style.transition = ''; ring.style.strokeDashoffset = String(1 - frac);
    startupState.shownFrac = frac;
  }
  async function changeStartup(entry, wanted) {
    if (startupState.busyId) { render(); return; }
    if (!wanted && entry.sensitive) {
      const ok = await confirmClear('Turn off a Windows item?', `${entry.name} is part of Windows or your security software. Turning it off is usually not needed.`, 'Turn off');
      if (!ok) { render(); return; }
    }
    startupState.busyId = entry.id; render();
    let result = null;
    try { result = await window.aurora.startupSet(entry.id, wanted); } catch (_) { result = null; }
    startupState.busyId = '';
    if (result && Array.isArray(result.entries)) startupState.entries = result.entries;
    if (result && result.ok) toast(wanted ? `${entry.name} will start with Windows.` : `${entry.name} will not start with Windows.`);
    else toast(result && result.message ? result.message : 'That change could not be made.');
    render();
  }

  // ---- Health ----
  const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
  function healthCounts() {
    const values = Object.values(healthState.results);
    const count = status => values.filter(item => item.status === status).length;
    return { total: healthState.defs.length, finished: values.length, ok: count('ok'), info: count('info'), warn: count('warn'), bad: count('bad'), unknown: count('unknown') };
  }
  function healthSummary() {
    if (!healthState.done) return { value: 'Not run yet', good: false };
    const c = healthCounts();
    if (c.bad) return { value: plural(c.bad, 'problem', 'problems'), good: false };
    if (c.warn) return { value: `${c.warn} to review`, good: false };
    return { value: 'Healthy', good: true };
  }
  async function loadHealthDefs() {
    if (healthState.loading || healthState.attempted || healthState.defs.length || !window.aurora?.healthList) return;
    healthState.loading = true; healthState.attempted = true;
    try { const defs = await window.aurora.healthList(); if (Array.isArray(defs)) healthState.defs = defs; } catch (_) { /* The page shows a plain message. */ }
    healthState.loading = false;
    if (state.page === 'health') render();
  }
  function healthPage() {
    const s = healthState;
    const c = healthCounts();
    const phase = s.running ? 'running' : s.done ? 'done' : 'idle';
    const tone = phase === 'done' ? (c.bad ? 'bad' : c.warn ? 'warn' : 'ok') : 'ok';
    let title, text;
    if (phase === 'idle') {
      title = 'Check Windows for problems';
      text = s.message || `Nexus runs ${s.defs.length || 12} read-only checks on your drives, updates, security, drivers and crashes. Nothing on your PC is changed.`;
    } else if (phase === 'running') {
      const now = s.defs.filter(item => s.started.has(item.id) && !s.results[item.id]).map(item => item.title.toLowerCase());
      title = 'Checking Windows…';
      text = now.length ? `Now checking: ${now.join(', ')}.` : 'Almost done.';
    } else {
      title = c.bad ? `${plural(c.bad, 'problem', 'problems')} found` : c.warn ? `${plural(c.warn, 'thing', 'things')} to review` : 'Windows looks healthy';
      text = `${c.ok + c.info} fine · ${c.warn} to review · ${plural(c.bad, 'problem', 'problems')}${c.unknown ? ` · ${c.unknown} could not be checked` : ''}.`;
    }
    const frac = c.total ? c.finished / c.total : 0;
    const gauge = `<div class="gauge" data-phase="${phase === 'done' ? 'done' : 'idle'}" data-tone="${tone}"><svg viewBox="0 0 140 140" aria-hidden="true"><circle class="ring-bg" cx="70" cy="70" r="60"/><circle class="ring-fg" id="health-ring" data-frac="${frac}" cx="70" cy="70" r="60" pathLength="1"/></svg><span class="burst"></span><div class="gauge-center"><b>${c.finished}/${c.total || 0}</b><small>checks done</small></div></div>`;
    const copy = `<div class="clean-copy"><h2>${escape(title)}</h2><p>${escape(text)}</p><div class="row"><button class="button big" id="run-health" ${s.running || !s.defs.length ? 'disabled' : ''}>${s.running ? 'Checking…' : s.done ? 'Run again' : 'Run health check'} <span class="nav-icon">${icon('pulse')}</span></button></div></div>`;
    const order = { bad: 0, warn: 1, unknown: 2, info: 3, ok: 4 };
    let defs = s.defs.slice();
    if (phase === 'done') defs.sort((a, b) => (order[s.results[a.id]?.status] ?? 5) - (order[s.results[b.id]?.status] ?? 5));
    const chips = { ok: icon('check'), warn: icon('alert'), bad: icon('xmark'), info: icon('info'), unknown: icon('info') };
    const rows = defs.map(item => {
      const result = s.results[item.id];
      const working = s.running && s.started.has(item.id) && !result;
      const status = result ? result.status : working ? 'running' : 'waiting';
      const chip = status === 'running' ? '<span class="check-spin"></span>' : status === 'waiting' ? '' : chips[status];
      let action = '';
      if (result && result.action) {
        if (result.action.page && pageTitles[result.action.page]) action = `<button class="button secondary small" data-page="${escape(result.action.page)}">${escape(result.action.label)}</button>`;
        else if (result.action.open) action = `<button class="button secondary small" data-health-open="${escape(result.action.open)}">${escape(result.action.label)}</button>`;
      }
      const summary = result ? result.summary : working ? 'Checking…' : 'Waiting';
      return `<div class="check-row" data-status="${status}"><span class="check-chip">${chip}</span><div class="check-text"><strong>${escape(item.title)}</strong><span>${escape(summary)}</span>${result && result.detail ? `<small>${escape(result.detail)}</small>` : ''}</div>${action}</div>`;
    }).join('');
    const list = s.defs.length ? `<section class="check-list">${rows}</section><p class="clean-foot">Health checks only read information from Windows. Nexus never changes settings or files here.</p>` : `<div class="device-empty">${s.loading ? 'Loading checks…' : 'Health checks are not available here.'}</div>`;
    return heading('Health', 'Check Windows for problems. Nothing on your PC is changed.') + `<section class="clean-hero health-hero">${gauge}${copy}</section>${list}`;
  }
  function healthEffects() {
    const ring = $('#health-ring');
    if (!ring) return;
    const frac = Number(ring.dataset.frac) || 0;
    ring.style.transition = 'none'; ring.style.strokeDashoffset = String(1 - healthState.shownFrac);
    void ring.getBoundingClientRect();
    ring.style.transition = ''; ring.style.strokeDashoffset = String(1 - frac);
    healthState.shownFrac = frac;
  }
  async function runHealth() {
    if (healthState.running || !window.aurora?.healthRun) return;
    if (!(await allowHeavy('The health check')) || healthState.running) return;
    healthState.results = {}; healthState.started = new Set(); healthState.running = true; healthState.done = false; healthState.message = ''; healthState.shownFrac = 0;
    if (state.page === 'health') render();
    let outcome = null;
    try { outcome = await window.aurora.healthRun(); } catch (_) { outcome = null; }
    if (outcome && outcome.ok && Array.isArray(outcome.results)) {
      outcome.results.forEach(item => { healthState.results[item.id] = item; });
      healthState.done = true;
    } else {
      healthState.message = outcome && outcome.busy ? 'A health check is already running.' : 'The health check could not finish. Please try again.';
    }
    healthState.running = false;
    if (healthState.done) { const summary = healthSummary(); toast(summary.good ? 'Windows looks healthy.' : `Health check finished: ${summary.value}.`); }
    if (state.page === 'health') render();
    refreshHomeTiles();
  }
  window.aurora?.onHealthProgress?.(update => {
    if (!update || !update.id) return;
    if (update.state === 'running') healthState.started.add(update.id);
    else if (update.state === 'done' && update.result) healthState.results[update.id] = update.result;
    if (state.page === 'health' && healthState.running) render();
  });

  // ---- Memory ----
  function memoryPage() {
    const s = memoryState.stats;
    const used = s ? formatSize(s.used) : '—';
    const free = s ? formatSize(s.free) : '—';
    const total = s ? formatSize(s.total) : '—';
    const percent = s ? `${s.percent}%` : '—';
    return heading('Memory', 'See RAM usage and safely request reclaimable memory from idle apps.', `<button class="button secondary" id="refresh-memory" ${memoryState.loading || memoryState.trimming ? 'disabled' : ''}>${memoryState.loading ? 'Refreshing…' : 'Refresh'} <span class="nav-icon">${icon('refresh')}</span></button>`) +
      notice('Windows manages RAM automatically. Trim asks eligible user apps to release reclaimable pages; Deep clear requests Windows’ documented system file-cache flush and standby-list purge. Neither action closes apps, deletes files, or runs while a game is detected.') +
      `<section class="split"><article class="card"><div class="row space-between"><h2>Physical memory</h2><span class="badge ${s ? 'green' : 'neutral'}">${s ? `${percent} in use` : 'Waiting'}</span></div><div class="metrics"><div class="metric"><small>In use</small><b>${used}</b></div><div class="metric"><small>Available</small><b>${free}</b></div><div class="metric"><small>Total RAM</small><b>${total}</b></div><div class="metric"><small>Usage</small><b>${percent}</b></div></div><div class="progress-track" style="margin-top:22px"><div class="progress-fill" style="width:${s ? s.percent : 0}%"></div></div><p class="field-hint">${escape(memoryState.message || 'Refresh to read the current Windows memory state.')}</p></article><article class="card"><h2>Reclaim app memory</h2><p class="small-copy">Ask idle user-session apps to release reclaimable working-set pages. Nexus never ends processes, deletes files, or changes game memory.</p><div class="row"><button class="button" id="trim-memory" ${!s || memoryState.trimming ? 'disabled' : ''}>${memoryState.trimming ? 'Trimming…' : 'Trim app memory'} <span class="nav-icon">${icon('bolt')}</span></button><button class="button secondary" id="purge-standby-memory" ${!s || memoryState.trimming ? 'disabled' : ''}>Deep clear standby memory</button></div><p class="field-hint">Deep clear requests Windows’ documented file-cache flush, flushes modified pages, then purges normal and low-priority standby lists. It does not delete files, but Windows may rebuild the cache afterward. Do not use it while gaming.</p></article></section>`;
  }
  async function loadMemory(force = false) {
    if (memoryState.loading || (!force && memoryState.stats) || !window.aurora?.memoryStats) return;
    memoryState.loading = true;
    try { memoryState.stats = await window.aurora.memoryStats(); memoryState.message = ''; }
    catch (_) { memoryState.stats = null; memoryState.message = 'Windows memory information could not be read.'; }
    memoryState.loading = false;
    if (state.page === 'memory') render();
  }
  async function trimMemory() {
    if (memoryState.trimming || !window.aurora?.memoryTrim) return;
    const ok = await confirmClear('Trim app memory?', 'Nexus will ask eligible idle apps to release reclaimable RAM. It will not close apps, delete files, or touch a running game.', 'Trim memory');
    if (!ok) return;
    memoryState.trimming = true; render();
    try {
      const result = await window.aurora.memoryTrim();
      memoryState.message = result?.paused ? result.message : result?.ok ? `${result.trimmed || 0} app${result.trimmed === 1 ? '' : 's'} accepted the memory trim request.` : (result?.message || 'Memory could not be trimmed.');
      toast(memoryState.message);
    } catch (_) { memoryState.message = 'Memory could not be trimmed.'; toast(memoryState.message); }
    memoryState.trimming = false;
    memoryState.stats = null;
    await loadMemory(true);
  }
  async function purgeStandbyMemory() {
    if (memoryState.trimming || !window.aurora?.memoryPurgeStandby) return;
    const ok = await confirmClear('Deep clear memory cache?', 'This requests Windows’ documented file-cache flush, flushes modified pages, and purges both normal and low-priority standby lists. It does not delete files or close apps, but it may briefly reduce cache performance while Windows rebuilds memory. Do not use it during a game.', 'Deep clear memory');
    if (!ok) return;
    memoryState.trimming = true; render();
    try {
      const result = await window.aurora.memoryPurgeStandby();
      memoryState.message = result?.paused ? result.message : result?.message || 'Standby-memory request finished.';
      toast(memoryState.message);
    } catch (_) { memoryState.message = 'Standby memory could not be cleared.'; toast(memoryState.message); }
    memoryState.trimming = false;
    memoryState.stats = null;
    await loadMemory(true);
  }

  // ---- Home ----
  function hexPoints(radius) {
    return Array.from({ length: 6 }, (_, k) => { const angle = (-90 + 60 * k) * Math.PI / 180; return `${(radius * Math.cos(angle)).toFixed(2)},${(radius * Math.sin(angle)).toFixed(2)}`; }).join(' ');
  }
  function updateSummary() {
    const s = updateState || {};
    return { checking: 'Checking…', downloading: `Downloading ${s.percent || 0}%`, ready: 'Update ready', installing: 'Installing…', none: 'Up to date', dev: 'Dev build', error: 'Check failed' }[s.status] || 'Not checked yet';
  }
  function homeStats() {
    return [
      { id: 'update', icon: 'download', label: betaUpdates ? 'Updates (beta)' : 'Updates', value: updateSummary(), good: updateState?.status === 'ready' || updateState?.status === 'none' },
      { id: 'admin', icon: 'shield', label: 'Permissions', value: adminState === null ? 'Checking…' : adminState ? 'Administrator' : 'Standard', good: adminState === true },
      { id: 'health', icon: 'pulse', label: 'Last health check', value: healthSummary().value, good: healthSummary().good },
      { id: 'cleaned', icon: 'broom', label: 'Cleaned this session', value: cleanState.sessionFreed ? formatSize(cleanState.sessionFreed) : 'Nothing yet', good: cleanState.sessionFreed > 0 }
    ];
  }
  function refreshHomeTiles() {
    if (state.page !== 'home') return;
    homeStats().forEach(stat => {
      const tile = $(`#stat-${stat.id}`); if (!tile) return;
      tile.classList.toggle('good', stat.good);
      const value = tile.querySelector('strong'); if (value && value.textContent !== stat.value) value.textContent = stat.value;
      const label = tile.querySelector('small'); if (label && label.textContent !== stat.label) label.textContent = stat.label;
    });
  }
  function homePage() {
    const core = `<div class="core" id="core" aria-hidden="true"><div class="core-glow"></div><svg class="core-rings" viewBox="-100 -100 200 200"><g class="spin-a"><polygon class="ring-a" pathLength="1" points="${hexPoints(96)}"/>${hexPoints(96).split(' ').map(point => { const [x, y] = point.split(','); return `<circle cx="${x}" cy="${y}" r="2.4"/>`; }).join('')}</g><g class="spin-b"><polygon class="ring-b" pathLength="1" points="${hexPoints(78)}"/></g><g class="spin-c"><polygon class="ring-c" pathLength="1" points="${hexPoints(60)}"/></g></svg><div class="core-mark"><svg viewBox="0 0 32 32"><defs><linearGradient id="core-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--accent)"/><stop offset="1" style="stop-color:var(--accent-2)"/></linearGradient></defs><path d="M16 2.7 27.5 9v14L16 29.3 4.5 23V9L16 2.7Z" fill="url(#core-grad)"/><path d="m10 21V11l12 10V11" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>`;
    const stats = homeStats().map(stat => `<div class="stat ${stat.good ? 'good' : ''}" id="stat-${stat.id}"><span class="stat-icon">${icon(stat.icon)}</span><div><small>${stat.label}</small><strong>${escape(stat.value)}</strong></div></div>`).join('');
    const news = changelogEntries(appVersion).slice(0, 3).map(item => `<div class="whats-new-item"><span class="changelog-check">${icon('check')}</span><span>${escape(item)}</span></div>`).join('');
    return `<section class="hero" id="hero"><div class="hero-copy"><h1>Check Windows. Clear the junk.</h1><p>Scan your PC for problems, then clean up what Windows leaves behind. Nothing changes until you say so.</p><div class="row"><button class="button big" data-page="health">Check my PC <span class="nav-icon">${icon('pulse')}</span></button><button class="button secondary big" data-page="clean">Clean my PC <span class="nav-icon">${icon('broom')}</span></button></div></div>${core}</section>
      <section class="stat-grid">${stats}</section>
      <section class="home-split"><article class="card"><div class="row space-between"><h2>What’s new</h2><span class="badge purple">Nexus ${escape(appVersion)}</span></div><p class="small-copy">The latest changes in this version.</p><div class="whats-new-list">${news}</div><button class="button secondary" id="home-changelog">View full changelog</button></article>
      <article class="card"><h2>Built to be safe</h2><div class="safe-list"><div class="safe-item"><span class="nav-icon">${icon('shield')}</span><div><strong>Cleaning stays in junk folders</strong><span>Only fixed Windows temp and cache locations are touched. Your files are not.</span></div></div><div class="safe-item"><span class="nav-icon">${icon('history')}</span><div><strong>Game changes are backed up</strong><span>Settings are saved first, so you can always restore them.</span></div></div><div class="safe-item"><span class="nav-icon">${icon('lock')}</span><div><strong>Private by design</strong><span>Nexus works on your PC and goes online only to check for updates.</span></div></div></div></article></section>`;
  }

  function navigate(page) {
    if (!(page in pageTitles)) return;
    if (mouseRunning) stopMouse(false);
    cancelAnimationFrame(controllerFrame);
    pressedKeys.clear();
    state.page = page;
    save();
    $('#navigation')?.style.setProperty('--i', String(Math.max(0, navOrder.indexOf(page))));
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
    return heading('FPS Game Profiles', 'Find installed games and apply a safe, reversible performance profile with one click.', `<button class="button" id="scan-games" ${gameScanBusy ? 'disabled' : ''}>${gameScanBusy ? 'Scanning…' : 'Scan games'} <span class="nav-icon">${icon('arrow')}</span></button>`) + notice('Nexus reads launcher manifests and Windows game entries. It lists games only, never every executable. Optimize is enabled only when Nexus has a verified profile for that game; a backup is created before every change.') + `<section class="game-list">${content}</section>`;
  }
  function historyPage() {
    const action = state.history.length ? `<div class="row"><button class="button secondary" id="export-history"><span class="nav-icon">${icon('download')}</span>Export JSON</button><button class="button secondary" id="clear-history">Clear history</button></div>` : '';
    return heading('Test history', 'Review your real pointer-event tests. Saved only on this computer.', action) +
      (state.history.length ? `<article class="card table-wrap"><table><thead><tr><th>Date</th><th>Test</th><th>Event rate</th><th>Average interval</th><th>Samples</th></tr></thead><tbody>${state.history.map(entry => `<tr><td>${escape(new Date(entry.date).toLocaleString())}</td><td>Mouse · ${entry.duration}s</td><td>${entry.rate.toFixed(1)} events/s</td><td>${entry.mean.toFixed(2)} ms</td><td>${entry.samples}</td></tr>`).join('')}</tbody></table></article>${notice('Event rate is an estimate of what this application received, not your USB polling setting. Results from different test methods are not directly comparable.')}` : `<article class="card">${empty('history', 'No tests saved yet', 'Run a mouse test and move inside the test area. A completed test with enough samples saves automatically.')}<div style="text-align:center;padding-bottom:15px"><button class="button" data-page="mouse">Run a mouse test</button></div></article>`);
  }

  function profilesPage() {
    return heading('Profiles', 'Save your favorite app preferences and switch between them.') +
      notice('Profiles store theme, animation, test duration, and the visualizer dead zone. They do not change device polling rates or game settings.') +
      `<article class="card"><h2>Save current preferences</h2><p class="small-copy">Give this setup a name, like Quiet mode or Evening gaming.</p><form class="profile-form" id="profile-form"><input type="text" id="profile-name" maxlength="40" required placeholder="Profile name" aria-label="Profile name"><button class="button" type="submit"><span class="nav-icon">${icon('plus')}</span>Save profile</button></form></article>
      <section class="profile-list">${state.profiles.length ? state.profiles.map(profile => `<article class="card profile-card"><span class="tool-icon" style="margin:0;width:38px;height:38px">${icon('profiles')}</span><div><h3>${escape(profile.name)}</h3><p>${profile.settings.dark ? 'Dark' : 'Light'} theme · ${profile.duration}s mouse test</p></div><button class="button secondary" data-apply-profile="${escape(profile.id)}">Apply</button><button class="icon-button" aria-label="Delete ${escape(profile.name)} profile" data-delete-profile="${escape(profile.id)}"><span class="nav-icon">${icon('trash')}</span></button></article>`).join('') : `<article class="card">${empty('profiles', 'Your profiles will appear here', 'Change a few settings, then save them with a name.')}</article>`}</section>`;
  }

  function settingsPage() {
    const s = state.settings;
    return heading('Settings', 'Simple controls. Changes are saved automatically.') +
      `<div class="settings-width"><section class="card settings-card"><h2><span class="sec-icon">${icon('sun')}</span>Appearance</h2><div class="setting-row static"><span><strong>Nexus theme</strong><small>Locked monochrome branding inspired by the Nexus logo: black, white, silver, and gray.</small></span><span class="badge neutral">Monochrome</span></div>${toggle('animations', 'Animations', 'Smooth transitions and the moving background. Off makes everything instant.', s.animations)}</section>
      <section class="card settings-card"><h2><span class="sec-icon">${icon('settings')}</span>General</h2>${toggle('rememberWindowBounds', 'Remember window size and position', 'Reopen Nexus with the same window size and position next time.', generalPreferences.rememberWindowBounds)}${toggle('showNotifications', 'Show notifications', 'Allow Nexus messages and update notices to appear inside the app.', generalPreferences.showNotifications)}${toggle('openLastPage', 'Open Nexus on the last page', 'Return to the page you were viewing when Nexus was last closed.', generalPreferences.openLastPage)}${toggle('pauseBackgroundWhileGaming', 'Pause background work while gaming', 'Pause automatic update checks while a game is running. Nexus still shows the game status badge.', generalPreferences.pauseBackgroundWhileGaming)}<div class="setting-row static"><span><strong>Reset all preferences</strong><small>Restore Nexus settings, startup behavior, and General options to their original defaults. Your source files and Windows files are not affected.</small></span><button class="button secondary small" id="reset-all-preferences">Reset</button></div></section>
      <section class="card settings-card"><h2><span class="sec-icon">${icon('download')}</span>Updates</h2>${toggle('automaticUpdateChecks', 'Check for updates automatically', 'Off by default. When enabled, Nexus checks for its own updates in the background. You can always check manually.', automaticUpdateChecks)}${toggle('betaUpdates', 'Beta updates', 'Get new versions first, while they are still being tested. Beta versions can have bugs. Turn this off any time to go back to normal releases.', betaUpdates)}<div class="setting-row static"><span><strong>Update channel</strong><small>${betaUpdates ? 'You get beta versions first, then the normal releases.' : 'You get versions after they have been tested in beta.'}</small></span><span class="badge ${betaUpdates ? 'purple' : 'neutral'}">${betaUpdates ? 'Beta' : 'Stable'}</span></div><div class="row" style="margin-top:16px"><button class="button secondary" id="settings-check-updates">Check for updates</button></div></section>
      <section class="card settings-card"><h2><span class="sec-icon">${icon('power')}</span>Startup behavior</h2>${toggle('startWithWindows', 'Start Nexus with Windows', 'Open Nexus when you sign in to Windows. This creates a normal Windows startup entry.', startupPreferences.startWithWindows)}${toggle('startMinimized', 'Start minimized to the system tray', 'When Nexus starts with Windows, keep the main window hidden and place Nexus in the system tray.', startupPreferences.startMinimized)}${toggle('openAutomatically', 'Open Nexus automatically on startup', 'Show the main Nexus window after a Windows startup launch. Turn this off to stay quietly in the tray.', startupPreferences.openAutomatically)}${toggle('closeToTray', 'Close Nexus to the system tray', 'When enabled, clicking the X hides Nexus in the tray instead of fully exiting. Use Exit Nexus from the tray menu to quit.', startupPreferences.closeToTray)}</section>
      <section class="card settings-card"><h2><span class="sec-icon">${icon('shield')}</span>Gaming and safety</h2>${toggle('gameGuard', 'Game awareness', 'When a game is running, Nexus asks before scans, cleaning and app updates, and does not check for updates in the background. It never touches the game.', gameGuardOn)}<div class="setting-row static"><span><strong>Right now</strong><small>${!gameGuardOn ? 'Game awareness is off.' : gameInfo.running ? `A game seems to be running: ${escape(gameLabel())}.` : 'No game detected.'}</small></span><button class="button secondary small" id="game-check" ${gameGuardOn ? '' : 'disabled'}>Check now</button></div><div class="safe-list settings-safe"><div class="safe-item"><span class="nav-icon">${icon('lock')}</span><div><strong>Safe by design</strong><span>Nexus never injects code into other programs, reads their memory, or installs drivers. It has no overlay and does not hook your keyboard or mouse.</span></div></div><div class="safe-item"><span class="nav-icon">${icon('power')}</span><div><strong>Stays out of the way</strong><span>Nexus starts with Windows only when you enable that option. It only goes online to check for its own updates, and to use winget if you choose App updates.</span></div></div><div class="safe-item"><span class="nav-icon">${icon('info')}</span><div><strong>An honest note</strong><span>No program can promise that every anti-cheat will always accept it. If a game warns you about Nexus, close Nexus before you play.</span></div></div></div></section>
      <section class="card settings-card"><h2><span class="sec-icon">${icon('info')}</span>About Nexus</h2><p class="small-copy">Version ${escape(appVersion)} · Game profiles and PC cleaning for Windows 10 and 11.<br>Nexus runs on your PC and goes online only to check for updates.</p><div class="row" style="margin-top:20px"><button class="button secondary" id="reset-settings">Restore default settings</button><button class="button secondary" id="report-bug">Report a bug</button></div></section></div>`;
  }

  function render() {
    const pages = { home: homePage, overview: overviewPage, overlay: overlayPage, health: healthPage, apps: appsPage, startup: startupPage, clean: cleanPage, memory: memoryPage, games: gamesPage, mouse: mousePage, keyboard: keyboardPage, controller: controllerPage, devices: devicesPage, tuning: tuningPage, history: historyPage, profiles: profilesPage, settings: settingsPage };
    const page = $('#page');
    const pageChanged = state.page !== renderedPage;
    renderedPage = state.page;
    page.innerHTML = pages[state.page]();
    if (pageChanged) {
      page.classList.remove('enter');
      void page.offsetWidth;
      page.classList.add('enter');
      clearTimeout(enterTimer);
      enterTimer = setTimeout(() => page.classList.remove('enter'), 1100);
    }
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
    if (state.page === 'clean' && !cleanState.scan && !cleanState.scanning && !cleanState.pending && !cleanState.message) scanClean(true);
    if (state.page === 'games' && !gameScanBusy && !games.length && !gameScanMessage) scanGames();
    fillIcons();
    if (state.page === 'clean') cleanEffects();
    if (state.page === 'health') { healthEffects(); loadHealthDefs(); }
    if (state.page === 'memory' && !memoryState.loading) loadMemory();
    if (state.page === 'overview' && !overviewState.loading) loadOverview();
    if (state.page === 'overlay') loadOverlayState();
    syncOverviewLive();
    if (state.page === 'startup') { startupEffects(); loadStartup(false); }
    if (state.page === 'apps') { appsEffects(); if (appsState.ready && appsState.consent && !appsState.checked && !appsState.loading && !appsState.pending) checkApps(false, false, true); }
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
        if (!(await allowHeavy('Installing the update and restarting Nexus'))) return;
        updateState = { ...updateState, status: 'installing' };
        renderUpdateDialog();
        try {
          await window.aurora?.installUpdate?.();
        } catch (_) {
          updateState = { status: 'error' };
          renderUpdateDialog();
        }
      } else if (updateState.status !== 'downloading') {
        if (!(await allowHeavy('Checking for and downloading an update'))) return;
        updateState = { status: 'checking' };
        renderUpdateDialog();
        const result = await window.aurora?.checkForUpdate?.();
        if (result) {
          updateState = result; renderUpdateDialog();
          if (result.status === 'none') toast('Nexus is up to date.');
          else if (result.status === 'error') toast('Could not check for updates. Try again later.');
          else if (result.status === 'dev') toast('Update checks run in the installed app.');
          else if (result.status === 'downloading' || result.status === 'ready') toast(`Update ${result.version || ''} found.`.replace('  ', ' '));
        } else { updateState = { status: 'idle' }; renderUpdateDialog(); }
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
    if (button.id === 'game-check') { refreshGame(true).then(() => { if (state.page === 'settings') render(); toast(gameInfo.running ? `A game seems to be running: ${gameLabel()}.` : 'No game detected.'); }); return; }
    if (button.id === 'settings-check-updates') { $('#update-button')?.click(); return; }
    if (button.id === 'run-health') { runHealth(); return; }
    if (button.id === 'refresh-memory') { loadMemory(true); return; }
    if (button.id === 'refresh-overview') { loadOverview(true); return; }
    if (button.id === 'start-overlay') { setOverlay(true); return; }
    if (button.id === 'stop-overlay') { setOverlay(false); return; }
    if (button.id === 'move-overlay') { setOverlayMoving(true); return; }
    if (button.id === 'finish-overlay-move') { setOverlayMoving(false); return; }
    if (button.id === 'default-overlay-position') { window.aurora?.overlayDefaultPosition?.(); toast('Overlay moved to its default position.'); return; }
    if (button.id === 'trim-memory') { trimMemory(); return; }
    if (button.id === 'purge-standby-memory') { purgeStandbyMemory(); return; }
    if (button.id === 'scan-startup') { loadStartup(true); return; }
    if (button.id === 'apps-accept') { checkApps(true, true); return; }
    if (button.id === 'apps-check') { checkApps(false, true); return; }
    if (button.id === 'apps-update-all') { updateAllApps(); return; }
    if (button.id === 'apps-stop') { appsState.batch.stop = true; button.disabled = true; toast('Stopping after the current update.'); return; }
    if (button.dataset.appUpdate) { const id = button.dataset.appUpdate; if (await allowHeavy('Updating this app')) updateApp(id); return; }
    if (button.dataset.healthOpen) { window.aurora?.healthOpen?.(button.dataset.healthOpen); return; }
    if (button.id === 'scan-clean') { scanClean(); return; }
    if (button.id === 'run-clean') { runClean(); return; }
    if (button.id === 'clean-all' && cleanState.scan) {
      const items = selectableItems();
      cleanState.selected = items.every(item => cleanState.selected.has(item.id)) ? new Set() : new Set(items.map(item => item.id));
      cleanState.done = false; render(); return;
    }
    if (button.dataset.accent) return;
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
    if (button.id === 'reset-settings') {
      state.settings = { ...defaults }; applyAppearance();
      const persisted = save(); render();
      if (persisted) toast('Default settings restored.');
    }
    if (button.id === 'report-bug') {
      const opened = await window.aurora?.reportBug?.();
      toast(opened ? 'Bug report form opened in your browser.' : 'Could not open the bug report form.');
      return;
    }
    if (button.id === 'reset-all-preferences') {
      const ok = await confirmClear('Reset all preferences?', 'This restores Nexus settings, startup behavior, General options, and local app preferences to their defaults. It does not delete your files or change Windows.', 'Reset');
      if (!ok) return;
      const result = await window.aurora?.resetAllPreferences?.();
      if (!result?.ok) { toast('Could not reset preferences.'); return; }
      state.settings = { ...defaults };
      generalPreferences = { rememberWindowBounds: false, showNotifications: true, openLastPage: false, pauseBackgroundWhileGaming: true };
      startupPreferences = { startWithWindows: false, startMinimized: false, openAutomatically: true, closeToTray: false };
      betaUpdates = false; automaticUpdateChecks = false; gameGuardOn = true;
      try { localStorage.removeItem(storageKey); } catch (_) { /* Optional local reset. */ }
      applyAppearance(); render(); toast('All Nexus preferences were reset.');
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

  let heroPointerFrame = 0, heroPointerEvent = null;
  document.addEventListener('pointermove', event => {
    if (document.body.classList.contains('no-motion')) return;
    heroPointerEvent = event;
    if (heroPointerFrame) return;
    heroPointerFrame = requestAnimationFrame(() => {
      heroPointerFrame = 0;
      const hero = $('#hero'), core = $('#core'), pointer = heroPointerEvent;
      if (!hero || !core || !pointer) return;
      const box = hero.getBoundingClientRect();
      const inside = pointer.clientX >= box.left && pointer.clientX <= box.right && pointer.clientY >= box.top && pointer.clientY <= box.bottom;
      const x = inside ? ((pointer.clientX - box.left) / box.width) * 2 - 1 : 0;
      const y = inside ? ((pointer.clientY - box.top) / box.height) * 2 - 1 : 0;
      core.style.setProperty('--px', x.toFixed(3)); core.style.setProperty('--py', y.toFixed(3));
    });
  }, { passive: true });
  // ---- Slim overlay scrollbar that matches the app (the native one is hidden) ----
  (() => {
    const host = $('.workspace'), track = $('#nx-scroll'), thumb = $('#nx-thumb');
    if (!host || !track || !thumb) return;
    let hideTimer = 0, drag = null;
    const update = () => {
      const range = host.scrollHeight - host.clientHeight;
      if (range <= 1) { track.classList.add('hidden'); return; }
      track.classList.remove('hidden');
      const length = Math.max(40, Math.round(track.clientHeight * (host.clientHeight / host.scrollHeight)));
      const room = Math.max(0, track.clientHeight - length);
      thumb.style.height = `${length}px`;
      thumb.style.transform = `translateY(${(room * (host.scrollTop / range)).toFixed(1)}px)`;
    };
    const flash = () => {
      track.classList.add('active');
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => track.classList.remove('active'), 900);
    };
    host.addEventListener('scroll', () => { update(); flash(); }, { passive: true });
    window.addEventListener('resize', update);
    if (window.ResizeObserver) { const observer = new ResizeObserver(update); observer.observe(host); const page = $('#page'); if (page) observer.observe(page); }
    track.addEventListener('wheel', event => { host.scrollBy({ top: event.deltaY }); }, { passive: true });
    thumb.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      try { thumb.setPointerCapture(event.pointerId); } catch (_) { /* Still works without capture. */ }
      drag = { y: event.clientY, top: host.scrollTop };
      track.classList.add('dragging');
    });
    thumb.addEventListener('pointermove', event => {
      if (!drag) return;
      const range = host.scrollHeight - host.clientHeight;
      const room = Math.max(1, track.clientHeight - thumb.offsetHeight);
      host.scrollTop = drag.top + (event.clientY - drag.y) * (range / room);
    });
    const endDrag = event => {
      if (!drag) return;
      drag = null;
      track.classList.remove('dragging');
      try { thumb.releasePointerCapture(event.pointerId); } catch (_) { /* Nothing to release. */ }
      flash();
    };
    thumb.addEventListener('pointerup', endDrag);
    thumb.addEventListener('pointercancel', endDrag);
    track.addEventListener('pointerdown', event => {
      if (event.target === thumb || event.button !== 0) return;
      const box = thumb.getBoundingClientRect();
      host.scrollBy({ top: (event.clientY < box.top ? -1 : 1) * host.clientHeight * 0.85, behavior: document.body.classList.contains('no-motion') ? 'auto' : 'smooth' });
    });
    update();
  })();
  // Hover glow that follows the pointer (it only sets two CSS variables on the hovered element)
  const SPOT_TARGETS = '.card,.stat,.tile,.check-row,.startup-row,.app-row,.nav-button';
  let spotFrame = 0;
  let spotEvent = null;
  document.addEventListener('pointermove', event => {
    if (document.body.classList.contains('no-motion')) return;
    spotEvent = event;
    if (spotFrame) return;
    spotFrame = requestAnimationFrame(() => {
      spotFrame = 0;
      const target = spotEvent && spotEvent.target && spotEvent.target.closest ? spotEvent.target.closest(SPOT_TARGETS) : null;
      if (!target) return;
      const box = target.getBoundingClientRect();
      target.style.setProperty('--mx', `${Math.round(spotEvent.clientX - box.left)}px`);
      target.style.setProperty('--my', `${Math.round(spotEvent.clientY - box.top)}px`);
    });
  }, { passive: true });
  document.addEventListener('pointerdown', ripple, { passive: true });

  $('#window-drag-area')?.addEventListener('dblclick', () => $('#window-maximize')?.click());

  document.addEventListener('change', event => {
    const element = event.target;
    const id = element.id;
    if (id in defaults && element.type === 'checkbox') {
      state.settings[id] = element.checked;
      $(`#${id}-state`).textContent = element.checked ? 'On' : 'Off';
      applyAppearance(); save();
    }
    if (id === 'automaticUpdateChecks' && element.type === 'checkbox') {
      const wanted = element.checked;
      element.disabled = true;
      Promise.resolve(window.aurora?.setAutomaticUpdateChecks?.(wanted)).then(result => {
        if (result && result.ok) { automaticUpdateChecks = result.automatic === true; toast(automaticUpdateChecks ? 'Automatic update checks are on.' : 'Automatic update checks are off.'); }
        else { automaticUpdateChecks = !wanted; toast('Could not save that setting.'); }
      }).catch(() => { automaticUpdateChecks = !wanted; toast('Could not save that setting.'); }).finally(() => { if (state.page === 'settings') render(); });
      return;
    }
    if (id === 'gameGuard' && element.type === 'checkbox') {
      gameGuardOn = element.checked;
      Promise.resolve(window.aurora?.setGameGuard?.(gameGuardOn)).catch(() => {});
      if (!gameGuardOn) { gameInfo = { running: false, games: [], antiCheat: false, checkedAt: Date.now() }; applyGameState(); render(); } else refreshGame(true).then(() => { if (state.page === 'settings') render(); });
      return;
    }
    if (id.startsWith('overlay-') && element.type === 'checkbox') {
      const key = id.slice('overlay-'.length);
      if (key in overlayState.settings) {
        overlayState.settings = { ...overlayState.settings, [key]: element.checked };
        Promise.resolve(window.aurora?.setOverlaySettings?.(overlayState.settings)).then(result => { if (result) overlayState.settings = { ...overlayState.settings, ...result }; }).catch(() => toast('Could not save the overlay metric setting.')).finally(() => { if (state.page === 'overlay') render(); });
      }
      return;
    }
    if (id === 'betaUpdates' && element.type === 'checkbox') {
      const wanted = element.checked;
      element.disabled = true;
      Promise.resolve(window.aurora?.setBetaUpdates?.(wanted)).then(result => {
        if (result && result.ok) {
          betaUpdates = result.beta;
          toast(result.beta ? 'Beta updates are on. Checking for new versions…' : (result.pending ? 'Beta updates are off. An update that was already found will still install.' : 'Beta updates are off.'));
        } else { betaUpdates = !wanted; toast('Could not save that setting.'); }
      }).catch(() => { betaUpdates = !wanted; toast('Could not save that setting.'); }).finally(() => { if (state.page === 'settings') render(); refreshHomeTiles(); });
      return;
    }
    if (['startWithWindows', 'startMinimized', 'openAutomatically', 'closeToTray'].includes(id) && element.type === 'checkbox') {
      const wanted = element.checked;
      const previous = { ...startupPreferences };
      startupPreferences = { ...startupPreferences, [id]: wanted };
      element.disabled = true;
      Promise.resolve(window.aurora?.setStartupPreferences?.(startupPreferences)).then(result => {
        if (result && result.ok) {
          startupPreferences = { startWithWindows: result.startWithWindows === true, startMinimized: result.startMinimized === true, openAutomatically: result.openAutomatically !== false, closeToTray: result.closeToTray === true };
          toast('Startup behavior saved.');
        } else { startupPreferences = previous; toast('Could not save that setting.'); }
      }).catch(() => { startupPreferences = previous; toast('Could not save that setting.'); }).finally(() => { if (state.page === 'settings') render(); });
      return;
    }
    if (['rememberWindowBounds', 'showNotifications', 'openLastPage', 'pauseBackgroundWhileGaming'].includes(id) && element.type === 'checkbox') {
      const wanted = element.checked;
      const previous = { ...generalPreferences };
      generalPreferences = { ...generalPreferences, [id]: wanted };
      element.disabled = true;
      Promise.resolve(window.aurora?.setGeneralPreferences?.(generalPreferences)).then(result => {
        if (result && result.ok) {
          generalPreferences = { rememberWindowBounds: result.rememberWindowBounds === true, showNotifications: result.showNotifications !== false, openLastPage: result.openLastPage === true, pauseBackgroundWhileGaming: result.pauseBackgroundWhileGaming !== false };
          if (id === 'showNotifications' && !generalPreferences.showNotifications) return;
          toast('General setting saved.');
        } else { generalPreferences = previous; toast('Could not save that setting.'); }
      }).catch(() => { generalPreferences = previous; toast('Could not save that setting.'); }).finally(() => { if (state.page === 'settings') render(); });
      return;
    }
    if (element.dataset && element.dataset.startup) {
      const entry = startupState.entries.find(item => item.id === element.dataset.startup);
      if (entry) changeStartup(entry, element.checked); else render();
      return;
    }
    if (element.dataset && element.dataset.clean) {
      if (element.checked) cleanState.selected.add(element.dataset.clean); else cleanState.selected.delete(element.dataset.clean);
      cleanState.done = false; render(); return;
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
    if (event.target.id === 'deadzone') {
      state.deadzone = Number(event.target.value); $('#deadzone-value').textContent = `${state.deadzone}%`; save();
    }
    if (event.target.id === 'overlay-opacity') {
      const percent = Math.max(45, Math.min(100, Number(event.target.value) || 92));
      overlayState.opacity = percent / 100;
      const output = $('#overlay-opacity-value'); if (output) output.textContent = `${percent}%`;
      window.aurora?.setOverlayOpacity?.(overlayState.opacity).catch?.(() => {});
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
  window.addEventListener('error', event => { console.error('Nexus renderer error:', event.error || event.message); });
  applyAppearance();
  fillIcons();
  render();
  } catch (error) {
    console.error('Nexus renderer startup failed:', error);
    const page = document.querySelector('#page');
    if (page) {
      const message = String(error && error.stack || error && error.message || error).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      page.innerHTML = `<section class="card"><h1>Nexus could not start the interface</h1><p>Renderer error: ${message}</p></section>`;
    }
  }

})();
