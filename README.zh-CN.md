# MSFS Tools

适用于 PC 版 **Microsoft Flight Simulator 2024** 的工具栏插件合集。两个插件可以单独安装，也可以一起用。每个插件都有独立版本、安装包和发布记录。

[English](README.md) · [所有版本](https://github.com/qiuyue0/msfs-tools/releases)

| [多人游戏 Multiplayer](plugins/multiplayer/README.zh-CN.md) | [着陆记录 Landing Rate](plugins/landing-rate/README.md) |
| :--- | :--- |
| <img src="plugins/multiplayer/docs/images/panel-zh.png" width="367" alt="多人模式切换面板"> | <img src="plugins/landing-rate/docs/images/summary.png" width="340" alt="接地数据示例"> |
| 分别控制多人联机、多人游戏与玩家铭牌。支持键盘和外设，能直接编辑 MSFS 铭牌主键并提示冲突。 | 显示机型、接地垂直速度、峰值过载和弹跳次数。可按机型筛选最近 100 次进近，回看最后 8 海里进近、跑道轨迹与最后 50 英尺拉平曲线。 |
| **[下载 v1.1.0](https://github.com/qiuyue0/msfs-tools/releases/download/multiplayer-v1.1.0/qiuyue-msfs2024-multiplayer-1.1.0.zip)** · [使用说明与截图](plugins/multiplayer/README.zh-CN.md) | **[下载 v0.1.2](https://github.com/qiuyue0/msfs-tools/releases/download/landing-rate-v0.1.2/qiuyue-msfs2024-landing-rate-0.1.2.zip)** · [使用说明与截图](plugins/landing-rate/README.md) |

## 安装

1. 退出 MSFS 2024，从上表下载需要的插件。
2. 将压缩包中以 `qiuyue-msfs2024-` 开头的文件夹解压到当前使用的 **Community** 目录。打开插件文件夹应能直接看到 `manifest.json` 和 `layout.json`。更新时每个插件只保留一份。
3. 进入飞行，在工具栏点双人图标可切换多人模式。Landing Rate 会自动记录，接地时弹出摘要。

GitHub 在每个发布页附带的 **Source code** 包含整个仓库的源码。安装插件请下载文件名以 `qiuyue-msfs2024-` 开头的 ZIP。

## 源码与版本

[plugins](plugins) 下的每个子目录存放一个插件的源码和测试。版本标签带有对应插件名，例如 `multiplayer-v1.1.0` 和 `landing-rate-v0.1.2`。构建方法见各插件说明。

[Landing Rate 原仓库](https://github.com/qiuyue0/msfs2024-landing-rate)及其旧版下载仍可使用，原提交历史已保留在本仓库中。

## 许可

[MIT + NO CLAUDE（MITNC-1.0）](LICENSE)
