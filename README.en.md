# Muv-Luv Girls Garden Story Voice Extension

[简体中文](README.md)

A desktop Chrome extension for the browser version of Muv-Luv Girls Garden (マブラヴ ガールズガーデン / Muv-Luv 少女庭园).

- **Keep story dialogue playing.** When you advance to an unvoiced line, the previous voice line keeps playing. It stops when the next voice line starts or when you leave or skip the scene. This feature is enabled by default, and Chrome saves your preference locally.
- **Mute the game tab.** Click once to mute the current game tab and again to unmute it. Your in-game volume settings are preserved.

You can toggle voice continuation in the extension popup. The bottom-right game controls and the popup's mute switch depend on the game page you open. Unrecognized audio also stops the previous voice line to prevent overlap.

Version 0.4.9 retains compatibility with FANZA X builds 64 and 65. A user confirmed voice continuation in-game on build 65. If you loaded a temporary debug build, reload the extension from the browser's extensions page, then refresh the game tab to clear the debug overlay.

## Installation

Option 1: Download the packaged extension (recommended)

1. Open [GitHub Releases](https://github.com/ddddyyyy/muvluv-story-voice-extension/releases) and download the latest `muvluv-story-voice-extension-vX.Y.Z.zip`, then extract it. This archive is built automatically by GitHub Actions whenever a version tag is pushed.
2. Open `chrome://extensions` in Chrome, enable **Developer mode**, and select **Load unpacked**. Choose the extracted folder containing `manifest.json`.

Option 2: Use the source code

1. Clone this repository, or select **Code** → **Download ZIP** on GitHub and extract the archive.
2. As above, load the folder containing `manifest.json`.

Then open or refresh the game page. After updating the extension, reload it from `chrome://extensions` and refresh the game page.

## Tests

Run `node --test tests/extension.test.cjs` from the repository root.

## Releases

Push a `v*` tag (e.g. `v0.4.8`, matching the `version` field in `manifest.json`) to automatically run tests, package the extension, and publish it to [GitHub Releases](https://github.com/ddddyyyy/muvluv-story-voice-extension/releases). See `.github/workflows/release.yml` for the workflow.
