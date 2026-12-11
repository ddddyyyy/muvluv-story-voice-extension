(() => {
  "use strict";

  if (!/^\/game\/(?:muvluv_ggx_538269|muvluv_gg_879524)\/?$/.test(location.pathname)) return;

  const message = key => chrome.i18n.getMessage(key);
  const host = document.createElement("muvluv-audio-controls");
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
    <style>
      :host { all: initial; position: fixed; right: 14px; bottom: 14px; max-width: calc(100vw - 28px); z-index: 2147483647; }
      div { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
      span { min-width: 0; overflow-wrap: anywhere; }
      button { display: inline-flex; gap: 4px; align-items: center; max-width: 100%; padding: 5px 8px;
        box-sizing: border-box; text-align: start;
        border: 1px solid #b1bed6; border-radius: 7px; background: #fffffff2;
        box-shadow: 1px 2px #ed96c1, 0 2px 5px #233b6133; color: #36475e;
        font: 600 12px/1.35 system-ui, sans-serif; cursor: pointer; }
      svg { flex: 0 0 14px; width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; }
      button[aria-pressed="true"] { color: #0067ae; border-color: #77bced; }
      button:hover:not(:disabled) { background: #e9f6ff; }
      button:focus-visible { outline: 2px solid #007cca; outline-offset: 2px; }
      button:disabled { opacity: .65; cursor: default; }
    </style>
    <div role="group">
      <button type="button" disabled><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 3 12 7-12 7Z"/></svg><span></span></button>
      <button type="button" disabled><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M2 7h4l5-4v14l-5-4H2Zm12 1 4 4m0-4-4 4"/></svg><span></span></button>
    </div>`;
  const group = shadow.querySelector('[role="group"]');
  group.lang = message("uiLocale");
  group.setAttribute("aria-label", message("pageControlGroup"));
  const [continuation, mute] = shadow.querySelectorAll("button");
  continuation.setAttribute("aria-label", message("pageContinueLabel"));
  mute.setAttribute("aria-label", message("pageMuteLabel"));
  showContinuation(true);
  mute.querySelector("span").textContent = message("pageMute");
  mute.title = message("pageMuteLabel");
  function showPageControls(enabled) {
    if (!enabled) host.remove();
    else if (!host.isConnected) document.body.append(host);
  }

  function showContinuation(enabled) {
    continuation.setAttribute("aria-pressed", enabled);
    continuation.querySelector("span").textContent = message(enabled ? "pageContinueOn" : "pageContinueOff");
    continuation.title = message("pageContinueLabel");
  }

  function showMute(muted) {
    mute.setAttribute("aria-pressed", muted);
    mute.querySelector("span").textContent = message(muted ? "pageMuted" : "pageMute");
    mute.title = message("pageMuteLabel");
    mute.disabled = false;
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.showPageControls) showPageControls(changes.showPageControls.newValue !== false);
    if (changes.continueVoice) showContinuation(changes.continueVoice.newValue !== false);
  });
  chrome.storage.local.get({ continueVoice: true, showPageControls: true }).then(({ continueVoice, showPageControls: visible }) => {
    showPageControls(visible !== false);
    showContinuation(continueVoice !== false);
    continuation.disabled = false;
  }).catch(() => { continuation.title = message("pageContinueError"); });
  continuation.addEventListener("click", async (event) => {
    if (!event.isTrusted) return;
    continuation.disabled = true;
    try {
      await chrome.storage.local.set({ continueVoice: continuation.getAttribute("aria-pressed") !== "true" });
    } catch {
      continuation.title = message("pageContinueSaveError");
    } finally {
      continuation.disabled = false;
    }
  });

  async function requestMute(muted) {
    try {
      const result = await chrome.runtime.sendMessage({ type: "game-audio", muted });
      if (typeof result?.muted !== "boolean") throw new Error();
      showMute(result.muted);
    } catch {
      mute.title = message("pageMuteError");
      mute.disabled = !mute.hasAttribute("aria-pressed");
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message?.type === "game-audio-changed" && typeof message.muted === "boolean") showMute(message.muted);
    if (message?.type !== "popup-game-audio") return;
    chrome.runtime.sendMessage({ type: "game-audio", muted: message.muted }).then(reply, () => reply({}));
    return true;
  });
  mute.addEventListener("click", (event) => {
    if (!event.isTrusted) return;
    mute.disabled = true;
    requestMute(mute.getAttribute("aria-pressed") !== "true");
  });
  requestMute();
})();
