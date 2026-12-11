const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const extension = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(extension, file), "utf8");

function load({ framesForImport, audioPaths, binary }) {
  class AudioNode extends EventTarget {
    connect(target) { return target; }
    disconnect() { this.disconnected = true; }
  }

  class GainNode extends AudioNode {}
  class AudioDestinationNode extends AudioNode {}

  class AudioBufferSourceNode extends AudioNode {
    buffer = { duration: 3.5 };
    context = { currentTime: 2 };
    loop = false;
    playbackRate = { value: 1 };
    detune = { value: 0 };
    start(...args) {
      if (args[0] < 0) throw new RangeError("invalid start time");
      this.startedWith = args;
      return "start result";
    }
    stop(...args) { this.stoppedWith = args; }
  }

  const document = new EventTarget();
  let onPreferenceChanged;
  const page = vm.createContext({
    document, AudioNode, AudioBufferSourceNode, CustomEvent, performance,
    location: { pathname: "/Content/Atom" },
    WebAssembly: { instantiate: (_module, imports) => imports },
    framesForImport, resolveMuvluvAudioPaths: () => audioPaths, atob,
  });
  vm.runInContext(`
    Error.captureStackTrace = (target, wrapper) => {
      target.stack = ["Error", ...framesForImport(wrapper.name)
        .map(frame => "    at wasm (" + frame.replace("wasm[", "wasm-function[") + ")")].join("\\n");
    };
  `, page);
  const isolated = vm.createContext({
    document, CustomEvent, location: { pathname: "/Content/Atom" },
    chrome: {
      storage: {
        local: { get: async () => ({ continueVoice: true }) },
        onChanged: { addListener(fn) { onPreferenceChanged = fn; } },
      },
    },
  });
  if (binary) {
    vm.runInContext(read("audio-paths.js"), page);
    vm.runInContext(read("audio-resolver.js"), page);
  }
  vm.runInContext(read("voice-continuation.js"), page);
  vm.runInContext(read("bridge.js"), isolated);

  return {
    AudioBufferSourceNode, GainNode, AudioDestinationNode,
    setContinuation(enabled) {
      onPreferenceChanged({ continueVoice: { newValue: enabled } }, "local");
    },
    instantiateUnity(imports) {
      page.fixtureImports = imports;
      page.fixtureBinary = binary;
      return vm.runInContext("WebAssembly.instantiate(fixtureBinary, fixtureImports)", page);
    },
  };
}

test("restores a disabled preference and applies later changes", async () => {
  const document = new EventTarget();
  const settings = [];
  document.addEventListener("muvluv:continue-voice", (event) => settings.push(event.detail));
  let onChanged;
  vm.runInNewContext(read("bridge.js"), {
    document, CustomEvent, location: { pathname: "/Content/Atom" },
    chrome: { storage: {
      local: { get: async () => ({ continueVoice: false }) },
      onChanged: { addListener(listener) { onChanged = listener; } },
    } },
  });
  await Promise.resolve();
  onChanged({ continueVoice: { newValue: true } }, "local");
  assert.deepEqual(settings, [false, true]);
});

