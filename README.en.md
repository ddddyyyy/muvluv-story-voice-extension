# Muv-Luv Girls Garden Story Voice Extension

[简体中文](README.md)

A desktop Chrome extension (Chrome 111 or later) for the browser version of Muv-Luv Girls Garden (マブラヴ ガールズガーデン / Muv-Luv 少女庭园).

- **Keep story dialogue playing.** When you advance to an unvoiced line, the previous voice line keeps playing. It stops when the next voice line starts or when you leave or skip the scene. This feature is enabled by default, and Chrome saves your preference locally.
- **In-page shortcuts.** Buttons at the bottom right of the game page let you toggle voice continuation and mute. Use **Show in-page audio buttons** in the popup to show or hide them. This setting is enabled by default and saved locally.
- **Mute the game tab.** Click once to mute the current game tab and again to unmute it. Your in-game volume settings are preserved.

You can toggle voice continuation in the extension popup. The bottom-right game controls and the popup's mute switch depend on the game page you open. Unrecognized audio also stops the previous voice line to prevent overlap.

The extension adapts to common game updates automatically. If an update prevents it from recognizing story audio, it leaves the game's normal playback unchanged.

The extension follows Chrome's display language and supports Simplified Chinese, Traditional Chinese, English, Japanese, and Korean. Other languages fall back to English. This does not change the game's language.

## Installation

Option 1: Download the packaged extension (recommended)

1. Open [GitHub Releases](https://github.com/ddddyyyy/muvluv-story-voice-extension/releases) and download the latest `muvluv-story-voice-extension-vX.Y.Z.zip`, then extract it.
2. Open `chrome://extensions` in Chrome, enable **Developer mode**, and select **Load unpacked**. Choose the extracted folder containing `manifest.json`.

Option 2: Use the source code

1. Clone this repository, or select **Code** → **Download ZIP** on GitHub and extract the archive.
2. As above, load the folder containing `manifest.json`.

Then open or refresh the game page. After updating the extension, reload it from `chrome://extensions` and refresh the game page.

Version 0.5.4 enables page controls and tab mute on both Japanese PC endpoints (FANZA and all-ages). Game URL and sender validation remain restricted to these endpoints. URL and messaging tests cover both; a full all-ages story session is pending live validation.
