# Muv-Luv 少女庭园剧情语音助手

[English](README.en.md)

适用于《Muv-Luv 少女庭园》（Muv-Luv Girls Garden／マブラヴ ガールズガーデン）网页版的桌面 Chrome 扩展。

- **剧情语音续播**。翻到没有配音的台词时，上一句语音会继续播放。开始播放下一句语音、退出或跳过剧情时，续播会停止。此功能默认开启，设置保存在当前浏览器中。
- **游戏标签页静音**。一键静音当前的游戏标签页，再点一次恢复声音。游戏内的音量设置保持原值。

扩展弹窗可切换语音续播。游戏页右下角的快捷按钮和弹窗里的静音开关是否可用，取决于所用的游戏入口。遇到无法识别的新音频时，扩展也会结束续播，以免声音重叠。

0.4.9 保留对 FANZA X 游戏构建 64 和 65 的兼容。构建 65 的续播已由用户在游戏中确认。如果此前加载过临时调试版，请在扩展管理页重新加载扩展，再刷新游戏页面，以清除页面上残留的调试条。

## 安装

方式一：下载打包好的扩展（推荐）

1. 打开 [GitHub Releases](https://github.com/ddddyyyy/muvluv-story-voice-extension/releases)，下载最新版本的 `muvluv-story-voice-extension-vX.Y.Z.zip` 并解压。该压缩包由 GitHub Actions 在推送版本 tag 时自动构建。
2. 在 Chrome 打开 `chrome://extensions`，开启开发者模式，点击「加载已解压的扩展程序」，选中解压后包含 `manifest.json` 的目录。

方式二：使用源码

1. 克隆仓库，或在 GitHub 点击「Code」→「Download ZIP」并解压。
2. 同上，加载包含 `manifest.json` 的目录。

之后打开或刷新游戏页面。更新扩展后，先在扩展管理页重新加载扩展，再刷新游戏页面。

## 验证

在扩展仓库根目录运行 `node --test tests/extension.test.cjs`。

## 发布

推送 `v*` 格式的 tag（如 `v0.4.8`，需与 `manifest.json` 中的 `version` 一致）即可自动完成测试、打包并发布到 [GitHub Releases](https://github.com/ddddyyyy/muvluv-story-voice-extension/releases)，流程见 `.github/workflows/release.yml`。