const dispatchFrames = ["wasm[319375]:0x685df40", "wasm[319505]:0x686dde6", "wasm[342551]:0x74929e9"];
const buildPaths = {
  64: {
    sharedAdvance: ["wasm[40604]:0xfbe581", "wasm[167430]:0x3d17987", "wasm[115371]:0x291bf48",
      "wasm[128189]:0x2f6f92a", "wasm[168576]:0x3dd3a0a"],
    voiceAdvance: ["wasm[40604]:0xfbe581", "wasm[167436]:0x3d1a297", "wasm[115371]:0x291c2b3",
      "wasm[128189]:0x2f6f92a", "wasm[168576]:0x3dd3a0a"],
    musicPlay: ["wasm[167422]:0x3d15e7f", "wasm[70173]:0x1898e41"],
  },
  65: {
    sharedAdvance: ["wasm[32248]:0xb6b8e9", "wasm[140706]:0x34e9a0c", "wasm[126515]:0x2d695c4",
      "wasm[130981]:0x2f7b379", "wasm[126444]:0x2d6249e"],
    voiceAdvance: ["wasm[32248]:0xb6b8e9", "wasm[140712]:0x34ec31a", "wasm[126515]:0x2d6992f",
      "wasm[130981]:0x2f7b379", "wasm[126444]:0x2d6249e"],
    musicPlay: ["wasm[140698]:0x34e7f07", "wasm[62141]:0x13a2cca"],
  },
  "65_1": {
    sharedAdvance: ["wasm[68391]:0x16cf36c", "wasm[131235]:0x2ce7c8c", "wasm[121008]:0x28ed47a",
      "wasm[158540]:0x39b768c", "wasm[120937]:0x28e6352"],
    voiceAdvance: ["wasm[68391]:0x16cf36c", "wasm[131241]:0x2cea598", "wasm[121008]:0x28ed7e5",
      "wasm[158540]:0x39b768c", "wasm[120937]:0x28e6352"],
    musicPlay: ["wasm[131227]:0x2ce618b", "wasm[99282]:0x20b22c4"],
  },
};

for (const [build, { sharedAdvance, voiceAdvance, musicPlay }] of Object.entries(buildPaths)) {
  test(`continues, hands off, and clears dialogue on build ${build}`, () => {
    let frames = [];
    const { AudioBufferSourceNode, GainNode, AudioDestinationNode, instantiateUnity, setContinuation } =
      load({ framesForImport: () => frames,
        binary: process.env.MUVLUV_WASM_FIXTURES && fs.readFileSync(path.join(process.env.MUVLUV_WASM_FIXTURES,
          ({64: "WebGL.wasm", 65: "current.wasm", "65_1": "dec5.wasm"})[build])),
        audioPaths: [{
        dispatch: sharedAdvance[0], sharedStop: sharedAdvance[1], voiceStop: voiceAdvance[1],
        callers: [sharedAdvance[2], voiceAdvance[2]], parent: sharedAdvance[3], grandparent: sharedAdvance[4],
        dialogueVolume: ["unused-volume-path"], musicPlay,
      }] });
    const created = [];
    const originals = new Map();
    const clipIds = new Map([[34283, 1], [7144, 2], [778147, 3], [130000, 4]]);
    const durations = new Map([[1, 2.02010416666667], [2, 0.301833333333], [3, 47.0668125], [4, 7.6]]);
    const context = {
      currentTime: 1,
      destination: new AudioDestinationNode(),
      createBufferSource() {
        const source = new AudioBufferSourceNode();
        source.context = this;
        created.push(source);
        return source;
      },
      createGain() {
        return Object.assign(new GainNode(), { gain: { value: 0.1 } });
      },
    };
    const { env } = instantiateUnity({ env: {
      JS_Sound_Load: (_ptr, length) => clipIds.get(length),
      JS_Sound_SetVolume() {},
      StartSampling(channelId) {
        originals.get(channelId).connect(new (class AnalyserNode extends GainNode {})());
      },
      JS_Sound_Play(clipId, channelId) {
        const source = context.createBufferSource();
        source.buffer = { duration: durations.get(clipId) };
        const gain = context.createGain();
        source.connect(gain);
        gain.connect(context.destination);
        originals.set(channelId, source);
        source.start(context.currentTime, 0);
      },
      JS_Sound_Stop(channelId) {
        originals.get(channelId).stop();
        originals.get(channelId).disconnect();
      },
    } });

    env.JS_Sound_Load(0, 34283, 1, 0);
    frames = [];
    env.JS_Sound_Play(1, 4);
    const original = originals.get(4);
    original.connect(new (class AnalyserNode extends GainNode {})());
    original.playbackRate.value = 1.25;
    original.estimatePlaybackPosition = () => 1.125;
    context.currentTime = 2;
    frames = [...dispatchFrames, ...sharedAdvance];
    env.JS_Sound_Stop(4, 0);
    const continued = created.at(-1);
    assert.deepEqual(continued.startedWith, [0, 1.125]);
    assert.equal(continued.playbackRate.value, 1.25);
    assert.equal(continued.stoppedWith, undefined);

    frames = [];
    env.JS_Sound_Load(0, 7144, 1, 8);
    env.JS_Sound_Play(2, 4);
    assert.equal(continued.stoppedWith, undefined);

    env.JS_Sound_Load(0, 778147, 1, 0);
    env.JS_Sound_Play(3, 4);
    assert.equal(continued.stoppedWith, undefined);

    frames = musicPlay;
    env.JS_Sound_Play(4, 4);
    assert.equal(continued.stoppedWith, undefined);
    frames = [];

    env.JS_Sound_Load(0, 130000, 1, 0);
    env.JS_Sound_Play(4, 4);
    assert.deepEqual(continued.stoppedWith, []);
    env.StartSampling(4);
    context.currentTime = 3;
    frames = [...dispatchFrames, ...sharedAdvance];
    env.JS_Sound_Stop(4, 0);
    assert.deepEqual(created.at(-1).startedWith, [0, 1]);
    const lastContinuation = created.at(-1);
    assert.equal(lastContinuation.stoppedWith, undefined);
    setContinuation(false);
    assert.deepEqual(lastContinuation.stoppedWith, []);
    setContinuation(true);

    frames = [];
    env.JS_Sound_Play(4, 4);
    context.currentTime = 4;
    frames = [...dispatchFrames, ...voiceAdvance];
    env.JS_Sound_Stop(4, 0);
    const skipped = created.at(-1);
    assert.deepEqual(skipped.startedWith, [0, 1]);
    frames = [];
    env.JS_Sound_Stop(4, 0);
    assert.deepEqual(skipped.stoppedWith, []);
  });
}

