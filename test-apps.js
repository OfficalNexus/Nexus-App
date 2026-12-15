// Run with: node test-apps.js   (tests how Nexus reads winget's output and exit codes; no Windows needed)
const assert = require('assert');
const apps = require('./apps');

const ESC = '\x1b';
const english = [
  '\r   - \r   \\ \r   | \r   / \r',
  'Name                          Id                          Version      Available    Source',
  '-----------------------------------------------------------------------------------------------',
  'Git                           Git.Git                     2.43.0       2.44.0       winget',
  'Discord                       Discord.Discord             1.0.9031     1.0.9032     winget',
  'Visual Studio Code            Microsoft.VisualStudioCode  < 1.85.0     1.86.1       winget',
  'Mozilla Firefox (x64 en-US)   Mozilla.Firefox             > 121.0      122.0        winget',
  'Some Store App                9NBLGGH4NNS1                1.0.0.0      1.2.0.0      msstore',
  '4 upgrades available.',
  '',
  'The following packages have an upgrade available, but require explicit targeting for upgrade:',
  'Name                 Id                    Version   Available  Source',
  '-----------------------------------------------------------------------',
  'Hidden App           Vendor.Hidden         1.0       2.0        winget',
  '1 package(s) have pins that prevent upgrade.'
].join('\r\n');

let result = apps.parseUpgradeTable(english);
assert.strictEqual(result.foundTable, true);
assert.deepStrictEqual(result.entries.map(e => e.id), ['Git.Git', 'Discord.Discord', 'Microsoft.VisualStudioCode', 'Mozilla.Firefox', '9NBLGGH4NNS1'], 'second table and footer are ignored');
const code = result.entries.find(e => e.id === 'Microsoft.VisualStudioCode');
assert.strictEqual(code.name, 'Visual Studio Code', 'names with spaces stay whole');
assert.strictEqual(code.version, '1.85.0', 'the "<" marker is removed');
assert.strictEqual(result.entries.find(e => e.id === 'Mozilla.Firefox').version, '121.0', 'the ">" marker is removed');
assert.strictEqual(result.entries.find(e => e.id === 'Mozilla.Firefox').name, 'Mozilla Firefox (x64 en-US)');
assert.strictEqual(code.available, '1.86.1');
assert.strictEqual(code.source, 'winget');
assert.ok(result.entries.every(e => e.canUpdate), 'normal rows can be updated');

// Another Windows language (headers differ, the layout is the same)
const german = ['Name         ID               Version   Verfügbar   Quelle', '-----------------------------------------------------', 'Notepad++    Notepad++.Notepad++   8.6   8.6.2   winget'].join('\n');
assert.strictEqual(apps.parseUpgradeTable(german).entries.length, 1, 'works without English headers');
assert.strictEqual(apps.parseUpgradeTable(german).entries[0].id, 'Notepad++.Notepad++');

// Some winget builds collapse padding to single spaces; IDs and versions must still be detected.
const compact = ['Name Id Version Available Source', '---------------------------------', 'Google Chrome Google.Chrome 142.0.7444.175 143.0.7499.40 winget', 'PowerShell Microsoft.PowerShell 7.5.2 7.5.3 winget'].join('\n');
assert.deepStrictEqual(apps.parseUpgradeTable(compact).entries.map(e => e.id), ['Google.Chrome', 'Microsoft.PowerShell']);

const json = JSON.stringify({ Sources: [{ Packages: [
  { PackageIdentifier: 'Google.Chrome', PackageName: 'Google Chrome', InstalledVersion: '142.0.7444.175', AvailableVersion: '143.0.7499.40', Source: 'winget' },
  { PackageIdentifier: 'Microsoft.PowerShell', PackageName: 'PowerShell 7', PackageVersion: '7.5.2', AvailableVersion: '7.5.3', Source: 'winget' }
] }] });
assert.deepStrictEqual(apps.parseUpgradeJson(json).entries.map(e => e.id), ['Google.Chrome', 'Microsoft.PowerShell']);
assert.strictEqual(apps.parseUpgradeJson('winget status\nnot json').foundJson, false);

// Cut-off names and ids are shown but never updated
const cut = [
  'Name                     Id                          Version   Available   Source',
  '------------------------------------------------------------------------------------',
  'A Very Long Program Na…  Vendor.VeryLongProgramName  1.0       2.0         winget',
  'Another App              Vendor.VeryLongPackageNa…   1.0       2.0         winget',
  'Old Style App            ARP\\Machine\\X64\\Foo       1.0       2.0         winget',
  'Fine App                 Vendor.Fine                 1.0       2.0         winget'
].join('\n');
result = apps.parseUpgradeTable(cut);
assert.strictEqual(result.entries.length, 4);
assert.deepStrictEqual(result.entries.map(e => e.canUpdate), [false, false, false, true]);
assert.ok(/cut off/.test(result.entries[0].note) && /cut off/.test(result.entries[1].note));
assert.ok(!result.entries[2].canUpdate && result.entries[2].note.length > 0);

