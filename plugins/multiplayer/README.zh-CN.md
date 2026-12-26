# MSFS 2024 多人游戏工具栏

[下载多人插件 v1.0.2](https://github.com/qiuyue0/msfs-tools/releases/download/multiplayer-v1.0.2/qiuyue-msfs2024-multiplayer-1.0.2.zip) · [English](README.md) · [全部工具](https://github.com/qiuyue0/msfs-tools)

飞行中点工具栏的双人图标，或按自定义快捷键，就能在「关闭」与「所有玩家」之间切换。白色勾号显示模拟器返回的当前模式。时间、天气、AI 交通和游戏控制预设保持原样。

<img src="docs/images/panel-zh.png" alt="多人游戏面板，当前已勾选所有玩家" width="367">

## 安装

1. 退出 MSFS 2024，下载 [Community 安装包](https://github.com/qiuyue0/msfs-tools/releases/download/multiplayer-v1.0.2/qiuyue-msfs2024-multiplayer-1.0.2.zip)。
2. 把压缩包中的 `qiuyue-msfs2024-multiplayer` 文件夹解压到当前使用的 **Community** 目录。确认能直接看到 `Community\qiuyue-msfs2024-multiplayer\manifest.json`。更新时只保留一份同名插件。
3. 进入自由飞行，点工具栏上的**双人图标**。如果图标被隐藏，在工具栏最右侧的设置里启用「多人游戏」。

面板和快捷键服务包含在同一个安装包里。无需安装其他插件或外部程序，也无需开启开发者模式。界面语言跟随模拟器。

## 切换模式

- **关闭**时仍可看见小组成员。**所有玩家**会显示符合联机条件的其他玩家，仍受在线设置和服务器限制。
- 如果从外面选了「实时玩家」，可直接点任一可用模式。此时第一次按快捷键会请求切到「关闭」。要切回「实时玩家」，请用游戏原来的设置。
- 游戏锁定的选项会显示为不可用。若切换后勾号没有更新，点刷新图标即可重新读取。

按住标题拖动面板，点「−」收成小图标，点小图标恢复，点「×」关闭。关闭面板后快捷键仍然有效。如果新航班中快捷键没有响应，先打开一次面板以启动监听。

## 绑定快捷键

<img src="docs/images/devices-zh.png" alt="展开设备列表，可以选择键盘、摇杆、油门或鼠标" align="right" width="43%">

1. 点**齿轮**，展开设备列表，选择键盘、鼠标或飞行外设。
2. 点快捷键本身、铅笔或**绑定快捷键**。
3. 在 12 秒内按下同一设备上的按键，最多支持四个。键盘组合请先按修饰键。**全部松开就自动保存并生效。**

每台设备可单独绑定一组快捷键，长按只触发一次。点「清除」会立即移除当前设备的绑定。

<br clear="right">

| 正在录入，可随时取消 | 外设按键已保存 |
| :---: | :---: |
| ![等待输入按键，右侧可点取消](docs/images/capture-zh.png) | ![示例油门的 8 号按钮已分配，无冲突](docs/images/bound-zh.png) |

想放弃录入，在松开新组合键前按 **Esc** 或点**取消**。返回、收起、关窗和超时也会保留原绑定。已经保存的组合可以直接点开重录。

支持按钮式苦力帽、鼠标中键和侧键。模拟轴、鼠标左右键、滚轮滚动和录入前已按住的开关不会被录入。只有轴、没有按钮的设备，以及两台无法区分的同名设备，可能无法使用。

## 键位冲突

<img src="docs/images/conflict-zh.png" alt="Ctrl + 9 已用于自动定向机，面板显示黄色冲突提示" width="367">

**请选择空闲键。** 录入和使用时，游戏原有操作仍可能响应。请避开起落架、配平和发动机等关键操纵键。

插件会核对当前设备在 MSFS 中使用相同组合的主键和备用键。出现多个冲突时，点黄色提示可逐个查看。存在冲突或无法核对时仍会保存，原有游戏键位继续生效。检查范围不包括 Windows、外部映射软件或其他插件。

*截图使用插件实际界面和示例设备、按键及动作。实际可用设备和冲突结果取决于你的控制配置。*

## 构建与测试

在当前目录使用 Python 3.10 或更新版本运行以下命令。仓库在 `sdk/compiled` 中附带了两个已编译的面板描述文件。脚本会先核对 XML，匹配后即可打包，无需启动模拟器。

```powershell
python -B build.py --reuse
python -B build.py --verify dist/qiuyue-msfs2024-multiplayer
```

安装包与独立源码包位于 `dist`。修改面板 XML 后，请退出游戏，在 Windows 上安装 MSFS 2024 SDK，运行 `python -B build.py` 重新编译。默认 SDK 目录为 `C:\MSFS 2024 SDK`，可用环境变量 `MSFS2024_SDK` 指定其他路径。

逻辑测试使用 Node.js。界面测试还需 Playwright 与 Edge 或 Chromium。可以通过 `BROWSER_PATH` 指定浏览器，或运行 `npx playwright install chromium` 安装 Chromium。

```powershell
node --test tests/flight.test.cjs tests/keys.test.cjs
npm install --no-save --package-lock=false playwright
node tests/panel.cjs dist/preview
```

可在界面测试命令末尾追加本机 `Packages\fs-base` 路径，检查已安装语言包的布局。测试使用模拟输入。游戏接口已在 MSFS 2024 1.9.37.0 上核对，后续版本若调整 Controls 或 FlightConditions 数据结构，可能需要更新插件。

## 许可

[MIT + NO CLAUDE（MITNC-1.0）](LICENSE)