test("manifest references existing files and injects voice continuation into the main world early", () => {
  const manifest = JSON.parse(read("manifest.json"));
  const [main, isolated, pageControls] = manifest.content_scripts;
  assert.equal(manifest.manifest_version, 3);
  assert.equal(main.world, "MAIN");
  assert.equal(main.run_at, "document_start");
  assert.equal(main.all_frames, true);
  assert.deepEqual(main.matches, isolated.matches);
  assert.equal(pageControls.all_frames, undefined);
  for (const file of [manifest.action.default_popup, manifest.background.service_worker,
    ...main.js, ...isolated.js, ...pageControls.js]) {
    assert.ok(read(file).length > 0);
  }
});

test("manifest and toolbar use PNG icons at their declared sizes", () => {
  const { icons, action } = JSON.parse(read("manifest.json"));
  for (const [map, expected] of [[icons, ["16", "32", "48", "128"]], [action.default_icon, ["16", "24", "32"]]]) {
    assert.deepEqual(Object.keys(map), expected);
    for (const [size, file] of Object.entries(map)) {
      assert.equal(path.extname(file), ".png");
      const bytes = fs.readFileSync(path.join(extension, file));
      assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
      assert.equal(bytes.toString("ascii", 12, 16), "IHDR");
      assert.equal(bytes.readUInt32BE(16), Number(size));
      assert.equal(bytes.readUInt32BE(20), Number(size));
    }
  }
});