// A row with an empty Source cell must not hide the rows after it
const noSource = [
  'Name        Id            Version   Available   Source',
  '------------------------------------------------------',
  'First App   Vendor.First  1.0       2.0',
  'Second App  Vendor.Second  1.0       2.0         winget',
  '2 upgrades available.'
].join('\n');
result = apps.parseUpgradeTable(noSource);
assert.deepStrictEqual(result.entries.map(e => e.id), ['Vendor.First', 'Vendor.Second']);
assert.strictEqual(result.entries[0].source, '');

// Four-column tables, ANSI colour codes, duplicates, wide (CJK) names
const four = ['Name   Id    Version  Available', '-----------------------------------', `${ESC}[1mTool${ESC}[0m   Vendor.Tool   1.0   1.1`, 'ツール   Vendor.Tool   1.0   1.1', '日本語の名前   Vendor.Wide   3.0   3.1'].join('\n');
result = apps.parseUpgradeTable(four);
assert.deepStrictEqual(result.entries.map(e => e.id), ['Vendor.Tool', 'Vendor.Wide'], 'duplicates are dropped, wide names are fine');
assert.strictEqual(result.entries[0].name, 'Tool', 'colour codes are removed');

// No updates / no table
for (const text of ['', 'No installed package found matching input criteria.', '   \r\n  -  \r\n', 'Name  Id\n---\n']) {
  const none = apps.parseUpgradeTable(text);
  assert.strictEqual(none.entries.length, 0);
}
assert.strictEqual(apps.parseUpgradeTable('No installed package found matching input criteria.').foundTable, false);
assert.strictEqual(apps.parseUpgradeTable(undefined).entries.length, 0);

// Ids that are allowed to reach winget
for (const good of ['Git.Git', 'Microsoft.VisualStudioCode', '7zip.7zip', 'Notepad++.Notepad++', '9NBLGGH4NNS1', 'Valve.Steam']) assert.ok(apps.ID_PATTERN.test(good), good);
for (const bad of ['', 'a', '-rf', '--all', 'Git.Git --all', 'Git.Git;calc', 'A B', 'ARP\\Machine\\X', 'Evil&calc', '$(calc)', 'x'.repeat(200), '…']) assert.ok(!apps.ID_PATTERN.test(bad), `should reject ${JSON.stringify(bad)}`);
assert.ok(!apps.ID_PATTERN.test('-force'), 'an id can never look like an option');

// Progress
assert.strictEqual(apps.parsePercent('  ██████▒▒▒▒▒▒  45%'), 45);
assert.strictEqual(apps.parsePercent('  3%\r  8%\r  64%'), 64);
assert.strictEqual(apps.parsePercent('Downloading https://example.test'), null);
assert.strictEqual(apps.parsePercent('250%'), 100, 'clamped');

// Exit codes (they can arrive as negative numbers on Windows)
const exit = code => apps.describeExit(code);
assert.deepStrictEqual([exit(0).ok, exit(0).restart], [true, false]);
assert.strictEqual(exit(-1978335189).ok, true, 'update not applicable counts as already up to date');
assert.strictEqual(exit(0x8A15002B).message, 'Already up to date.');
assert.deepStrictEqual([exit(0x8A150109).ok, exit(0x8A150109).restart], [true, true]);
assert.deepStrictEqual([exit(0x8A15010A).ok, exit(0x8A15010A).restart], [false, true]);
assert.ok(/refuses to run as administrator/.test(exit(0x8A150056).message));
assert.ok(/checksum/.test(exit(-1978335215).message));
assert.ok(/download failed/i.test(exit(0x8A150008).message));
assert.ok(/0x8A150099/.test(exit(0x8A150099).message), 'unknown codes show their hex code');
assert.ok(/unknown/.test(exit(null).message));

(async () => {
  if (process.platform !== 'win32') {
    const checked = await apps.check({ accept: true });
    assert.strictEqual(checked.supported, false);
    const updated = await apps.update('Git.Git');
    assert.strictEqual(updated.ok, false);
  }
  console.log('app update tests passed');
})().catch(error => { console.error(error); process.exit(1); });
