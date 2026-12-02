# Muv-Luv 少女庭园剧情语音助手

[English](README.en.md)

适用于《Muv-Luv 少女庭园》（Muv-Luv Girls Garden／マブラヴ ガールズガーデン）网页版的桌面 Chrome 扩展。

- **剧情语音续播**。翻到没有配音的台词时，上一句语音会继续播放。开始播放下一句语音、退出或跳过剧情时，续播会停止。此功能默认开启，设置保存在当前浏览器中。
- **网页快捷按钮**。游戏页右下角提供续播和静音按钮。可在扩展弹窗中通过「显示网页快捷按钮」隐藏或显示，默认开启，设置保存在当前浏览器中。
- **游戏标签页静音**。一键静音当前的游戏标签页，再点一次恢复声音。游戏内的音量设置保持原值。

扩展弹窗可切换语音续播。游戏页右下角的快捷按钮和弹窗里的静音开关是否可用，取决于所用的游戏入口。遇到无法识别的新音频时，扩展也会结束续播，以免声音重叠。

语音续播已适配 FANZA X 游戏构建 64 和 65。构建 65 的续播已由用户在游戏中确认。

## 安装

方式一：下载打包好的扩展（推荐）

1. 打开 [GitHub Releases](https://github.com/ddddyyyy/muvluv-story-voice-extension/releases)，下载最新版本的 `muvluv-story-voice-extension-vX.Y.Z.zip` 并解压。
2. 在 Chrome 打开 `chrome://extensions`，开启开发者模式，点击「加载已解压的扩展程序」，选中解压后包含 `manifest.json` 的目录。

方式二：使用源码

1. 克隆仓库，或在 GitHub 点击「Code」→「Download ZIP」并解压。
2. 同上，加载包含 `manifest.json` 的目录。

之后打开或刷新游戏页面。更新扩展后，先在扩展管理页重新加载扩展，再刷新游戏页面。

## 验证

在扩展仓库根目录运行 `node --test tests/extension.test.cjs`。