test("streaming discovery clones the response before native compilation consumes it", async () => {
  let discovered = false;
  const expected = { instance: {} };
  const page = vm.createContext({
    location: { pathname: "/Content/Atom" }, document: new EventTarget(),
    resolveMuvluvAudioPaths(bytes) {
      assert.equal(bytes.byteLength, 4);
      discovered = true;
      return [];
    },
    WebAssembly: {
      async instantiateStreaming(response) {
        await response.arrayBuffer();
        return expected;
      },
    },
  });
  vm.runInContext(read("voice-continuation.js"), page);
  page.response = new Response(new Uint8Array([0, 97, 115, 109]));
  page.imports = { env: { JS_Sound_Play() {}, JS_Sound_Stop() {} } };
  const result = await vm.runInContext("WebAssembly.instantiateStreaming(response, imports)", page);
  assert.equal(result, expected);
  assert.equal(discovered, true);
  assert.equal(page.response.bodyUsed, true);
});

test("all UI locales have complete messages, with English as the Chrome fallback", () => {
  const manifest = JSON.parse(read("manifest.json"));
  assert.equal(manifest.default_locale, "en");
  const locales = fs.readdirSync(path.join(extension, "_locales")).sort();
  assert.deepEqual(locales, ["en", "ja", "ko", "zh_CN", "zh_TW"]);
  const catalog = (locale) => JSON.parse(read(`_locales/${locale}/messages.json`));
  const english = catalog("en");
  const from = (text, regex) => Array.from(text.matchAll(regex), match => match[1]);
  const keys = new Set([
    ...from(JSON.stringify(manifest), /__MSG_(\w+)__/g),
    ...from(read("popup.html"), /data-i18n="(\w+)"/g),
    ...from(read("popup.js") + read("page-controls.js"), /message\("(\w+)"\)/g),
    ...from(read("page-controls.js"), /message\(\w+ \? "(\w+)"/g),
    ...from(read("page-controls.js"), /message\(\w+ \? "\w+" : "(\w+)"/g),
  ]);
  assert.deepEqual(Object.keys(english).sort(), [...keys].sort());
  for (const locale of locales) {
    const messages = catalog(locale);
    assert.deepEqual(Object.keys(messages).sort(), [...keys].sort());
    assert.equal(messages.uiLocale.message, locale.replace("_", "-"));
    for (const key of keys) {
      assert.equal(typeof messages[key].message, "string");
      assert.ok(messages[key].message.trim(), `${locale}/${key}`);
    }
  }
});

test('tab mute accepts both official editions and rejects unrelated senders', async () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.deepEqual(manifest.content_scripts[2].matches, [
    'https://play.games.dmm.co.jp/game/muvluv_ggx_538269*',
    'https://play.games.dmm.com/game/muvluv_gg_879524*',
  ]);
  let listener;
  const calls = [];
  const sandbox = vm.createContext({ chrome: {
    runtime: { id: 'test-id', onMessage: { addListener(fn) { listener = fn; } } },
    tabs: {
      update: async (id, options) => { calls.push([id, options.muted]); return {mutedInfo:{muted:options.muted}}; },
      onUpdated: {addListener() {}},
    },
  }});
  vm.runInContext(read('tab-audio.js'), sandbox);
  for (const url of [
    'https://play.games.dmm.co.jp/game/muvluv_ggx_538269',
    'https://play.games.dmm.com/game/muvluv_gg_879524?source=test',
  ]) {
    const sender = {id:'test-id',frameId:0,url,tab:{id:42}};
    await new Promise(resolve => assert.equal(listener({type:'game-audio',muted:true},sender,resolve),true));
  }
  assert.equal(calls.length,2);
  for (const sender of [
    {id:'test-id',frameId:0,url:'https://example.com/game/muvluv_gg_879524',tab:{id:42}},
    {id:'test-id',frameId:0,url:'https://play.games.dmm.com/game/muvluv_gg_879524fake',tab:{id:42}},
    {id:'other',frameId:0,url:'https://play.games.dmm.com/game/muvluv_gg_879524',tab:{id:42}},
    {id:'test-id',frameId:1,url:'https://play.games.dmm.com/game/muvluv_gg_879524',tab:{id:42}},
  ]) assert.equal(listener({type:'game-audio',muted:true},sender,()=>{}),undefined);
  assert.equal(calls.length,2);
});
