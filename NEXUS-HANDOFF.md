# Nexus App — Continuation Handoff

This package contains the current Nexus Windows gaming-peripheral utility source as of version **1.5.0**.

## What Nexus currently includes

- Electron 35.7.5 desktop app for Windows 10/11 x64.
- Custom frameless window chrome with drag, minimize, maximize/restore, and close controls.
- Light/dark themes, animated ambient background, click ripples, hover/click sounds, settings, profiles, and saved test history.
- Mouse test based on application pointer events. It is not a raw USB polling or end-to-end latency measurement.
- Keyboard key registration test.
- Controller visualization using the browser Gamepad API.
- Read-only Windows device scanner through PowerShell `Get-PnpDevice -PresentOnly`.
- Tuning page with 300 Hz, 500 Hz, and 1000 Hz target choices. These choices are currently saved as preferences only; they do not change hardware.
- Auto-updater built on `electron-updater` + GitHub Releases (checks at startup and every 4 hours, downloads in the background, "Install and restart" does a silent per-user install and relaunches).
- Per-user NSIS installer configuration in `package.json`.

## Important safety status

The app does **not** universally overclock mice, keyboards, or controllers. The Apply button on the Tuning page is intentionally disabled. Real device tuning must be implemented one supported vendor/model family at a time using documented vendor APIs or protocols. Unknown devices should remain read-only.

Do not claim that the mouse test measures USB polling rate. Do not send arbitrary USB or HID commands to unknown devices.

## Project files

- `main.js` — Electron main process, window setup, updater, and Windows device scan IPC.
- `preload.js` — secure context-isolated bridge.
- `index.html` — app shell, navigation, title bar, dialogs.
- `renderer.js` — page routing, tests, scanner UI, tuning UI, settings, profiles, history.
- `styles.css` — complete Nexus design system and page-specific styling.
- `ui.js` — SVG icon and reusable UI helpers.
- `package.json` / `package-lock.json` — Electron and electron-builder configuration.
- `update.json` — legacy manifest, auto-refreshed by CI, only for installs older than 1.5.0.
- `.github/workflows/release.yml` — builds the installer and publishes the GitHub Release when a `v*` tag is pushed.
- `assets/` — project assets.
- `test-interactions.py` and `interaction-results.json` — existing interaction-test material.

## Run locally

Install Node.js on Windows, open a terminal in the project folder, then run:

```bash
npm ci
npm start
```

The renderer and main-process syntax checks are:

```bash
node --check main.js
node --check renderer.js
```

## Releasing an update

1. Change the code and bump `version` in `package.json` (e.g. 1.5.1).
2. Commit to `main`, then tag and push: `git tag v1.5.1 && git push origin main v1.5.1`.
3. GitHub Actions builds `Nexus-Setup-1.5.1.exe` and publishes the release with `latest.yml` and the blockmap. Installed copies of Nexus update themselves.

The tag must match `package.json` version or the workflow fails on purpose. Local test build: `npm run package:installer` (Windows recommended). Update checks are disabled when running with `npm start`.

Never put GitHub tokens in source files. The workflow uses the built-in `GITHUB_TOKEN`.

## Suggested next development step

Add real tuning support only after selecting a specific supported device and method. Start with one model, document the protocol/API, add detection and capability validation, implement a reversible operation, and keep all unsupported devices read-only. Test disconnects, invalid rates, permission failures, and recovery before enabling any Apply action.

## Clean page (1.9.0)

- `cleaner.js` (main process) does all scanning and deleting. The renderer only sends a category id over IPC (`clean:scan`, `clean:run`); every path is built in `cleaner.js` from a fixed whitelist.
- Categories: %TEMP%, C:\Windows\Temp, Prefetch (*.pf), thumbnail/icon cache, Windows Update download cache, crash dumps and error reports, browser caches (Chrome/Edge/Firefox, off by default), Recycle Bin (off by default), DNS cache.
- Only the contents of those folders are deleted. Links are never followed, files in use are skipped and counted, and shallow or protected roots (C:\Windows, the user profile, ...) are refused.
- The Windows build is forced to run as administrator (`requestedExecutionLevel: requireAdministrator` in `package.json`), so Windows shows a UAC prompt each time Nexus opens. Without admin (for example `npm start`), the admin-only options are greyed out.
- `node test-cleaner.js` tests the deletion and safety logic on any OS. It is not part of the packaged app.

