# Multiplayer for MSFS 2024

[Download Multiplayer v1.1.0](https://github.com/qiuyue0/msfs-tools/releases/download/multiplayer-v1.1.0/qiuyue-msfs2024-multiplayer-1.1.0.zip) · [简体中文](README.zh-CN.md) · [All tools](https://github.com/qiuyue0/msfs-tools)

Use three toolbar switches to control **online multiplayer**, the **current flight’s multiplayer mode** and **player nameplates**. Each switch reads the simulator’s state and supports a shortcut. Time and weather stay unchanged.

<img src="docs/images/panel-en.png" alt="Online multiplayer, multiplayer mode and nameplate switches" width="367">

## Install

1. Close MSFS 2024 and download the [Community package](https://github.com/qiuyue0/msfs-tools/releases/download/multiplayer-v1.1.0/qiuyue-msfs2024-multiplayer-1.1.0.zip).
2. Extract the folder into your active **Community** directory. Check that `Community\qiuyue-msfs2024-multiplayer\manifest.json` exists. Keep only one copy when updating.
3. Start a free flight and click the **two-person icon** in the toolbar. If it is hidden, enable **Multiplayer** in the toolbar settings.

The panel and its shortcut listener ship together. They work without a companion app, Developer Mode or Landing Rate. Text follows the simulator’s language.

## Three switches

| Switch | What it does |
| --- | --- |
| **Online multiplayer** | Controls the simulator’s multiplayer connection. Disconnecting can affect your group. Turning it on from the panel or shortcut also requests **All players**. |
| **Multiplayer** | Switches this flight between **Off** and **All players**. Off still allows group members to appear. The switch is disabled while online multiplayer is off. |
| **Player nameplates** | Shows or hides labels above aircraft. MSFS 2024 1.9.37 uses its air traffic nameplate setting, so other aircraft labels can change too. Marine labels stay unchanged. |

If you selected **Live players** elsewhere, the mode row offers **Off** and **All players** when available. The first mode shortcut press requests **Off**. Use the simulator’s settings to return to Live players.

MSFS can temporarily lock the flight mode during reconnect. When you turn on **Online multiplayer** with the add-on, it checks again until it can request **All players** once. You can then switch **Multiplayer** back to **Off** independently. Reopening or refreshing the panel preserves your choice. If the game keeps the mode locked, select **All players** manually once the restriction clears.

Drag the title to move the panel. Use **−** to collapse it to an icon, click the icon to restore it, or use **×** to close it. A saved shortcut still works with the panel closed. If it does not respond in a new flight, open the panel once to start the listener.

## Bind a shortcut

<img src="docs/images/devices-en.png" alt="Expanded list of keyboards, a joystick, a throttle and other controllers" align="right" width="43%">

1. Click the **gear**, select a switch, then pick your keyboard, mouse or controller from the device list. You can also click a shortcut on the main panel to edit it.
2. Click the current shortcut, the pencil or **Bind shortcut**.
3. Press up to four buttons on that device within 12 seconds. For a keyboard chord, hold the modifiers first. **Release all buttons to save immediately.**

Each switch has a binding per device. Holding a button triggers it once. Release and press again to toggle it again. Existing shortcuts from v1.0.x still control the flight’s multiplayer mode.

<br clear="right">

| Choose a switch | Native MSFS nameplates binding |
| :---: | :---: |
| ![Three available actions](docs/images/actions-en.png) | ![Primary button for the simulator’s Toggle nameplates command](docs/images/native-en.png) |

For **Player nameplates**, check the note below the shortcut before you record.

- **MSFS · Toggle nameplates** updates or clears the primary binding in the selected device’s active General preset. The secondary binding stays intact. MSFS handles the input and the panel verifies the result. Alt + 1 is an example.
- **Add-on only · Player nameplates** lets you assign a separate controller button when the controller has no native toggle binding and its active preset is read-only or cannot be confirmed. The shortcut stays in the add-on until you clear it. MSFS controls stay unchanged.
- MSFS may take a few seconds to load the keyboard preset the first time. The panel shows the current binding while it checks and retries automatically if loading fails. If the active General preset is read-only, choose an editable one in MSFS Controls. The panel never creates, unlocks or switches presets.

<img src="docs/images/plugin-only-en.png" alt="An example controller with a nameplates shortcut marked Add-on only" width="367">

**Online multiplayer and Multiplayer** use add-on shortcuts. **Clear** removes only the selected switch’s binding for this device.

| Recording a shortcut | Controller binding saved |
| :---: | :---: |
| ![Waiting for input with Cancel available](docs/images/capture-en.png) | ![Button 8 on the example throttle is assigned with no conflicts](docs/images/bound-en.png) |

To abandon a recording, press **Esc** or click **Cancel** before releasing the new combination. Going back, collapsing or closing the panel, and the 12-second timeout also keep the previous binding. Once a combination has been saved, click it again to replace it.

Button-style hat switches and mouse middle or side buttons are supported. Analog axes, primary mouse clicks, wheel scrolling and switches already held when recording begins are ignored. Devices that expose no buttons or have indistinguishable names may be unavailable.

## Conflicts

<img src="docs/images/conflict-en.png" alt="A yellow warning identifies ADF as an existing action on Ctrl + 9" width="367">

**Choose a spare button.** The simulator can still act on the input while you record or use it. Avoid flight-critical controls such as gear, trim and engine switches.

The panel checks the current device’s primary and secondary bindings for the same combination. Click a yellow warning to cycle through multiple matches. Other simulator actions on the same buttons can still respond. The two add-on switches cannot share a chord or take over a native nameplate binding. Shortcuts in other add-ons, external remappers or Windows are outside the check.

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

Pass the local `Packages\fs-base` directory as a second argument to the UI test to check the installed language packs. These tests use simulated inputs. The three switches and keyboard binding were checked in MSFS 2024 1.9.37.0. Changes to controls, options or flight conditions may require an add-on update.

## License

[MIT + NO CLAUDE (MITNC-1.0)](LICENSE)
