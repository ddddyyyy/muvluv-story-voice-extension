# Muv-Luv Girls Garden Story Voice Extension

[简体中文](README.md)

A desktop Chrome extension for Muv-Luv Girls Garden (マブラヴ ガールズガーデン / Muv-Luv 少女庭园), compatible with the [FANZA browser version](https://play.games.dmm.co.jp/game/muvluv_ggx_538269).

- **Keep story dialogue playing.** When you advance to an unvoiced line, the previous voice line keeps playing. It stops when the next voice line starts or when you leave or skip the scene. This feature is enabled by default, and Chrome saves your preference locally.
- **Mute the game tab.** Click once to mute the current game tab and again to unmute it. Your in-game volume settings are preserved.

Both controls are available in the bottom-right corner of the game page and in the extension popup. Unrecognized audio also stops the previous voice line to prevent overlap.

## Installation

1. Clone this repository, or select **Code** → **Download ZIP** on GitHub and extract the archive.
2. Open `chrome://extensions` in Chrome, enable **Developer mode**, and select **Load unpacked**. Choose the folder containing `manifest.json`.
3. Open or refresh the game page. After updating the extension, reload it from `chrome://extensions` and refresh the game page.

## Tests

Run `node --test tests/extension.test.cjs` from the repository root.
