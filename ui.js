window.UI = (() => {
  const paths = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 2v7M6 10h12"/>',
    keyboard: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M7 16h10"/>',
    controller: '<path d="M7 7h10c3 0 4 3 5 9 .4 3-2 4-4 2l-2-2H8l-2 2c-2 2-4.4 1-4-2 1-6 2-9 5-9zM6 10v5M3.5 12.5h5M16 11h.01M19 14h.01"/>',
    history: '<path d="M3 11a9 9 0 1 1 2 7M3 3v6h6M12 7v5l3 2"/>',
    profiles: '<rect x="5" y="7" width="15" height="14" rx="2"/><path d="M16 7V3H2v14h3M9 12h7M9 16h5"/>',
    settings: '<path d="M12 3.5 13.3 5.7c.6.1 1.2.3 1.8.6l2.5-.8 1.5 1.5-.8 2.5c.3.6.5 1.2.6 1.8l2.1 1.3v2.1l-2.1 1.3c-.1.6-.3 1.2-.6 1.8l.8 2.5-1.5 1.5-2.5-.8c-.6.3-1.2.5-1.8.6L12 21.5l-2.1-1.3c-.6-.1-1.2-.3-1.8-.6l-2.5.8-1.5-1.5.8-2.5c-.3-.6-.5-1.2-.6-1.8L2.2 13.5v-2.1l2.1-1.3c.1-.6.3-1.2.6-1.8l-.8-2.5 1.5-1.5 2.5.8c.6-.3 1.2-.5 1.8-.6z"/><circle cx="12" cy="14" r="2.5"/>',
    shield: '<path d="m12 2 8 3v6c0 6-8 11-8 11S4 17 4 11V5zM8 12l3 3 5-6"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.9-3M4 5v4h4M4 13a8 8 0 0 0 14.9 3M20 19v-4h-4"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
    computer: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    camera: '<path d="M4 8h4l1.5-2h5L16 8h4a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.5"/>',
    memory: '<rect x="4" y="6" width="16" height="12" rx="2"/><path d="M8 9v6M12 9v6M16 9v6M7 3v3M11 3v3M15 3v3M19 3v3M7 18v3M11 18v3M15 18v3M19 18v3"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    power: '<path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/>',
    pulse: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    alert: '<path d="M12 3 2.5 20h19z"/><path d="M12 10v4M12 17.2v.1"/>',
    xmark: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5L6 20"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    bug: '<rect x="7.5" y="8" width="9" height="12" rx="4.5"/><path d="M9.5 5.5 12 8l2.5-2.5M3 12h4.5M16.5 12H21M4.5 19l3.5-2.5M19.5 19 16 16.5M12 12v8"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
    broom: '<g transform="rotate(40 12 12)"><path d="M12 2.5v9.5"/><path d="M8.6 12h6.8v2.6H8.6z"/><path d="M8.6 14.6 6.8 21.5h10.4l-1.8-6.9"/><path d="M10.4 15.4l-.5 5.6M13.6 15.4l.5 5.6M12 15.4v5.6"/></g>',
    plus: '<path d="M12 5v14M5 12h14"/>'
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" overflow="visible" aria-hidden="true">${paths[name] || paths.info}</svg>`;
  const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const heading = (title, description, action = '') => `<header class="page-heading"><div><h1>${title}</h1><p>${description}</p></div>${action}</header>`;
  const toggle = (key, title, description, checked) => `<label class="setting-row" for="${key}"><span><strong>${title}</strong><small>${description}</small></span><span class="toggle-wrapper"><span class="toggle-state" id="${key}-state">${checked ? 'On' : 'Off'}</span><input id="${key}" type="checkbox" role="switch" ${checked ? 'checked' : ''}><span class="toggle-track" aria-hidden="true"></span></span></label>`;
  const notice = text => `<div class="notice"><span class="nav-icon">${icon('info')}</span><p>${text}</p></div>`;
  const empty = (symbol, title, description) => `<div class="empty-state"><span class="empty-icon">${icon(symbol)}</span><h3>${title}</h3><p>${description}</p></div>`;
  return { icon, escape, heading, toggle, notice, empty };
})();
