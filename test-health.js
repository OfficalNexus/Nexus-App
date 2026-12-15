// Run with: node test-health.js   (works on any OS; it tests the decisions, not Windows itself)
const assert = require('assert');
const health = require('./health');
const e = health.evaluate;
const GB = 1024 ** 3;
const NOW = Date.parse('2026-12-03T12:00:00Z');
const daysAgo = n => new Date(NOW - n * 86400000).toISOString();
const is = (r, status) => assert.strictEqual(r.status, status, `expected ${status}, got ${r.status}: ${r.summary}`);

(async () => {
  // Disk space
  is(e.evalDiskSpace([{ name: 'C:', size: 500 * GB, free: 200 * GB }]), 'ok');
  is(e.evalDiskSpace([{ name: 'C:', size: 500 * GB, free: 60 * GB }]), 'ok');
  is(e.evalDiskSpace([{ name: 'C:', size: 500 * GB, free: 40 * GB }]), 'warn');
  is(e.evalDiskSpace([{ name: 'C:', size: 500 * GB, free: 12 * GB }]), 'warn');
  is(e.evalDiskSpace([{ name: 'C:', size: 4000 * GB, free: 300 * GB }]), 'ok');
  is(e.evalDiskSpace([{ name: 'C:', size: 500 * GB, free: 3 * GB }]), 'bad');
  is(e.evalDiskSpace([{ name: 'C:', size: 500 * GB, free: 200 * GB }, { name: 'D:', size: 1000 * GB, free: 20 * GB }]), 'warn'); // D: has 20 GB left of 1000 GB (2%)
  assert.ok(/^D:/.test(e.evalDiskSpace([{ name: 'C:', size: 500 * GB, free: 200 * GB }, { name: 'D:', size: 1000 * GB, free: 20 * GB }]).summary), 'the problem drive is the one named');
  is(e.evalDiskSpace([]), 'unknown');
  assert.ok(e.evalDiskSpace([{ name: 'C:', size: 500 * GB, free: 3 * GB }]).action.page === 'clean');

  // Drive health
  is(e.evalDiskHealth([{ name: 'Samsung SSD', health: 'Healthy' }]), 'ok');
  is(e.evalDiskHealth([{ name: 'A', health: 'Healthy' }, { name: 'B', health: 'Warning' }]), 'warn');
  is(e.evalDiskHealth([{ name: 'A', health: 'Healthy' }, { name: 'B', health: 'Unhealthy' }]), 'bad');
  is(e.evalDiskHealth([{ name: 'A', health: 'Unknown' }]), 'unknown');
  is(e.evalDiskHealth([{ name: 'A', health: 'Healthy' }, { name: 'USB', health: 'Unknown' }]), 'ok');
  is(e.evalDiskHealth([]), 'unknown');

  // Restart
  is(e.evalRestart({ servicing: false, windowsUpdate: false, fileRename: false }), 'ok');
  is(e.evalRestart({ servicing: true }), 'warn');
  is(e.evalRestart({ windowsUpdate: true }), 'warn');
  is(e.evalRestart({ fileRename: true }), 'info');

  // Windows Update
  is(e.evalUpdates([{ date: daysAgo(10), result: 2, title: 'Cumulative Update' }], NOW), 'ok');
  is(e.evalUpdates([{ date: daysAgo(60), result: 2, title: 'Cumulative Update' }], NOW), 'warn');
  is(e.evalUpdates([{ date: daysAgo(200), result: 2, title: 'Cumulative Update' }], NOW), 'bad');
  is(e.evalUpdates([{ date: daysAgo(1), result: 2, title: 'Security Intelligence Update for Microsoft Defender Antivirus - KB2267602' }, { date: daysAgo(100), result: 2, title: 'Cumulative Update' }], NOW), 'warn');
  assert.ok(/100 days ago/.test(e.evalUpdates([{ date: daysAgo(1), result: 2, title: 'Definition KB2267602' }, { date: daysAgo(100), result: 2, title: 'Cumulative Update' }], NOW).summary), 'Defender definitions must not count');
  is(e.evalUpdates([{ date: daysAgo(3), result: 4, title: 'Feature update' }, { date: daysAgo(10), result: 2, title: 'Cumulative Update' }], NOW), 'warn');
  is(e.evalUpdates([{ date: daysAgo(3), result: 2, title: 'Cumulative Update' }, { date: daysAgo(5), result: 4, title: 'Feature update' }], NOW), 'ok');
  is(e.evalUpdates([], NOW), 'info');
  is(e.evalUpdates([{ date: daysAgo(3), result: 4, title: 'x' }], NOW), 'warn');
  is(e.evalUpdates({ date: daysAgo(2), result: 2, title: 'single object' }, NOW), 'ok');

  // Antivirus
  is(e.evalSecurity({ products: ['Windows Defender'], defender: { service: true, realTime: true, sigAge: 0, mode: 'Normal' } }), 'ok');
  is(e.evalSecurity({ products: ['Windows Defender'], defender: { service: true, realTime: true, sigAge: 9, mode: 'Normal' } }), 'warn');
  is(e.evalSecurity({ products: ['Windows Defender'], defender: { service: true, realTime: true, sigAge: 45, mode: 'Normal' } }), 'bad');
  is(e.evalSecurity({ products: ['Windows Defender'], defender: { service: true, realTime: false, sigAge: 0, mode: 'Normal' } }), 'bad');
  is(e.evalSecurity({ products: ['Windows Defender', 'Bitdefender Antivirus'], defender: { service: true, realTime: false, sigAge: 0, mode: 'Passive Mode' } }), 'info');
  is(e.evalSecurity({ products: ['Bitdefender Antivirus'], defender: null }), 'info');
  is(e.evalSecurity({ products: ['Windows Defender'], defender: null }), 'info');
  is(e.evalSecurity({ products: [], defender: null }), 'unknown');
  assert.ok(/Bitdefender/.test(e.evalSecurity({ products: ['Bitdefender Antivirus'], defender: null }).summary));

  // Firewall
  is(e.evalFirewall([{ name: 'Domain', enabled: true }, { name: 'Private', enabled: true }, { name: 'Public', enabled: true }]), 'ok');
  is(e.evalFirewall([{ name: 'Domain', enabled: true }, { name: 'Private', enabled: true }, { name: 'Public', enabled: false }]), 'warn');
  is(e.evalFirewall([{ name: 'Domain', enabled: false }, { name: 'Private', enabled: false }, { name: 'Public', enabled: false }]), 'bad');
  is(e.evalFirewall([]), 'unknown');

  // System files
  is(e.evalSystemFiles('Healthy', true), 'ok');
  is(e.evalSystemFiles('Repairable', true), 'bad');
  is(e.evalSystemFiles('NonRepairable', true), 'bad');
  is(e.evalSystemFiles('', false), 'unknown');
  is(e.evalSystemFiles('Something else', true), 'unknown');

  // Drivers
  is(e.evalDrivers([]), 'ok');
  is(e.evalDrivers([{ name: 'Disabled camera', code: 22 }]), 'ok');
  const drivers = e.evalDrivers([{ name: 'Unknown device', code: 28 }, { name: 'Wi-Fi', code: 43 }, { name: 'A', code: 10 }, { name: 'B', code: 10 }]);
  is(drivers, 'warn'); assert.ok(/4 devices/.test(drivers.summary) && /and 1 more/.test(drivers.detail));
  is(e.evalDrivers({ name: 'Single', code: 31 }), 'warn');

  // Stability
  is(e.evalStability({ crashes: 0, shutdowns: 0, disk: 0 }), 'ok');
  is(e.evalStability({ crashes: 0, shutdowns: 1, disk: 0 }), 'warn');
  is(e.evalStability({ crashes: 0, shutdowns: 3, disk: 0 }), 'bad');
  is(e.evalStability({ crashes: 1, shutdowns: 0, disk: 0 }), 'bad');
  is(e.evalStability({ crashes: 0, shutdowns: 0, disk: 2 }), 'warn');
  is(e.evalStability({ crashes: 0, shutdowns: 0, disk: 6 }), 'bad');

  // Startup, uptime, junk
  is(e.evalStartup(8), 'ok'); is(e.evalStartup(25), 'warn'); is(e.evalStartup('x'), 'unknown');
  is(e.evalUptime(3 * 86400), 'ok'); is(e.evalUptime(45 * 86400), 'warn'); is(e.evalUptime(NaN), 'unknown');
  is(e.evalJunk(100 * 1024 * 1024), 'ok'); is(e.evalJunk(3 * GB), 'warn'); is(e.evalJunk(undefined), 'unknown');
  assert.strictEqual(e.evalJunk(3 * GB).action.page, 'clean');

  // App updates
  is(e.evalAppUpdates({ consent: false }), 'info');
  assert.strictEqual(e.evalAppUpdates({ consent: false }).action.page, 'apps');
  is(e.evalAppUpdates({ consent: true, count: 0 }), 'ok');
  is(e.evalAppUpdates({ consent: true, count: 3 }), 'info');
  is(e.evalAppUpdates({ consent: true, count: 12 }), 'warn');
  is(e.evalAppUpdates({ consent: true, count: undefined }), 'unknown');
  assert.ok(/1 app has/.test(e.evalAppUpdates({ consent: true, count: 1 }).summary));

  for (const [name, body] of Object.entries(health.SCRIPTS)) assert.ok(!body.includes('"'), `the ${name} script has no double quotes`);

  // Plumbing
  const defs = health.definitions();
  assert.strictEqual(defs.length, 13);
  assert.strictEqual(new Set(defs.map(d => d.id)).size, 13, 'ids are unique');
  for (const target of Object.values(health.OPEN_TARGETS)) assert.ok(target.uri || target.exe);
  // Every "open" action used by a decision must be a known, fixed target.
  const actions = [e.evalDiskSpace([{ name: 'C:', size: 500 * GB, free: 3 * GB }]), e.evalUpdates([], NOW), e.evalSecurity({ products: [], defender: { service: true, realTime: false } }), e.evalFirewall([{ name: 'x', enabled: false }]), e.evalDrivers([{ name: 'a', code: 28 }])].map(r => r.action).filter(a => a && a.open);
  for (const a of actions) assert.ok(health.OPEN_TARGETS[a.open], `unknown open target ${a.open}`);
  assert.ok(actions.length >= 4);
  assert.strictEqual(e.evalStartup(30).action.page, 'startup', 'too many startup apps points to the Startup page');

  // run() on a non-Windows computer must finish quickly and honestly report "unknown" for every check.
  if (process.platform !== 'win32') {
    const events = [];
    const results = await health.run(update => events.push(update));
    assert.strictEqual(results.length, 13);
    assert.ok(results.every(r => r.status === 'unknown' && r.title && r.summary));
    assert.strictEqual(events.filter(x => x.state === 'running').length, 13);
    assert.strictEqual(events.filter(x => x.state === 'done').length, 13);
  }
  console.log('health tests passed');
})().catch(error => { console.error(error); process.exit(1); });
