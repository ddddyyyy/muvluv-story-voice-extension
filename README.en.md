# Muv-Luv Girls Garden Story Voice Extension

[简体中文](README.md)

A desktop Chrome extension for the browser version of Muv-Luv Girls Garden (マブラヴ ガールズガーデン / Muv-Luv 少女庭园).

- **Keep story dialogue playing.** When you advance to an unvoiced line, the previous voice line keeps playing. It stops when the next voice line starts or when you leave or skip the scene. This feature is enabled by default, and Chrome saves your preference locally.
- **In-page shortcuts.** Buttons at the bottom right of the game page let you toggle voice continuation and mute. Use **显示网页快捷按钮** (Show in-page shortcuts) in the popup to show or hide them. This setting is enabled by default and saved locally.
- **Mute the game tab.** Click once to mute the current game tab and again to unmute it. Your in-game volume settings are preserved.

You can toggle voice continuation in the extension popup. The bottom-right game controls and the popup's mute switch depend on the game page you open. Unrecognized audio also stops the previous voice line to prevent overlap.

Version 0.5.1 discovers voice continuation paths at game load using audio function structure and call relationships, accommodating changes in function indices and byte addresses. Offline regressions pass using the actual WebAssembly files from FANZA X builds 64, 65, and 65_1. In-game audio on 65_1 is pending verification. Discovery took about 3 seconds in local offline tests. Structural changes to the audio logic that prevent a unique match disable continuation.

## Installation

Option 1: Download the packaged extension (recommended)

1. Open [GitHub Releases](https://github.com/ddddyyyy/muvluv-story-voice-extension/releases) and download the latest `muvluv-story-voice-extension-vX.Y.Z.zip`, then extract it.
2. Open `chrome://extensions` in Chrome, enable **Developer mode**, and select **Load unpacked**. Choose the extracted folder containing `manifest.json`.

Option 2: Use the source code

1. Clone this repository, or select **Code** → **Download ZIP** on GitHub and extract the archive.
2. As above, load the folder containing `manifest.json`.

Then open or refresh the game page. After updating the extension, reload it from `chrome://extensions` and refresh the game page.

## Tests

Run `node --test tests/extension.test.cjs` from the repository root.