## Design system (2.0.0)

- `styles.css` holds the whole design. Theme tokens live on `body` (Daylight) and `body.dark` (Midnight, the default). Accent colors are set with `html[data-accent=...]` (violet, aqua, rose, lime, amber) and stored in `settings.accent`.
- Fonts are bundled in `assets/fonts` (Chakra Petch for headings, Manrope for body text, both SIL Open Font License; license files included) and listed in `build.files`.
- Motion: sliding sidebar highlight, page entrance (plays only when the page changes), animated Home core, Clean gauge, springy switches. `Animations` in Settings and the OS "reduce motion" setting both turn motion off.
- Pages hidden from the sidebar (devices, tuning, history, profiles, games) only have basic fallback styles.

## Startup screen and update button (2.1.0)

- `splash.html`, `splash.css`, `splash.js` and `splash-preload.js` make the startup screen. It loads `styles.css`, so it always matches the app, and it reads the saved theme, accent, animation and sound settings.
- The loading bar follows real steps reported by `main.js`: interface loaded, Windows permission check, update check, ready. Text only appears when the bar reaches that step. `SPLASH_MIN_MS` in `main.js` (3500) is a floor so the screen never flashes past. There is also a 25 second failsafe that opens the app if a step hangs.
- The first update check now runs during startup. Later checks run every 4 hours in the background.
- The update refresh button spins while Nexus is checking, downloading or installing, and when work ends it finishes its current turn and stops, so a quick "up to date" answer shows exactly one full turn. Manual checks also show a short toast with the result. Logic: `syncUpdateSpin` in `renderer.js`.
- The app is now called "Windows Checker" in the window title, sidebar and startup screen.

## Installer and scrollbar (2.2.0)

- The Windows installer is now a wizard (`nsis.oneClick: false` in `package.json`): Welcome, Install location, Installing, Finish with a "Run Nexus" checkbox. The artwork is `build/installerSidebar.bmp` (164x314), `build/uninstallerSidebar.bmp` and `build/installerHeader.bmp` (150x57). Wording and install mode are in `build/installer.nsh` (keep that file plain ASCII).
- It always installs for the current user (`customInstallMode` skips the per-user/per-machine page). In-app updates still run the installer silently into the existing folder.
- The file name stays `Nexus-Setup-${version}.exe`, so the release workflow and `latest.yml` step do not change.
- The page scrollbar is a custom overlay (`.nx-scroll` in `index.html`, styles at the end of `styles.css`, controller near the end of `renderer.js`). The native scrollbar is hidden on `.workspace`. It supports dragging, clicking the track and mouse wheel.

## Health page, beta updates and signing (2.3.0)

- `health.js` runs 12 read-only checks. PowerShell only gathers raw facts as JSON. The ok / warn / bad decisions are plain JavaScript, tested by `node test-health.js`. A check that cannot run reports "unknown", never "ok". The window can only ask `health.js` to run, or to open one of a few fixed Windows settings pages (`OPEN_TARGETS`).
- Beta updates: the choice is stored by the main process in `nexus-config.json` (`update-config.js`) so it is known before the startup update check. It sets `autoUpdater.allowPrerelease`. `release.yml` publishes every new version as a GitHub pre-release, and `promote.yml` makes it public. `node test-updates.js` checks the stable and beta behaviour with the real updater library and simulated GitHub data.
- Signing is wired into `release.yml` but only runs when secrets exist. See `RELEASING.md`. It has not been run with a real certificate.

## Startup manager (2.4.0)

