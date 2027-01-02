# MSFS Tools

Independent toolbar add-ons for **Microsoft Flight Simulator 2024** on PC. Install either one or both. Each add-on has its own version, ZIP and release notes.

[简体中文](README.zh-CN.md) · [All releases](https://github.com/qiuyue0/msfs-tools/releases)

| [Multiplayer](plugins/multiplayer/README.md) | [Landing Rate](plugins/landing-rate/README.md) |
| :--- | :--- |
| <img src="plugins/multiplayer/docs/images/panel-en.png" width="367" alt="Multiplayer mode selector"> | <img src="plugins/landing-rate/docs/images/summary.png" width="340" alt="Example touchdown report"> |
| Control online multiplayer, flight mode and aircraft nameplates. Bind keyboard or controller buttons, edit the MSFS nameplates shortcut and check for conflicts. | See the aircraft model, touchdown rate, peak G and bounces. Filter the last 100 attempts by aircraft and review the 8 NM approach, runway track and final 50 ft of the flare. |
| **[Download v1.1.0](https://github.com/qiuyue0/msfs-tools/releases/download/multiplayer-v1.1.0/qiuyue-msfs2024-multiplayer-1.1.0.zip)** · [Guide and screenshots](plugins/multiplayer/README.md) | **[Download v0.1.2](https://github.com/qiuyue0/msfs-tools/releases/download/landing-rate-v0.1.2/qiuyue-msfs2024-landing-rate-0.1.2.zip)** · [Guide and screenshots](plugins/landing-rate/README.md) |

## Installation

1. Close MSFS 2024 and download the add-on ZIP you want from the table.
2. Extract its `qiuyue-msfs2024-…` folder into your active **Community** directory. The folder should contain `manifest.json` and `layout.json` directly. Keep a single copy of each add-on.
3. Start a flight and open the toolbar. **Multiplayer** uses the two-person icon. **Landing Rate** records automatically and displays a summary at touchdown.

The **Source code** archives that GitHub adds to each release contain the whole repository. For installation, choose the ZIP whose name starts with `qiuyue-msfs2024-`.

## Repository layout

Each directory under [plugins](plugins) contains one add-on’s source and tests. Releases use the add-on’s name in the tag, for example `multiplayer-v1.1.0` or `landing-rate-v0.1.2`. See the corresponding guide for development instructions.

The original [Landing Rate repository](https://github.com/qiuyue0/msfs2024-landing-rate) and its previous downloads remain available. Its Git history is preserved here.

## License

[MIT + NO CLAUDE (MITNC-1.0)](LICENSE)
