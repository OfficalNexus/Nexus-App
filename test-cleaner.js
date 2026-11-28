// Run with: node test-cleaner.js  (works on any OS; uses a throwaway folder)
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cleaner = require('./cleaner');

(async () => {
  // --- isSafeRoot ---
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-clean-'));
  const fixture = path.join(base, 'a', 'Temp');
  process.env.USERPROFILE = path.join(base, 'user');
  for (const bad of ['', null, 'relative/dir', path.parse(base).root, path.join(path.parse(base).root, 'x'), process.env.USERPROFILE]) {
    assert.strictEqual(cleaner.isSafeRoot(bad), false, `should refuse ${bad}`);
  }
  assert.strictEqual(cleaner.isSafeRoot(fixture), true);

  // --- build fixture ---
  const outside = path.join(base, 'outside'); fs.mkdirSync(outside); fs.writeFileSync(path.join(outside, 'keep.txt'), 'important');
  fs.mkdirSync(path.join(fixture, 'sub', 'deep'), { recursive: true });
  fs.writeFileSync(path.join(fixture, 'one.tmp'), 'x'.repeat(100));
  fs.writeFileSync(path.join(fixture, 'sub', 'two.tmp'), 'x'.repeat(200));
  fs.writeFileSync(path.join(fixture, 'sub', 'deep', 'three.tmp'), 'x'.repeat(300));
  fs.writeFileSync(path.join(fixture, 'readonly.tmp'), 'x'.repeat(50)); fs.chmodSync(path.join(fixture, 'readonly.tmp'), 0o444);
  fs.symlinkSync(outside, path.join(fixture, 'link-to-outside'), 'dir');

  // --- dry run changes nothing ---
  let stats = cleaner._emptyStats();
  await cleaner._walk(fixture, stats, { dryRun: true });
  assert.strictEqual(stats.files, 4); assert.strictEqual(stats.bytes, 650);
  assert.ok(fs.existsSync(path.join(fixture, 'one.tmp')));

  // --- real delete ---
  stats = cleaner._emptyStats();
  await cleaner._walk(fixture, stats, { dryRun: false });
  assert.strictEqual(stats.files, 4); assert.strictEqual(stats.bytes, 650); assert.strictEqual(stats.skipped, 0);
  assert.deepStrictEqual(fs.readdirSync(fixture), [], 'root contents removed, root kept');
  assert.ok(fs.existsSync(fixture), 'root folder itself must remain');
  assert.strictEqual(fs.readFileSync(path.join(outside, 'keep.txt'), 'utf8'), 'important', 'symlink target must be untouched');

  // --- filter: only matching top-level files ---
  const pf = path.join(base, 'b', 'Prefetch'); fs.mkdirSync(path.join(pf, 'dir'), { recursive: true });
  fs.writeFileSync(path.join(pf, 'APP.EXE-1234.pf'), 'x'); fs.writeFileSync(path.join(pf, 'Layout.ini'), 'x'); fs.writeFileSync(path.join(pf, 'dir', 'x.pf'), 'x');
  stats = cleaner._emptyStats();
  await cleaner._walk(pf, stats, { dryRun: false, filter: /\.pf$/i });
  assert.deepStrictEqual(fs.readdirSync(pf).sort(), ['Layout.ini', 'dir']); assert.ok(fs.existsSync(path.join(pf, 'dir', 'x.pf')));

  // --- missing folder is not an error ---
  stats = cleaner._emptyStats();
  await cleaner._walk(path.join(base, 'does-not-exist'), stats, { dryRun: false });
  assert.deepStrictEqual(stats, { files: 0, bytes: 0, skipped: 0 });

  // --- category table ---
  process.env.SystemRoot = 'C:\\Windows'; process.env.LOCALAPPDATA = 'C:\\Users\\me\\AppData\\Local'; process.env.ProgramData = 'C:\\ProgramData';
  const ids = cleaner.categories().map(c => c.id);
  assert.deepStrictEqual(ids, ['temp-user', 'temp-windows', 'prefetch', 'thumbnails', 'windows-update', 'crash-reports', 'browser-cache', 'recycle-bin', 'dns-cache']);
  assert.ok(cleaner.categories().filter(c => c.adminOnly).map(c => c.id).includes('prefetch'));

  // --- non-Windows refuses to run ---
  if (process.platform !== 'win32') {
    assert.strictEqual((await cleaner.clean('temp-user')).ok, false);
    assert.strictEqual((await cleaner.scan()).supported, false);
  }
  assert.strictEqual((await cleaner.clean('../../etc')).ok, false);
  fs.rmSync(base, { recursive: true, force: true });
  console.log('cleaner tests passed');
})().catch(error => { console.error(error); process.exit(1); });