- `startup.js` lists the apps that start with Windows (the three Run registry keys and the two Startup folders) and turns them on or off the same way Task Manager does, by changing the flag under `Explorer\StartupApproved`. It never deletes an app or its Run entry. Turning an app off writes the flag for the current user; turning it back on also clears a machine-wide "off" flag if one exists.
- The window only sends an entry id. `startup.js` only accepts ids from its own latest scan, and the registry name always comes from that scan. The name travels into PowerShell as base64 JSON, never as script text.
- Items under the Windows folder, and Windows Security or Defender items, are marked `sensitive`, and the window asks before turning them off.
- The Health page's "Startup apps" check uses the same list, so its count always matches this page.
- Limits: apps installed from the Microsoft Store are not listed. If Windows is run with a different administrator account than the signed-in user, the "Your account" entries belong to that administrator account. The registry reads and writes have only been run on simulated data, not on real Windows.
- `node test-startup.js` tests the list handling, and also the PowerShell scripts if `pwsh` is installed.

## App updates (2.5.0)

- `apps.js` finds apps with a newer version and updates them using winget (Windows Package Manager, built into Windows 10 and 11). Nexus never downloads or runs installers itself.
- Nothing is accepted automatically. The first time, the Apps page asks the person to click "Accept and check", which also accepts winget's source terms. That choice is remembered in `nexus-config.json` (`appUpdatesConsent`). Until then the Health page's "App updates" check says "Not checked yet" and links to the Apps page.
- winget only prints text tables, so `parseUpgradeTable` reads rows by splitting on two or more spaces (this works in any Windows language). Rows whose name or id was cut off, or whose id looks unusual, are listed but never updated. Ids must match `ID_PATTERN`, winget is started with an argument list (never a shell), and the window can only update an id from Nexus's own latest scan.
- Exit codes are explained in plain words (`describeExit`), including "already up to date", "restart needed" and "installer refuses to run as administrator". That last one matters because Nexus always runs as administrator.
- `node test-apps.js` tests the table reading, id rules and exit codes using realistic winget output. The real winget has not been run from Nexus yet. Please try it on a Windows PC.

## Game awareness and safety (2.6.0)

- `gameguard.js` decides whether a game seems to be running. It reads the list of running programs (like Task Manager) and looks at where each one lives: inside a Steam, Epic, Riot, GOG, Ubisoft, EA, Xbox or Rockstar game folder, or a known anti-cheat service that only runs during a game. It never opens, reads or changes another program. Launchers and always-on tools (Steam, Epic Launcher, Wallpaper Engine, Vanguard's vgc.exe) are left out on purpose.
- It is only used when needed: before the health check, cleaning, app updates and update checks in the window (the window asks "A game seems to be running. Run anyway?"), at startup, and before the 4-hourly background update check (which waits 30 minutes and tries again). There is no constant polling, so it cannot cause stutter. The Game awareness switch in Settings turns it off.
- `powershell.js` is the only place PowerShell is started. It uses the full path in the Windows folder (a look-alike program in the install folder or PATH can never run with administrator rights), plain `-Command` text, and none of the flags that security tools distrust (`-ExecutionPolicy Bypass`, `-EncodedCommand`, hidden window styles). Scripts may not contain double quotes (use single quotes or `[char]34`), and `run()` refuses a script that does.
- `node test-safety.js` is a static audit of the source. It fails if code appears that reads other programs' memory, loads native code, kills processes, touches services or drivers, uses the suspicious PowerShell flags, makes its own network calls, mentions an unexpected web address, weakens window security, or writes the registry anywhere except the StartupApproved flag in `startup.js`. It runs in the release workflow. It backs up the promises shown in Settings, so keep them in step.
- Hover and smoothness: the heavy blur effects were removed from the sidebar, toolbar and title bar. Decorative animation pauses when the window is in the background (`body.idle`) or a game is running (`body.game`). The pointer glow only sets two CSS variables on the hovered element.
- Known trade-off: Nexus always runs as administrator and is installed in the user's own folder. That folder is writable by programs running as the same user, so installing under Program Files would be safer. Changing it also changes how updates install, so it needs a decision first.
