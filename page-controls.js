(() => {
  "use strict";

  if (!/^\/game\/muvluv_ggx_538269\/?$/.test(location.pathname)) return;

  const host = document.createElement("muvluv-audio-controls");
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
    <style>
      :host { all: initial; position: fixed; right: 14px; bottom: 14px; z-index: 2147483647; }
      div { display: flex; gap: 6px; }
      button { display: inline-flex; gap: 4px; align-items: center; padding: 5px 8px;
        border: 1px solid #b1bed6; border-radius: 7px; background: #fffffff2;
        box-shadow: 1px 2px #ed96c1, 0 2px 5px #233b6133; color: #36475e;
        font: 600 12px/1.35 system-ui, sans-serif; cursor: pointer; }
      svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; }
      button[aria-pressed="true"] { color: #0067ae; border-color: #77bced; }
      button:hover:not(:disabled) { background: #e9f6ff; }
      button:focus-visible { outline: 2px solid #007cca; outline-offset: 2px; }
      button:disabled { opacity: .65; cursor: default; }
    </style>
    <div role="group" aria-label="游戏音频快捷控制">
      <button type="button" disabled aria-label="无声台词续播" title="无声台词续播"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 3 12 7-12 7Z"/></svg><span>续播</span></button>
      <button type="button" disabled aria-label="一键静音" title="切换此游戏标签页的声音"><svg aria-hidden="true" viewBox="0 0 20 20"><path d="M2 7h4l5-4v14l-5-4H2Zm12 1 4 4m0-4-4 4"/></svg><span>静音</span></button>
    </div>`;
  const [continuation, mute] = shadow.querySelectorAll("button");
  function showPageControls(enabled) {
    if (!enabled) host.remove();
    else if (!host.isConnected) document.body.append(host);
  }

  function showContinuation(enabled) {
    continuation.setAttribute("aria-pressed", enabled);
    continuation.querySelector("span").textContent = enabled ? "续播：开" : "续播：关";
    continuation.title = "无声台词续播";
  }

  function showMute(muted) {
    mute.setAttribute("aria-pressed", muted);
    mute.querySelector("span").textContent = muted ? "已静音" : "静音";
    mute.title = "切换此游戏标签页的声音";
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
  }).catch(() => { continuation.title = "无法读取续播设置，请刷新页面。"; });
  continuation.addEventListener("click", async (event) => {
    if (!event.isTrusted) return;
    continuation.disabled = true;
    try {
      await chrome.storage.local.set({ continueVoice: continuation.getAttribute("aria-pressed") !== "true" });
    } catch {
      continuation.title = "无法保存续播设置，请重试。";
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
      mute.title = "无法切换静音，请刷新页面。";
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
