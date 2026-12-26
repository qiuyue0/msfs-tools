# Multiplayer for MSFS 2024

[Download Multiplayer v1.0.2](https://github.com/qiuyue0/msfs-tools/releases/download/multiplayer-v1.0.2/qiuyue-msfs2024-multiplayer-1.0.2.zip) · [简体中文](README.zh-CN.md) · [All tools](https://github.com/qiuyue0/msfs-tools)

Switch between **Off** and **All players** during a flight from the toolbar or with a shortcut. The check mark follows the simulator’s current selection. The panel leaves time, weather, AI traffic and control presets alone.

<img src="docs/images/panel-en.png" alt="Multiplayer panel with All players selected and Off available" width="367">

## Install

1. Close MSFS 2024 and download the [Community package](https://github.com/qiuyue0/msfs-tools/releases/download/multiplayer-v1.0.2/qiuyue-msfs2024-multiplayer-1.0.2.zip).
2. Extract the folder into your active **Community** directory. Check that `Community\qiuyue-msfs2024-multiplayer\manifest.json` exists. Keep only one copy when updating.
3. Start a free flight and click the **two-person icon** in the toolbar. If it is hidden, enable **Multiplayer** in the toolbar settings.

The panel and its shortcut listener ship together. They work without a companion app, Developer Mode or Landing Rate. Text follows the simulator’s language.

## Switch modes

- **Off** still allows group members to appear. **All players** shows other multiplayer pilots subject to your online settings and server.
- If you selected **Live players** elsewhere, you can switch directly to either available mode. The first shortcut press requests **Off**. Use the simulator’s own settings to return to Live players.
- MSFS controls which options are available. Locked choices are disabled. If the check mark does not update, click the refresh icon to read the current selection again.

Drag the title to move the panel. Use **−** to collapse it to an icon, click the icon to restore it, or use **×** to close it. A saved shortcut still works with the panel closed. If it does not respond in a new flight, open the panel once to start the listener.

## Bind a shortcut

<img src="docs/images/devices-en.png" alt="Expanded list of keyboards, a joystick, a throttle and other controllers" align="right" width="43%">

1. Click the **gear** and open the device list. Select a keyboard, mouse or controller.
2. Click the current shortcut, the pencil or **Bind shortcut**.
3. Press up to four buttons on that device within 12 seconds. For a keyboard chord, hold the modifiers first. **Release all buttons to save immediately.**

Each device can have its own binding. Hold a shortcut to trigger it once. **Clear** immediately removes the selected device’s binding.

<br clear="right">

| Recording a shortcut | Controller binding saved |
| :---: | :---: |
| ![Waiting for input with Cancel available](docs/images/capture-en.png) | ![Button 8 on the example throttle is assigned with no conflicts](docs/images/bound-en.png) |

To abandon a recording, press **Esc** or click **Cancel** before releasing the new combination. Going back, collapsing or closing the panel, and the 12-second timeout also keep the previous binding. Once a combination has been saved, click it again to replace it.

Button-style hat switches and mouse middle or side buttons are supported. Analog axes, primary mouse clicks, wheel scrolling and switches already held when recording begins are ignored. Devices that expose no buttons or have indistinguishable names may be unavailable.

## Conflicts

<img src="docs/images/conflict-en.png" alt="A yellow warning identifies ADF as an existing action on Ctrl + 9" width="367">

**Choose a spare button.** The simulator can still act on the input while you record or use it. Avoid flight-critical controls such as gear, trim and engine switches.

The panel checks the current device’s primary and secondary bindings for the same combination. Click a yellow warning to cycle through multiple matches. A conflict or an unavailable check does not prevent saving. Original MSFS mappings remain active. Shortcuts in other add-ons, external remappers or Windows are outside the check.

*Screenshots show the panel running in its test view with example devices, bindings and actions. Your devices and assignments may differ.*

## Build and test

Run these commands from this directory with Python 3.10 or newer. The two precompiled panel descriptors in `sdk/compiled` match the included XML. The following build checks that match and works without opening the simulator.

```powershell
python -B build.py --reuse
python -B build.py --verify dist/qiuyue-msfs2024-multiplayer
```

The installation ZIP and a separate source ZIP are written to `dist`. To recompile changed panel XML, close MSFS, install the MSFS 2024 SDK and run `python -B build.py` on Windows. Set `MSFS2024_SDK` if the SDK is outside `C:\MSFS 2024 SDK`.

The logic tests use Node.js. The UI tests use Playwright and Edge or Chromium. Set `BROWSER_PATH` to select a browser executable, or install Chromium with `npx playwright install chromium`.

```powershell
node --test tests/flight.test.cjs tests/keys.test.cjs
npm install --no-save --package-lock=false playwright
node tests/panel.cjs dist/preview
```

Pass the local `Packages\fs-base` directory as a second argument to the UI test to check the installed language packs. These tests use simulated inputs. The game integration was checked with MSFS 2024 1.9.37.0. Changes to the simulator’s Controls or FlightConditions data may require an update.

## License

[MIT + NO CLAUDE (MITNC-1.0)](LICENSE)
