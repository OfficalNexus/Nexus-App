// Run with: node test-gameguard.js   (tests how Nexus decides that a game seems to be running; no Windows needed)
const assert = require('assert');
const { findGames, SCRIPT } = require('./gameguard');

const p = (name, path) => ({ name, path });
const none = findGames([]);
assert.deepStrictEqual([none.running, none.games, none.antiCheat], [false, [], false]);
assert.strictEqual(findGames(undefined).running, false);
assert.strictEqual(findGames([null, {}]).running, false);

let r = findGames([p('cs2.exe', 'D:\\SteamLibrary\\steamapps\\common\\Counter-Strike Global Offensive\\game\\bin\\win64\\cs2.exe')]);
assert.deepStrictEqual([r.running, r.games], [true, ['Counter-Strike Global Offensive']]);
r = findGames([p('FortniteClient-Win64-Shipping.exe', 'C:\\Program Files\\Epic Games\\Fortnite\\FortniteGame\\Binaries\\Win64\\FortniteClient-Win64-Shipping.exe')]);
assert.deepStrictEqual(r.games, ['Fortnite']);
r = findGames([p('VALORANT-Win64-Shipping.exe', 'C:\\Riot Games\\VALORANT\\live\\ShooterGame\\Binaries\\Win64\\VALORANT-Win64-Shipping.exe')]);
assert.deepStrictEqual(r.games, ['VALORANT']);
r = findGames([p('Cyberpunk2077.exe', 'C:\\GOG Galaxy\\Games\\Cyberpunk 2077\\bin\\x64\\Cyberpunk2077.exe')]);
assert.deepStrictEqual(r.games, ['Cyberpunk 2077']);
r = findGames([p('x.exe', 'c:\\program files (x86)\\steam\\steamapps\\common\\Some Game\\x.exe')]);
assert.deepStrictEqual(r.games, ['Some Game'], 'upper and lower case do not matter');

for (const [name, path] of [
  ['steam.exe', 'C:\\Program Files (x86)\\Steam\\steam.exe'],
  ['steamwebhelper.exe', 'C:\\Program Files (x86)\\Steam\\bin\\cef\\cef.win7x64\\steamwebhelper.exe'],
  ['EpicGamesLauncher.exe', 'C:\\Program Files (x86)\\Epic Games\\Launcher\\Portal\\Binaries\\Win64\\EpicGamesLauncher.exe'],
  ['RiotClientServices.exe', 'C:\\Riot Games\\Riot Client\\RiotClientServices.exe'],
  ['wallpaper64.exe', 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\wallpaper_engine\\wallpaper64.exe'],
  ['wallpaper64.exe', 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Wallpaper Engine\\bin\\wallpaper64.exe'],
  ['vgc.exe', 'C:\\Program Files\\Riot Vanguard\\vgc.exe'],
  ['chrome.exe', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'],
  ['Nexus.exe', 'C:\\Users\\a\\AppData\\Local\\Programs\\Nexus\\Nexus.exe']
]) assert.strictEqual(findGames([p(name, path)]).running, false, `${name} must not count as a game`);

for (const name of ['EasyAntiCheat.exe', 'EasyAntiCheat_EOS.exe', 'BEService.exe', 'BEService_x64.exe', 'PnkBstrA.exe', 'EAAntiCheat.GameService.exe']) {
  r = findGames([p(name, 'C:\\somewhere\\' + name)]);
  assert.deepStrictEqual([r.running, r.antiCheat, r.games], [true, true, []], name);
}

r = findGames([
  p('a.exe', 'C:\\Riot Games\\VALORANT\\a.exe'), p('b.exe', 'C:\\Riot Games\\VALORANT\\b.exe'),
  p('c.exe', 'D:\\steamapps\\common\\Game Two\\c.exe'), p('d.exe', 'D:\\steamapps\\common\\Game Three\\d.exe'), p('e.exe', 'D:\\steamapps\\common\\Game Four\\e.exe')
]);
assert.strictEqual(r.gameCount, 4);
assert.strictEqual(r.games.length, 3, 'at most three names are shown');
assert.deepStrictEqual(r.games.slice(0, 2), ['VALORANT', 'Game Two']);
assert.strictEqual(findGames({ name: 'x.exe', path: 'C:\\Riot Games\\VALORANT\\x.exe' }).running, true, 'a single item (not an array) works');

assert.ok(!SCRIPT.includes('"'), 'no double quotes');
assert.ok(/Get-CimInstance Win32_Process/.test(SCRIPT) && !/Stop-Process|taskkill|OpenProcess|Invoke-/i.test(SCRIPT), 'it only reads the list');

(async () => {
  if (process.platform !== 'win32') {
    const result = await require('./gameguard').detect();
    assert.deepStrictEqual([result.supported, result.running], [false, false]);
  }
  console.log('gameguard tests passed');
})().catch(error => { console.error(error); process.exit(1); });
