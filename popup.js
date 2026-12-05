"use strict";

const message = key => chrome.i18n.getMessage(key);
document.documentElement.lang = message("uiLocale");
for (const element of document.querySelectorAll("[data-i18n]")) {
  element.textContent = message(element.dataset.i18n);
}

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
    elements.mute.removeAttribute("title");
    elements.mute.disabled = false;
  } catch {
    elements.mute.title = message("muteGameRequired");
  }
  elements.mute.checked = tabMuted;
}
elements.mute.addEventListener("change", () => requestMute(elements.mute.checked));
requestMute();
