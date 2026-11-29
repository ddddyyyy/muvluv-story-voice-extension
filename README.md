# Muv-Luv 少女庭园剧情语音助手

[English](README.en.md)

面向《Muv-Luv 少女庭园》（Muv-Luv Girls Garden／マブラヴ ガールズガーデン）的桌面 Chrome 扩展，适用于 [FANZA 网页版](https://play.games.dmm.co.jp/game/muvluv_ggx_538269)。

- **剧情语音续播**。翻到没有配音的台词时，上一句语音会继续播放。开始播放下一句语音、退出或跳过剧情时，续播会停止。此功能默认开启，设置保存在当前浏览器中。
- **游戏标签页静音**。一键静音当前的游戏标签页，再点一次恢复声音。游戏内的音量设置保持原值。

两个开关都在游戏页面右下角和扩展弹窗中。遇到无法识别的新音频时，扩展也会结束续播，以免声音重叠。

## 安装

1. 克隆仓库，或在 GitHub 点击「Code」→「Download ZIP」并解压。
2. 在 Chrome 打开 `chrome://extensions`，开启开发者模式，点击「加载已解压的扩展程序」，选中包含 `manifest.json` 的目录。
3. 打开或刷新游戏页面。更新扩展后，先在扩展管理页重新加载扩展，再刷新游戏页面。

## 验证

在扩展仓库根目录运行 `node --test tests/extension.test.cjs`。
