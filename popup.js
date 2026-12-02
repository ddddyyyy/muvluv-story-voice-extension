"use strict";

const elements = {
  continueVoice: document.getElementById("continueVoice"),
  mute: document.getElementById("mute"),
};
function bindPreference(key, checkbox) {
  let saved = true;
  function apply(value) {
    saved = value !== false;
    checkbox.checked = saved;
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[key]) apply(changes[key].newValue);
  });
  chrome.storage.local.get({ [key]: true }).then(values => {
    apply(values[key]);
    checkbox.disabled = false;
  }).catch(() => {});
  checkbox.addEventListener("change", async () => {
    checkbox.disabled = true;
    try {
      await chrome.storage.local.set({ [key]: checkbox.checked });
    } catch {
      checkbox.checked = saved;
    } finally {
      checkbox.disabled = false;
    }
  });
}
bindPreference("continueVoice", elements.continueVoice);
bindPreference("showPageControls", document.getElementById("showPageControls"));
let tabMuted = false;
async function requestMute(muted) {
  elements.mute.disabled = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const result = await chrome.tabs.sendMessage(tab.id, { type: "popup-game-audio", muted }, { frameId: 0 });
    if (typeof result?.muted !== "boolean") throw new Error();
    tabMuted = result.muted;
    elements.mute.disabled = false;
  } catch {
    elements.mute.title = "请打开 FANZA X 游戏页后重试。";
  }
  elements.mute.checked = tabMuted;
}
elements.mute.addEventListener("change", () => requestMute(elements.mute.checked));
requestMute();
