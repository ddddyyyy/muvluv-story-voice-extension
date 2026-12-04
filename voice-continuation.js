(() => {
  "use strict";

  if (location.pathname !== "/Content/Atom") return;

  let continueVoice = true;
  let startingChannel;
  let continued;
  const connections = new WeakMap();
  const lipSyncSources = new WeakSet();
  let startingLipSync = false;

  function clearContinuedVoice() {
    const audio = continued;
    continued = undefined;
    if (!audio) return;
    try {
      audio.source.stop();
    } catch {
      // The source may have reached its natural end.
    } finally {
      audio.gain.disconnect();
    }
  }

  function continuePlaying(channel) {
    const playback = channel?.playback;
    const source = playback?.source.deref();
    if (!source || source.loop || !source.buffer || source.detune.value !== 0
      || playback.duration !== undefined) return;
    const context = source.context;
    const rate = source.playbackRate.value;
    if (!Number.isFinite(rate) || rate <= 0) return;
    const elapsed = context.currentTime - playback.when;
    const offset = typeof source.estimatePlaybackPosition === "function"
      ? source.estimatePlaybackPosition()
      : playback.offset + elapsed * rate;
    if (elapsed < 0 || !Number.isFinite(offset) || offset < 0 || offset >= source.buffer.duration) return;
    const branches = (connections.get(source) ?? []).map((edge) => edge.target.deref()).filter(Boolean);
    // Unity's lip-sync tap reads samples from the source but does not feed the speakers.
    const audibleBranches = branches.filter((node) => node.constructor?.name !== "AnalyserNode"
      || connections.get(node)?.some((edge) => edge.target.deref()));
    const [channelGain] = audibleBranches;
    const outputs = connections.get(channelGain);
    const volume = channelGain?.gain?.value;
    if (audibleBranches.length !== 1 || outputs?.length !== 1 || outputs[0].target.deref() !== context.destination
      || !Number.isFinite(volume) || volume <= 0) return;

    clearContinuedVoice();
    const resumed = context.createBufferSource();
    const gain = context.createGain();
    try {
      resumed.buffer = source.buffer;
      resumed.playbackRate.value = rate;
      gain.gain.value = volume;
      resumed.connect(gain);
      gain.connect(context.destination);
      resumed.addEventListener("ended", () => {
        if (continued?.source === resumed) continued = undefined;
        gain.disconnect();
      }, { once: true });
      resumed.start(0, offset);
      continued = { source: resumed, gain };
    } catch {
      gain.disconnect();
    }
  }

  function callSite(wrapper) {
    const trace = {};
    if (typeof Error.captureStackTrace !== "function") return [];
    const priorLimit = Error.stackTraceLimit;
    try {
      Error.stackTraceLimit = 24;
      Error.captureStackTrace(trace, wrapper);
    } finally {
      Error.stackTraceLimit = priorLimit;
    }
    if (typeof trace.stack !== "string") return [];
    return [...trace.stack.matchAll(/wasm-function\[(\d{1,9})\]:(0x[0-9a-f]{1,12})\)?$/gim)]
      .map((match) => `wasm[${match[1]}]:${match[2]}`);
  }

  function lineAdvanceKind(frames, audioPaths) {
    for (const path of audioPaths) {
      const dispatch = frames.indexOf(path.dispatch);
      if (dispatch < 0) continue;
      const [, manager, caller, parent, grandparent] = frames.slice(dispatch, dispatch + 5);
      if (!path.callers.includes(caller) || parent !== path.parent || grandparent !== path.grandparent) continue;
      if (manager === path.voiceStop) return "voice";
      if (manager === path.sharedStop) return "shared";
    }
    return null;
  }

  function knownClipKind(channel, source) {
    if (source && lipSyncSources.has(source)) return "dialogue";
    if (channel?.music || source?.loop) return "music";
    const load = channel?.clipLoad;
    if (!load || !source?.buffer) return null;
    const milliseconds = Math.round(source.buffer.duration * 1000);
    // These clips shared the same low-level paths in the live FANZA X samples.
    if (load.soundType === 8 && load.byteLength === 7144 && milliseconds === 302) return "effect";
    if (load.soundType !== 0) return null;
    if (load.byteLength === 778147 && milliseconds === 47067) return "effect";
    if (load.byteLength === 34283 && milliseconds === 2020) return "dialogue";
    return null;
  }

  function wrapUnityVolume(original, channels, audioPaths) {
    return function unityAudioVolume(channelId) {
      const result = Reflect.apply(original, this, arguments);
      try {
        const channel = channels.get(channelId);
        // The caller identifies dialogue. The requested gain value is irrelevant.
        if (channel?.playback && !channel.dialogue && performance.now() - channel.playback.observedAt < 100) {
          const frames = callSite(unityAudioVolume);
          if (audioPaths.some((path) => path.dialogueVolume.every((frame) => frames.includes(frame)))) {
            channel.dialogue = true;
            clearContinuedVoice();
          }
        }
      } catch {
        // Keep the result of the native volume call.
      }
      return result;
    };
  }

  function wrapUnityPlay(original, clips, channels, audioPaths) {
    return function unityPlay(clipId, channelId) {
      const previousChannel = startingChannel;
      try {
        const frames = callSite(unityPlay);
        startingChannel = {
          clipLoad: clips.get(clipId),
          music: audioPaths.some((path) => path.musicPlay.every((frame) => frames.includes(frame))),
        };
        channels.set(channelId, startingChannel);
        return Reflect.apply(original, this, arguments);
      } finally {
        startingChannel = previousChannel;
      }
    };
  }

  function wrapUnityStop(original, channels, audioPaths) {
    return function unityStop(channelId, delay) {
      const channel = channels.get(channelId);
      try {
        if (continueVoice) {
          const frames = callSite(unityStop);
          const advance = lineAdvanceKind(frames, audioPaths);
          if (advance) {
            const source = channel?.playback?.source.deref();
            const kind = knownClipKind(channel, source);
            if (delay === 0 && kind !== "effect" && kind !== "music"
              && (kind === "dialogue" || channel?.dialogue || advance === "voice")) {
              continuePlaying(channel);
            }
          } else {
            clearContinuedVoice();
          }
        }
      } catch {
        // Always allow Unity to stop its own audio.
      }
      if (channel) channel.playback = undefined;
      return Reflect.apply(original, this, arguments);
    };
  }

  function wrapUnityPause(original, channels) {
    return function (channelId, paused) {
      const channel = channels.get(channelId);
      const previousChannel = startingChannel;
      if (paused) {
        if (channel) channel.playback = undefined;
      } else {
        startingChannel = channel;
      }
      try {
        return Reflect.apply(original, this, arguments);
      } finally {
        startingChannel = previousChannel;
      }
    };
  }

  function withUnityAudioImports(imports, audioPaths) {
    const envDescriptor = imports && Object.getOwnPropertyDescriptor(imports, "env");
    const env = envDescriptor?.value;
    if (!env) return imports;
    const descriptors = Object.getOwnPropertyDescriptors(env);
    if (!Object.hasOwn(descriptors, "JS_Sound_Play") || !Object.hasOwn(descriptors, "JS_Sound_Stop")) return imports;
    if (typeof descriptors.JS_Sound_Play.value !== "function" || typeof descriptors.JS_Sound_Stop.value !== "function") {
      return imports;
    }
    const clips = new Map();
    const channels = new Map();
    function wrap(name, wrapper) {
      const descriptor = descriptors[name];
      if (typeof descriptor?.value === "function") descriptor.value = wrapper(descriptor.value);
    }
    wrap("JS_Sound_SetVolume", (original) => wrapUnityVolume(original, channels, audioPaths));
    wrap("JS_Sound_Play", (original) => wrapUnityPlay(original, clips, channels, audioPaths));
    wrap("JS_Sound_Stop", (original) => wrapUnityStop(original, channels, audioPaths));
    wrap("JS_Sound_SetPaused", (original) => wrapUnityPause(original, channels));
    wrap("JS_Sound_Load", (original) => function (_ptr, byteLength, _decompress, soundType) {
      const clipId = Reflect.apply(original, this, arguments);
      if (Number.isSafeInteger(clipId) && clipId > 0) {
        clips.set(clipId, { byteLength, soundType });
        if (clips.size > 500) clips.delete(clips.keys().next().value);
      }
      return clipId;
    });
    wrap("JS_Sound_ReleaseInstance", (original) => function (instanceId) {
      clips.delete(instanceId);
      channels.delete(instanceId);
      return Reflect.apply(original, this, arguments);
    });
    wrap("StartSampling", (original) => function (...args) {
      const previous = startingLipSync;
      startingLipSync = true;
      try {
        return Reflect.apply(original, this, args);
      } finally {
        startingLipSync = previous;
      }
    });
    const root = Object.getOwnPropertyDescriptors(imports);
    root.env.value = Object.create(Object.getPrototypeOf(env), descriptors);
    return Object.create(Object.getPrototypeOf(imports), root);
  }

  for (const method of ["instantiate", "instantiateStreaming"]) {
    const original = WebAssembly[method];
    if (typeof original !== "function") continue;
    WebAssembly[method] = function (...args) {
      const audioPaths = [];
      try {
        const imports = args[1];
        if (args.length >= 2) args[1] = withUnityAudioImports(imports, audioPaths);
        if (args[1] !== imports) {
          const discover = (bytes) => audioPaths.push(...resolveMuvluvAudioPaths(bytes));
          if (method === "instantiateStreaming") {
            return Promise.resolve(args[0]).then(response => {
              let preparation;
              try {
                // Clone before the browser consumes the original response.
                preparation = response.clone().arrayBuffer().then(discover).catch(() => {});
              } catch {
                // Native instantiation still reports invalid response errors.
              }
              args[0] = response;
              const result = Reflect.apply(original, this, args);
              return Promise.all([result, preparation]).then(([instance]) => instance);
            });
          } else {
            discover(args[0]);
          }
        }
      } catch {
        // Unrecognized modules retain native playback with continuation disabled.
      }
      return Reflect.apply(original, this, args);
    };
  }

  function observe(prototype, method, afterCall, beforeCall) {
    const original = prototype?.[method];
    if (typeof original !== "function") return;
    try {
      prototype[method] = function (...args) {
        try {
          beforeCall?.(this);
        } catch {
          // Cleanup must never prevent native playback.
        }
        const result = Reflect.apply(original, this, args);
        try {
          afterCall(this, args);
        } catch {
          // Keep the native audio call result if tracking fails.
        }
        return result;
      };
    } catch {
      // Audio methods may be unavailable or read-only.
    }
  }

  function rememberConnection(source, [target, output = 0, input = 0]) {
    if (startingLipSync && target.constructor?.name === "AnalyserNode") {
      lipSyncSources.add(source);
    }
    const edges = (connections.get(source) ?? []).filter((edge) => edge.target.deref());
    if (!edges.some((edge) => edge.target.deref() === target && edge.output === output && edge.input === input)) {
      edges.push({ target: new WeakRef(target), output, input });
    }
    connections.set(source, edges);
  }

  function forgetConnections(source, args) {
    const [target, output, input] = args;
    const edges = connections.get(source);
    if (!edges) return;
    if (!args.length) {
      connections.delete(source);
      return;
    }
    connections.set(source, edges.filter((edge) => {
      const destination = edge.target.deref();
      if (!destination) return false;
      if (typeof target !== "object" || target === null) return edge.output !== target;
      return destination !== target || (output !== undefined && edge.output !== output)
        || (input !== undefined && edge.input !== input);
    }));
  }

  const bufferPrototype = globalThis.AudioBufferSourceNode?.prototype;
  const nodePrototype = globalThis.AudioNode?.prototype;
  observe(nodePrototype, "connect", rememberConnection);
  observe(nodePrototype, "disconnect", forgetConnections);
  observe(bufferPrototype, "start", (source, args) => {
    if (!startingChannel) return;
    startingChannel.playback = {
      source: new WeakRef(source),
      when: Math.max(args[0] ?? 0, source.context.currentTime),
      observedAt: performance.now(),
      offset: args[1] ?? 0,
      duration: args[2],
    };
  }, (source) => {
    if (!continued || source === continued.source) return;
    const kind = knownClipKind(startingChannel, source);
    if (kind !== "effect" && kind !== "music") clearContinuedVoice();
  });

  document.addEventListener("muvluv:continue-voice", (event) => {
    if (typeof event.detail !== "boolean") return;
    continueVoice = event.detail;
    if (!continueVoice) clearContinuedVoice();
  });
  globalThis.addEventListener?.("pagehide", clearContinuedVoice);
})();
