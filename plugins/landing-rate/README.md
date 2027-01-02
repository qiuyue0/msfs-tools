# Landing Rate for MSFS 2024

Landing Rate records the last **8 NM** of your approach in the background, even with the toolbar panel closed. A summary opens at first touchdown with runway-relative and absolute vertical speed. Peak G and bounce count update in place.

Expand the summary to review your runway track, local slope at touchdown and the final 50 ft of the flare. Hover over either **RUNWAY** chart to see pitch and other readings at that point. Zoom with the mouse wheel or **− / +**, drag to pan, and double-click a chart or select **Reset** to restore its range.

**History** keeps the last **100 attempts**, counting each go-around separately. Each summary and report shows the aircraft used for that attempt.

## Filter by aircraft

<img src="docs/images/aircraft-filter.png" alt="History aircraft menu with the number of attempts for each model" width="40%" align="right">

Expand the summary and open **History → Aircraft**. Select a model to see its attempts across all pages, newest first. The number next to each model counts matching attempts. Choose **All aircraft** to clear the filter.

Landing Rate uses the simulator's ATC model and falls back to the aircraft title when the model is missing. Titles can vary by livery. **Unknown** includes attempts recorded before v0.1.2 and aircraft with neither field available.

<br clear="right">

## Installation

1. Close MSFS 2024 and [download the v0.1.2 installation ZIP](https://github.com/qiuyue0/msfs-tools/releases/download/landing-rate-v0.1.2/qiuyue-msfs2024-landing-rate-0.1.2.zip).
2. Extract the `qiuyue-msfs2024-landing-rate` folder into **Community**, replacing the previous version if installed. Check that the path is `Community\qiuyue-msfs2024-landing-rate\manifest.json`.
3. Start a flight. Recording is automatic. Open **Landing Rate** in the toolbar to review a previous approach.

## Settings

Expand **Landing Rate** and click the **sliders** button in the top bar. Select **Apply** to save or **×** to cancel.

<img src="docs/images/settings.png" alt="Landing Rate settings with the default options selected" width="45%" align="right">

**Sample rate** (default: 30 Hz)<br>Choose a preset or use **− / +** to set 1–30 Hz in 1 Hz steps. **Effective rate** shows the actual sampling rate, which can fall below the target at low frame rates.

**Runway distance** (default: ft)<br>Choose **ft** or **m** for runway dimensions, touchdown position, remaining runway, rollout and centerline offsets. Heights stay in ft, approach distance in NM, and speeds in kt or fpm.

**Replay mode** (default: off)<br>Turn this on before playback to pause recording and popups without overwriting saved reports. Turn it off and select **Apply** to resume recording. Restarting MSFS also turns it off.

**Auto-show on touchdown** (default: on)<br>The summary opens at first touchdown and minimizes to an icon after 10 seconds unless you expand it. Turn this off to keep recording without popups.

<br clear="right">

## Screenshots

<img src="docs/images/summary.png" alt="Automatic touchdown summary with aircraft model" width="375">

| Runway | Approach | Flare |
| :---: | :---: | :---: |
| ![Runway distances in meters, height in feet and pitch at the cursor](docs/images/runway.png) | ![Height, groundspeed and centerline offset over the final eight miles](docs/images/approach.png) | ![Peak G and readings at 10-foot intervals](docs/images/flare.png) |

*Screenshots use a simulated example flight.*

## Build and test

From this directory, use PowerShell 7, Node.js and the MSFS 2024 SDK. The recorder needs an SDK version library that exports both `GetExtensionVersion` and `GetExtensionVersionBuffer`. The library from SDK 1.8.2 provides both. The library from 1.6.7 lacks them. Set `MSFS2024_SDK` to the SDK directory if it is outside `C:\MSFS 2024 SDK`.

```powershell
pwsh -File tools/build.ps1
```

The build compiles the recorder, runs the recorder tests, verifies the Community package and writes the ZIP and an interactive preview to `dist`. It reuses the two SDK-compiled toolbar descriptors in `sdk/compiled`. To run the panel interactions against the built files using Edge, run the following commands.

```powershell
npm install --no-save --package-lock=false playwright-core
$env:BROWSER_CHANNEL = "msedge"
node tests/panel.mjs
```

## Source and license

The [original repository](https://github.com/qiuyue0/msfs2024-landing-rate) and its releases remain available. This directory preserves the original source, tests, screenshots and [MITNC-1.0 license](LICENSE). See [MSFS Tools](../../README.md) for the other add-ons.
