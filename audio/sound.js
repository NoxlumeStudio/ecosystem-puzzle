// Web Audio procedural BGM & SE engine for Cosmic Ecosystem Lab.
// Warm acoustic/storybook synthesis with botanical & cosmic conservatory character.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EcosystemAudio = api;
})(globalThis, function () {
  'use strict';

  const STORAGE_KEY = 'ecosystem.audio.v2';

  const DEFAULTS = Object.freeze({
    master: 0.4,
    bgm: 0.4,
    se: 0.45,
    muted: false,
    bgmMuted: false,
    seMuted: false,
  });

  const THEME_LABELS = Object.freeze({
    lab: '研究室のワルツ',
    mystery: '標本箱のなぞ',
    cosmos: '星の箱庭',
    observe: 'いのちの連鎖',
    story: '博士とピピの研究日誌',
    ending: 'あたらしい地球へ',
  });

  const clamp01 = (n) => {
    const v = Number(n);
    if (!Number.isFinite(v)) return 0;
    return Math.max(0, Math.min(1, v));
  };

  const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // ── Musical Score Definitions ──
  // Each theme uses a seamless loop measured in beats (step = 0.5 beat = eighth note).
  // Notes are MIDI numbers; null = rest.

  const THEMES = {
    // 1. Cozy botanical lab waltz (F major, 3/4, 16 bars = 48 beats = 96 eighth steps)
    lab: {
      bpm: 98,
      beatsPerBar: 3,
      stepsPerBeat: 2,
      totalSteps: 96,
      chords: [
        // 16 bars, each chord has [bass, ...voicing]
        [53, 60, 64, 69], // Fmaj7
        [52, 60, 64, 67], // C/E
        [50, 57, 60, 65], // Dm7
        [46, 58, 62, 65], // Bbmaj7
        [43, 55, 58, 62], // Gm7
        [48, 58, 60, 65], // C7sus4
        [53, 60, 64, 69], // Fmaj7
        [48, 58, 62, 64], // C9
        [46, 57, 62, 65], // Bbmaj7
        [45, 57, 60, 64], // Am7
        [43, 53, 58, 62], // Gm7
        [48, 55, 58, 64], // C7
        [50, 57, 60, 65], // Dm7
        [43, 53, 58, 62], // Gm7
        [48, 58, 60, 65], // C7sus4
        [53, 57, 60, 64], // Fmaj7
      ],
      // step -> [midi, durationBeats, velocity]
      melody: {
        0: [72, 1.0, 0.72], 2: [74, 0.5, 0.6], 3: [76, 0.5, 0.65], 4: [77, 1.0, 0.76],
        6: [76, 1.5, 0.7], 9: [72, 0.5, 0.58], 10: [74, 1.0, 0.64],
        12: [72, 1.0, 0.68], 14: [69, 1.0, 0.62], 16: [65, 1.0, 0.58],
        18: [69, 1.5, 0.7], 21: [70, 0.5, 0.6], 22: [72, 1.0, 0.66],
        24: [70, 1.0, 0.68], 26: [69, 0.5, 0.58], 27: [67, 0.5, 0.58], 28: [69, 1.0, 0.64],
        30: [67, 1.5, 0.66], 33: [72, 0.5, 0.6], 34: [74, 1.0, 0.68],
        36: [77, 1.5, 0.74], 39: [76, 0.5, 0.62], 40: [72, 1.0, 0.66],
        42: [74, 2.0, 0.66], 46: [72, 1.0, 0.6],
        // B section (bars 9-16)
        48: [77, 1.0, 0.74], 50: [79, 0.5, 0.64], 51: [81, 0.5, 0.68], 52: [77, 1.0, 0.72],
        54: [76, 1.5, 0.7], 57: [72, 0.5, 0.6], 58: [76, 1.0, 0.66],
        60: [74, 1.0, 0.7], 62: [72, 0.5, 0.6], 63: [70, 0.5, 0.6], 64: [69, 1.0, 0.65],
        66: [67, 1.5, 0.66], 69: [70, 0.5, 0.6], 70: [72, 1.0, 0.66],
        72: [74, 1.0, 0.72], 74: [72, 0.5, 0.6], 75: [69, 0.5, 0.6], 76: [65, 1.0, 0.64],
        78: [67, 1.0, 0.66], 80: [69, 1.0, 0.64], 82: [70, 1.0, 0.68],
        84: [72, 1.5, 0.72], 87: [74, 0.5, 0.62], 88: [76, 1.0, 0.68],
        90: [77, 2.5, 0.74],
      },
      sparkle: {
        0: 84, 4: 81, 12: 81, 18: 82, 24: 79, 36: 89, 42: 86,
        48: 89, 54: 88, 60: 86, 66: 84, 72: 86, 84: 84, 90: 89, 92: 84,
      },
      style: 'waltz',
    },

    // 2. Curious scientific specimen box (D Dorian, 3/4, 16 bars = 96 steps)
    mystery: {
      bpm: 92,
      beatsPerBar: 3,
      stepsPerBeat: 2,
      totalSteps: 96,
      chords: [
        [50, 57, 60, 64], // Dm9
        [50, 59, 62, 64], // G13/D
        [50, 57, 60, 64], // Dm9
        [45, 55, 60, 64], // Am7
        [46, 57, 62, 65], // Bbmaj7
        [48, 57, 60, 64], // C6
        [50, 57, 60, 64], // Dm9
        [45, 55, 62, 64], // A7sus4
        [53, 60, 64, 69], // Fmaj7
        [52, 59, 62, 67], // Em7
        [50, 57, 60, 65], // Dm7
        [43, 53, 59, 62], // G7
        [46, 57, 62, 65], // Bbmaj7
        [43, 53, 58, 62], // Gm7
        [45, 55, 61, 64], // A7
        [50, 57, 60, 64], // Dm9
      ],
      melody: {
        0: [74, 1.0, 0.66], 2: [76, 0.5, 0.56], 3: [77, 0.5, 0.6], 4: [76, 1.0, 0.64],
        6: [74, 1.0, 0.62], 8: [71, 1.0, 0.58], 10: [69, 1.0, 0.58],
        12: [72, 1.5, 0.66], 15: [74, 0.5, 0.58], 16: [76, 1.0, 0.64],
        18: [72, 2.0, 0.64], 22: [69, 1.0, 0.56],
        24: [74, 1.0, 0.68], 26: [77, 1.0, 0.64], 28: [76, 1.0, 0.64],
        30: [72, 1.5, 0.66], 33: [74, 0.5, 0.58], 34: [72, 1.0, 0.62],
        36: [69, 2.0, 0.66], 40: [72, 1.0, 0.6],
        42: [74, 1.5, 0.66], 45: [76, 0.5, 0.58], 46: [72, 1.0, 0.6],
        // B section
        48: [81, 1.0, 0.7], 50: [79, 0.5, 0.6], 51: [77, 0.5, 0.6], 52: [76, 1.0, 0.66],
        54: [74, 1.5, 0.66], 57: [71, 0.5, 0.58], 58: [74, 1.0, 0.62],
        60: [76, 1.0, 0.68], 62: [74, 0.5, 0.6], 63: [72, 0.5, 0.6], 64: [69, 1.0, 0.62],
        66: [71, 2.0, 0.64], 70: [74, 1.0, 0.6],
        72: [77, 1.5, 0.7], 75: [76, 0.5, 0.6], 76: [74, 1.0, 0.66],
        78: [72, 1.0, 0.64], 80: [70, 1.0, 0.62], 82: [69, 1.0, 0.62],
        84: [73, 1.5, 0.66], 87: [74, 0.5, 0.6], 88: [76, 1.0, 0.64],
        90: [74, 2.5, 0.7],
      },
      sparkle: {
        0: 86, 2: 81, 6: 83, 12: 84, 18: 88, 24: 86, 30: 84, 36: 81,
        48: 88, 54: 86, 60: 84, 66: 83, 72: 89, 78: 86, 84: 85, 90: 86,
      },
      style: 'clockwork',
    },

    // 3. Starry observatory finale (G Major, 4/4, 16 bars = 64 beats = 128 steps)
    cosmos: {
      bpm: 94,
      beatsPerBar: 4,
      stepsPerBeat: 2,
      totalSteps: 128,
      chords: [
        [43, 55, 59, 62, 66], // Gmaj7
        [42, 54, 57, 62, 66], // D/F#
        [40, 55, 59, 62, 66], // Em9
        [48, 55, 59, 64, 67], // Cmaj7
        [45, 55, 60, 64, 67], // Am7
        [50, 57, 60, 67, 69], // D7sus4
        [43, 55, 59, 62, 66], // Gmaj7
        [50, 57, 62, 66, 69], // D6
        [48, 55, 59, 64, 67], // Cmaj7
        [47, 54, 59, 62, 66], // Bm7
        [45, 55, 60, 64, 67], // Am7
        [50, 57, 60, 66, 69], // D7
        [40, 55, 59, 62, 66], // Em9
        [48, 55, 59, 64, 67], // Cmaj7
        [50, 57, 60, 67, 69], // D7sus4
        [43, 55, 59, 62, 66], // Gmaj7
      ],
      melody: {
        0: [74, 1.5, 0.72], 3: [76, 0.5, 0.62], 4: [78, 1.0, 0.7], 6: [79, 1.0, 0.74],
        8: [78, 1.5, 0.7], 11: [74, 0.5, 0.6], 12: [71, 2.0, 0.66],
        16: [74, 1.0, 0.68], 18: [76, 1.0, 0.68], 20: [79, 1.5, 0.74], 23: [78, 0.5, 0.62],
        24: [76, 2.5, 0.7], 30: [74, 1.0, 0.62],
        32: [72, 1.5, 0.7], 35: [74, 0.5, 0.62], 36: [76, 1.0, 0.68], 38: [79, 1.0, 0.72],
        40: [78, 2.0, 0.7], 44: [74, 1.5, 0.66], 47: [76, 0.5, 0.6],
        48: [79, 2.0, 0.74], 52: [78, 1.0, 0.68], 54: [74, 1.0, 0.64],
        56: [76, 3.0, 0.68],
        // B section
        64: [83, 1.5, 0.76], 67: [81, 0.5, 0.64], 68: [79, 1.0, 0.72], 70: [76, 1.0, 0.68],
        72: [78, 1.5, 0.72], 75: [74, 0.5, 0.62], 76: [71, 2.0, 0.66],
        80: [76, 1.5, 0.72], 83: [74, 0.5, 0.62], 84: [72, 1.0, 0.68], 86: [71, 1.0, 0.66],
        88: [74, 2.5, 0.72], 94: [76, 1.0, 0.64],
        96: [79, 1.5, 0.74], 99: [78, 0.5, 0.64], 100: [76, 1.0, 0.7], 102: [74, 1.0, 0.68],
        104: [76, 1.5, 0.72], 107: [79, 0.5, 0.66], 108: [83, 2.0, 0.76],
        112: [81, 1.5, 0.72], 115: [79, 0.5, 0.64], 116: [78, 1.0, 0.68], 118: [74, 1.0, 0.64],
        120: [79, 3.5, 0.76],
      },
      sparkle: {
        0: 91, 4: 86, 8: 90, 16: 86, 24: 88, 28: 83, 32: 88, 40: 90,
        48: 91, 52: 86, 64: 95, 68: 91, 72: 90, 80: 88, 88: 90, 96: 91, 104: 95, 112: 93, 120: 91, 124: 86,
      },
      style: 'cosmos',
    },

    // 4. Lively ecosystem observation (C Major, 4/4, 8 bars = 32 beats = 64 steps)
    observe: {
      bpm: 118,
      beatsPerBar: 4,
      stepsPerBeat: 2,
      totalSteps: 64,
      chords: [
        [48, 60, 64, 67], // C
        [47, 59, 62, 67], // G/B
        [45, 57, 60, 64], // Am
        [41, 57, 60, 65], // F
        [50, 57, 60, 65], // Dm7
        [43, 55, 59, 65], // G7
        [40, 55, 59, 64], // Em7
        [43, 55, 60, 62], // G7sus4
      ],
      melody: {
        0: [72, 0.5, 0.74], 1: [74, 0.5, 0.62], 2: [76, 0.5, 0.7], 4: [79, 1.0, 0.76], 6: [76, 0.5, 0.64], 7: [74, 0.5, 0.6],
        8: [71, 0.5, 0.68], 10: [74, 0.5, 0.66], 12: [79, 1.0, 0.74], 14: [74, 1.0, 0.66],
        16: [76, 0.5, 0.72], 17: [79, 0.5, 0.64], 18: [81, 0.5, 0.72], 20: [79, 1.0, 0.72], 22: [76, 0.5, 0.64], 23: [72, 0.5, 0.6],
        24: [74, 1.0, 0.7], 26: [72, 0.5, 0.62], 27: [69, 0.5, 0.62], 28: [72, 1.5, 0.68],
        32: [74, 0.5, 0.72], 33: [76, 0.5, 0.64], 34: [77, 0.5, 0.72], 36: [81, 1.0, 0.76], 38: [77, 0.5, 0.64], 39: [74, 0.5, 0.62],
        40: [79, 1.0, 0.74], 42: [77, 0.5, 0.64], 43: [76, 0.5, 0.64], 44: [74, 1.5, 0.7],
        48: [76, 0.5, 0.7], 50: [79, 0.5, 0.72], 52: [83, 1.0, 0.76], 54: [81, 0.5, 0.66], 55: [79, 0.5, 0.64],
        56: [76, 1.0, 0.7], 58: [74, 1.0, 0.66], 60: [72, 1.5, 0.72],
      },
      sparkle: {
        0: 84, 4: 88, 12: 86, 16: 88, 20: 91, 28: 89, 32: 86, 36: 89, 40: 91, 48: 88, 52: 95, 60: 84,
      },
      style: 'observe',
    },

    // 5. Warm whimsical storybook conversation (Eb Major, 4/4, 8 bars = 64 steps)
    story: {
      bpm: 86,
      beatsPerBar: 4,
      stepsPerBeat: 2,
      totalSteps: 64,
      chords: [
        [51, 58, 62, 67], // Ebmaj7
        [50, 58, 62, 65], // Bb/D
        [48, 58, 62, 63], // Cm9
        [44, 55, 60, 63], // Abmaj7
        [46, 56, 60, 65], // Fm7/Bb -> Bb9sus4
        [46, 56, 62, 65], // Bb7
        [51, 58, 62, 67], // Ebmaj7
        [46, 58, 62, 65], // Bb
      ],
      melody: {
        0: [75, 1.5, 0.64], 3: [77, 0.5, 0.56], 4: [79, 1.5, 0.66], 7: [75, 0.5, 0.54],
        8: [74, 2.0, 0.64], 12: [70, 1.5, 0.58],
        16: [72, 1.5, 0.64], 19: [74, 0.5, 0.56], 20: [75, 1.0, 0.64], 22: [79, 1.0, 0.66],
        24: [77, 2.5, 0.64], 30: [75, 1.0, 0.58],
        32: [77, 1.5, 0.66], 35: [79, 0.5, 0.58], 36: [80, 1.0, 0.68], 38: [77, 1.0, 0.62],
        40: [75, 1.5, 0.64], 43: [74, 0.5, 0.56], 44: [70, 2.0, 0.6],
        48: [75, 1.5, 0.66], 51: [77, 0.5, 0.58], 52: [79, 2.0, 0.68],
        56: [77, 2.0, 0.62], 60: [74, 1.5, 0.58],
      },
      sparkle: {
        0: 87, 8: 86, 16: 84, 24: 87, 32: 89, 40: 86, 48: 91, 56: 86,
      },
      style: 'story',
    },

    // 6. Heartwarming starry earth ending (F Major Lydian, 4/4, 8 bars = 64 steps)
    ending: {
      bpm: 82,
      beatsPerBar: 4,
      stepsPerBeat: 2,
      totalSteps: 64,
      chords: [
        [53, 60, 64, 69], // Fmaj7
        [53, 59, 62, 67], // G/F
        [52, 59, 62, 67], // Em7
        [45, 57, 60, 64], // Am7
        [50, 57, 60, 65], // Dm7
        [43, 53, 58, 62], // Gm7
        [48, 58, 60, 65], // C9sus4
        [53, 60, 64, 69], // Fmaj7
      ],
      melody: {
        0: [77, 2.0, 0.72], 4: [76, 1.0, 0.66], 6: [72, 1.0, 0.64],
        8: [74, 2.0, 0.7], 12: [79, 1.5, 0.72], 15: [76, 0.5, 0.6],
        16: [74, 1.5, 0.68], 19: [72, 0.5, 0.6], 20: [71, 2.0, 0.66],
        24: [72, 2.5, 0.7], 30: [76, 1.0, 0.64],
        32: [77, 1.5, 0.74], 35: [79, 0.5, 0.64], 36: [81, 2.0, 0.76],
        40: [79, 1.5, 0.72], 43: [77, 0.5, 0.64], 44: [74, 2.0, 0.68],
        48: [76, 1.5, 0.72], 51: [74, 0.5, 0.62], 52: [72, 1.0, 0.66], 54: [74, 1.0, 0.68],
        56: [77, 3.5, 0.76],
      },
      sparkle: {
        0: 89, 4: 84, 8: 91, 12: 86, 16: 88, 24: 84, 28: 88, 32: 93, 36: 89, 40: 91, 48: 88, 52: 84, 56: 89, 60: 93,
      },
      style: 'ending',
    },
  };

  function createAudioController({ storage = null } = {}) {
    let settings = { ...DEFAULTS };
    let persistent = !!storage;

    try {
      const raw = storage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.schema === 1) {
          if (parsed.master !== undefined) settings.master = clamp01(parsed.master);
          if (parsed.bgm !== undefined) settings.bgm = clamp01(parsed.bgm);
          if (parsed.se !== undefined) settings.se = clamp01(parsed.se);
          if (typeof parsed.muted === 'boolean') settings.muted = parsed.muted;
          if (typeof parsed.bgmMuted === 'boolean') settings.bgmMuted = parsed.bgmMuted;
          if (typeof parsed.seMuted === 'boolean') settings.seMuted = parsed.seMuted;
        }
      }
    } catch {
      persistent = false;
    }

    const listeners = new Set();
    let ctx = null;
    let masterGain = null;
    let bgmBus = null;
    let bgmDuckGain = null;
    let seBus = null;
    let bgmReverbInput = null;
    let seReverbInput = null;
    let noiseBuffer = null;

    let unlocked = false;
    let desiredTheme = 'lab';
    let activeTrack = null;
    let lastSeTime = Object.create(null);

    function emit() {
      const snap = getState();
      listeners.forEach((fn) => {
        try {
          fn(snap);
        } catch {
          // ignore listener errors
        }
      });
    }

    function persist() {
      if (!persistent) return;
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify({ schema: 1, ...settings }));
      } catch {
        persistent = false;
      }
    }

    function effectiveMaster() {
      return settings.muted ? 0 : settings.master;
    }
    function effectiveBgm() {
      return settings.bgmMuted ? 0 : settings.bgm;
    }
    function effectiveSe() {
      return settings.seMuted ? 0 : settings.se;
    }

    const taper = (v) => (v <= 0 ? 0 : Math.pow(v, 1.35));

    function applyGains(immediate = false) {
      if (!ctx || !masterGain || !bgmBus || !seBus) return;
      const now = ctx.currentTime;
      const m = taper(effectiveMaster()) * 0.75;
      const b = taper(effectiveBgm()) * 0.85;
      const s = taper(effectiveSe()) * 0.95;
      if (immediate) {
        masterGain.gain.setValueAtTime(m, now);
        bgmBus.gain.setValueAtTime(b, now);
        seBus.gain.setValueAtTime(s, now);
      } else {
        masterGain.gain.setTargetAtTime(m, now, 0.03);
        bgmBus.gain.setTargetAtTime(b, now, 0.04);
        seBus.gain.setTargetAtTime(s, now, 0.02);
      }
    }

    function buildNoiseBuffer(audioCtx) {
      const len = Math.floor(audioCtx.sampleRate * 0.6);
      const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      return buf;
    }

    function ensureContext() {
      if (ctx) return ctx;
      const AC =
        typeof window !== 'undefined' &&
        (window.AudioContext || window.webkitAudioContext);
      if (!AC) return null;

      ctx = new AC();
      noiseBuffer = buildNoiseBuffer(ctx);

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.006;
      compressor.release.value = 0.16;
      compressor.connect(ctx.destination);

      masterGain = ctx.createGain();
      masterGain.connect(compressor);

      bgmDuckGain = ctx.createGain();
      bgmDuckGain.gain.value = 1;
      bgmDuckGain.connect(masterGain);

      bgmBus = ctx.createGain();
      bgmBus.connect(bgmDuckGain);

      seBus = ctx.createGain();
      seBus.connect(masterGain);

      // Cozy conservatory stereo-like dual feedback delay reverb (routed into bgmBus)
      bgmReverbInput = ctx.createGain();
      bgmReverbInput.gain.value = 0.22;

      const d1 = ctx.createDelay(0.6);
      const d2 = ctx.createDelay(0.6);
      d1.delayTime.value = 0.21;
      d2.delayTime.value = 0.31;

      const lp1 = ctx.createBiquadFilter();
      lp1.type = 'lowpass';
      lp1.frequency.value = 2200;

      const lp2 = ctx.createBiquadFilter();
      lp2.type = 'lowpass';
      lp2.frequency.value = 1850;

      const fb1 = ctx.createGain();
      const fb2 = ctx.createGain();
      fb1.gain.value = 0.32;
      fb2.gain.value = 0.29;

      bgmReverbInput.connect(d1);
      bgmReverbInput.connect(d2);
      d1.connect(lp1);
      lp1.connect(fb1);
      fb1.connect(d2);
      d2.connect(lp2);
      lp2.connect(fb2);
      fb2.connect(d1);

      lp1.connect(bgmBus);
      lp2.connect(bgmBus);

      // Clean short reverb send for SE (routed strictly into seBus)
      seReverbInput = ctx.createGain();
      seReverbInput.gain.value = 0.18;
      const seDelay = ctx.createDelay(0.4);
      seDelay.delayTime.value = 0.14;
      const seLp = ctx.createBiquadFilter();
      seLp.type = 'lowpass';
      seLp.frequency.value = 2400;
      const seFb = ctx.createGain();
      seFb.gain.value = 0.24;
      seReverbInput.connect(seDelay);
      seDelay.connect(seLp);
      seLp.connect(seFb);
      seFb.connect(seDelay);
      seLp.connect(seBus);

      applyGains(true);
      return ctx;
    }

    function duckBgm(amount = 0.32, holdSeconds = 1.45) {
      if (!ctx || !bgmDuckGain) return;
      const now = ctx.currentTime;
      bgmDuckGain.gain.cancelScheduledValues(now);
      bgmDuckGain.gain.setTargetAtTime(amount, now, 0.04);
      bgmDuckGain.gain.setTargetAtTime(1, now + holdSeconds, 0.32);
    }

    // ── Warm Acoustic Instrument Voices ──

    function playMarimba(dest, midi, time, dur, vel = 0.65) {
      const freq = midiToFreq(midi);
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const g = ctx.createGain();
      const og = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 4, time);

      const peak = vel * 0.28;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.009);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.14), time + Math.min(dur, 0.42));
      g.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.28, dur * 1.05));

      og.gain.setValueAtTime(0.0001, time);
      og.gain.linearRampToValueAtTime(peak * 0.18, time + 0.004);
      og.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

      osc.connect(g);
      overtone.connect(og);
      og.connect(g);
      g.connect(dest);

      osc.start(time);
      overtone.start(time);
      const stopAt = time + Math.max(0.35, dur * 1.15) + 0.05;
      osc.stop(stopAt);
      overtone.stop(time + 0.07);
    }

    function playCelesta(dest, midi, time, dur, vel = 0.42) {
      const freq = midiToFreq(midi);
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      const g2 = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2.0, time);

      const peak = vel * 0.16;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.6, dur * 1.4));

      g2.gain.setValueAtTime(0.0001, time);
      g2.gain.linearRampToValueAtTime(peak * 0.28, time + 0.005);
      g2.gain.exponentialRampToValueAtTime(0.0001, time + 0.25);

      osc1.connect(g);
      osc2.connect(g2);
      g2.connect(g);
      g.connect(dest);
      if (bgmReverbInput) g.connect(bgmReverbInput);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + Math.max(0.65, dur * 1.45) + 0.04);
      osc2.stop(time + 0.3);
    }

    function playFeltChord(dest, notes, time, dur, vel = 0.24) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1150, time);
      lp.frequency.exponentialRampToValueAtTime(640, time + dur);

      const g = ctx.createGain();
      const peak = (vel * 0.22) / Math.max(1, Math.sqrt(notes.length));
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.035);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.45), time + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.08);

      lp.connect(g);
      g.connect(dest);

      for (let i = 0; i < notes.length; i++) {
        const osc = ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(midiToFreq(notes[i]), time);
        osc.detune.setValueAtTime((i - 1) * 2.2, time);
        osc.connect(lp);
        osc.start(time);
        osc.stop(time + dur + 0.12);
      }
    }

    function playBass(dest, midi, time, dur, vel = 0.55) {
      const freq = midiToFreq(midi);
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, time);

      const peak = vel * 0.3;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.015);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.25), time + dur * 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.06);

      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);

      osc.start(time);
      osc.stop(time + dur + 0.1);
    }

    function playFlute(dest, midi, time, dur, vel = 0.52) {
      const freq = midiToFreq(midi);
      const osc = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      vib.type = 'sine';
      vib.frequency.setValueAtTime(5.1, time);
      vibGain.gain.setValueAtTime(0, time);
      vibGain.gain.linearRampToValueAtTime(freq * 0.006, time + Math.min(0.28, dur * 0.5));
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, time);

      const peak = vel * 0.22;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.055);
      g.gain.setValueAtTime(peak * 0.86, time + Math.max(0.06, dur * 0.75));
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.14);

      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      if (bgmReverbInput) g.connect(bgmReverbInput);

      osc.start(time);
      vib.start(time);
      osc.stop(time + dur + 0.18);
      vib.stop(time + dur + 0.18);
    }

    function playSoftBrush(dest, time, accent = false) {
      if (!noiseBuffer) return;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(accent ? 3600 : 2800, time);
      bp.Q.value = 1.8;

      const g = ctx.createGain();
      const peak = accent ? 0.045 : 0.026;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(time);
      src.stop(time + 0.06);
    }

    // ── BGM Scheduler & Crossfader ──

    function startTrack(themeName) {
      if (!ctx || !bgmBus || !unlocked) return;
      const score = THEMES[themeName] || THEMES.lab;
      const now = ctx.currentTime;

      // Crossfade out old track cleanly
      if (activeTrack) {
        const old = activeTrack;
        if (old.timer !== null) clearInterval(old.timer);
        old.timer = null;
        try {
          old.gain.gain.cancelScheduledValues(now);
          old.gain.gain.setValueAtTime(old.gain.gain.value, now);
          old.gain.gain.linearRampToValueAtTime(0.0001, now + 0.55);
          setTimeout(() => {
            try {
              old.gain.disconnect();
            } catch {
              // ignore
            }
          }, 700);
        } catch {
          // ignore
        }
        activeTrack = null;
      }

      const trackGain = ctx.createGain();
      trackGain.gain.setValueAtTime(0.0001, now);
      trackGain.gain.linearRampToValueAtTime(1.0, now + 0.55);
      trackGain.connect(bgmBus);

      const stepSec = 60 / score.bpm / score.stepsPerBeat;
      const stepsPerBar = score.beatsPerBar * score.stepsPerBeat;

      const track = {
        name: themeName,
        gain: trackGain,
        step: 0,
        nextTime: now + 0.08,
        timer: null,
      };

      function scheduleStep(step, t) {
        const bar = Math.floor(step / stepsPerBar) % score.chords.length;
        const beatStep = step % stepsPerBar;
        const chord = score.chords[bar];
        const bassNote = chord[0];
        const voicing = chord.slice(1);
        const beatSec = 60 / score.bpm;

        // Rhythm / Accompaniment by style
        if (score.style === 'waltz') {
          if (beatStep === 0) playBass(trackGain, bassNote, t, beatSec * 1.4, 0.52);
          if (beatStep === 2) playFeltChord(trackGain, voicing, t, beatSec * 0.9, 0.24);
          if (beatStep === 4) playFeltChord(trackGain, voicing, t, beatSec * 0.75, 0.17);
        } else if (score.style === 'clockwork') {
          if (beatStep === 0) playBass(trackGain, bassNote, t, beatSec * 1.5, 0.5);
          if (beatStep === 2) playFeltChord(trackGain, voicing, t, beatSec * 1.1, 0.22);
          if (beatStep === 4) playMarimba(trackGain, voicing[beatStep % voicing.length] + 12, t, beatSec * 0.45, 0.25);
          if (beatStep === 3 || beatStep === 5) playSoftBrush(trackGain, t, false);
        } else if (score.style === 'cosmos') {
          if (beatStep === 0) {
            playBass(trackGain, bassNote, t, beatSec * 2.2, 0.55);
            playFeltChord(trackGain, voicing, t, beatSec * 3.4, 0.28);
          }
          if (beatStep === 4) playBass(trackGain, bassNote + 7, t, beatSec * 1.4, 0.34);
          if (beatStep === 2 || beatStep === 6) {
            const arp = voicing[(beatStep / 2) % voicing.length] + 12;
            playCelesta(trackGain, arp, t, beatSec * 1.1, 0.24);
          }
        } else if (score.style === 'observe') {
          if (beatStep === 0) playBass(trackGain, bassNote, t, beatSec * 0.9, 0.58);
          if (beatStep === 4) playBass(trackGain, bassNote + 7, t, beatSec * 0.85, 0.44);
          if (beatStep === 2 || beatStep === 6) {
            playFeltChord(trackGain, voicing, t, beatSec * 0.55, 0.2);
            playSoftBrush(trackGain, t, true);
          }
          if (beatStep === 1 || beatStep === 5) {
            const ost = voicing[beatStep % voicing.length] + 12;
            playMarimba(trackGain, ost, t, beatSec * 0.35, 0.24);
          }
        } else if (score.style === 'story') {
          if (beatStep === 0) {
            playBass(trackGain, bassNote, t, beatSec * 2.0, 0.44);
            playFeltChord(trackGain, voicing, t, beatSec * 2.8, 0.25);
          }
          if (beatStep === 4) playFeltChord(trackGain, voicing, t, beatSec * 1.6, 0.17);
        } else if (score.style === 'ending') {
          if (beatStep === 0) {
            playBass(trackGain, bassNote, t, beatSec * 3.2, 0.48);
            playFeltChord(trackGain, voicing, t, beatSec * 3.8, 0.32);
          }
          if (beatStep === 2 || beatStep === 5) {
            const arp = voicing[beatStep % voicing.length] + 12;
            playCelesta(trackGain, arp, t, beatSec * 1.5, 0.28);
          }
        }

        // Melody
        const mel = score.melody[step];
        if (mel) {
          const [midi, durBeats, vel] = mel;
          const durSec = durBeats * beatSec;
          if (score.style === 'story' || score.style === 'ending') {
            playFlute(trackGain, midi, t, durSec, vel * 0.85);
          } else if (score.style === 'clockwork') {
            playCelesta(trackGain, midi, t, durSec, vel * 0.82);
            playMarimba(trackGain, midi - 12, t, durSec * 0.7, vel * 0.32);
          } else if (score.style === 'cosmos') {
            playMarimba(trackGain, midi, t, durSec, vel * 0.62);
            playFlute(trackGain, midi, t, durSec, vel * 0.52);
          } else {
            playMarimba(trackGain, midi, t, durSec, vel * 0.85);
          }
        }

        // Cosmic glass-bell sparkles
        const sp = score.sparkle?.[step];
        if (sp) {
          playCelesta(trackGain, sp, t, beatSec * 1.2, score.style === 'ending' ? 0.44 : 0.28);
        }
      }

      function pump() {
        if (!ctx || ctx.state !== 'running') return;
        const horizon = ctx.currentTime + 0.18;
        // Guard against long background tab sleep jumping ahead
        if (track.nextTime < ctx.currentTime - 0.5) {
          track.nextTime = ctx.currentTime + 0.05;
        }
        while (track.nextTime < horizon) {
          scheduleStep(track.step, track.nextTime);
          track.step = (track.step + 1) % score.totalSteps;
          track.nextTime += stepSec;
        }
      }

      track.timer = setInterval(pump, 45);
      activeTrack = track;
      pump();
      emit();
    }

    // ── Sound Effects (SE) Synthesizer ──

    function canPlaySe(key, minGapMs = 45) {
      if (!ctx || ctx.state !== 'running') return false;
      if (effectiveMaster() <= 0.001 || effectiveSe() <= 0.001) return false;
      const nowMs = performance.now ? performance.now() : Date.now();
      const prev = lastSeTime[key] || 0;
      if (nowMs - prev < minGapMs) return false;
      lastSeTime[key] = nowMs;
      return true;
    }

    function tone({
      freq,
      endFreq = null,
      type = 'sine',
      delay = 0,
      dur = 0.12,
      gain = 0.22,
      attack = 0.006,
      filterHz = null,
      reverb = false,
    }) {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gain, now + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      if (filterHz) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(filterHz, now);
        osc.connect(f);
        f.connect(g);
      } else {
        osc.connect(g);
      }
      g.connect(seBus);
      if (reverb && seReverbInput) g.connect(seReverbInput);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    function noiseBurst({
      delay = 0,
      dur = 0.06,
      gain = 0.12,
      freq = 2200,
      q = 1.4,
      filterType = 'bandpass',
    }) {
      if (!noiseBuffer) return;
      const now = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.setValueAtTime(freq, now);
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(f);
      f.connect(g);
      g.connect(seBus);
      src.start(now);
      src.stop(now + dur + 0.02);
    }

    const jitter = (amt = 0.03) => 1 + (Math.random() * 2 - 1) * amt;

    function playSe(kind, meta = {}, retried = false) {
      if (!unlocked) return;
      if (ctx && ctx.state !== 'running') {
        if (retried) return;
        ctx.resume().then(() => {
          if (ctx.state !== 'running') return;
          applyGains(false);
          if (!activeTrack) startTrack(desiredTheme);
          playSe(kind, meta, true);
        }).catch(() => {});
        return;
      }
      const throttleMap = {
        move: 70,
        hunger: 110,
        seedGrowth: 75,
        meal: 60,
        select: 35,
      };
      if (!canPlaySe(kind, throttleMap[kind] ?? 30)) return;

      const j = jitter(0.025);
      const chainTable = [1, 1.0595, 1.1225, 1.1892, 1.2599, 1.3348, 1.4983];
      const chainIdx = Math.max(0, Math.min(chainTable.length - 1, Math.floor(meta.chain || 0)));
      const cm = chainTable[chainIdx];

      switch (kind) {
        case 'select': {
          // Soft wooden peg click
          tone({ freq: 520 * j, endFreq: 640 * j, type: 'triangle', dur: 0.065, gain: 0.18, filterHz: 1800 });
          tone({ freq: 1040 * j, type: 'sine', dur: 0.04, gain: 0.08 });
          break;
        }
        case 'place': {
          const sp = meta.species;
          if (sp === 'water') {
            // Water droplet plop
            tone({ freq: 380 * j, endFreq: 760 * j, type: 'sine', dur: 0.11, gain: 0.24, reverb: true });
            tone({ freq: 620 * j, endFreq: 980 * j, type: 'sine', delay: 0.045, dur: 0.09, gain: 0.14 });
          } else if (sp === 'rock') {
            // Solid stone clack
            tone({ freq: 210 * j, endFreq: 130 * j, type: 'triangle', dur: 0.085, gain: 0.26, filterHz: 900 });
            noiseBurst({ dur: 0.04, gain: 0.14, freq: 950, q: 1.1 });
          } else if (['grass', 'seed', 'flower', 'mushroom', 'poisonMushroom'].includes(sp)) {
            // Botanical leaf/soil pop
            noiseBurst({ dur: 0.055, gain: 0.09, freq: 2600, q: 1.4 });
            tone({ freq: 440 * j, endFreq: 660 * j, type: 'sine', dur: 0.095, gain: 0.22 });
            tone({ freq: 880 * j, type: 'sine', delay: 0.03, dur: 0.09, gain: 0.1 });
          } else {
            // Warm wooden marimba pop for placing creatures
            tone({ freq: 460 * j, endFreq: 587 * j, type: 'sine', dur: 0.09, gain: 0.24 });
            tone({ freq: 698 * j, type: 'triangle', delay: 0.025, dur: 0.1, gain: 0.14, filterHz: 2200 });
          }
          break;
        }
        case 'reaction': {
          // Cute tiny living chirp when a placed creature notices food or a predator
          if (meta.mood === 'alert') {
            tone({ freq: 740 * j, endFreq: 930 * j, type: 'triangle', delay: 0.06, dur: 0.075, gain: 0.11, filterHz: 2100 });
          } else {
            tone({ freq: 784 * j, endFreq: 1046.5 * j, type: 'sine', delay: 0.06, dur: 0.09, gain: 0.12, reverb: true });
            tone({ freq: 1174.66 * j, type: 'sine', delay: 0.11, dur: 0.09, gain: 0.09, reverb: true });
          }
          break;
        }
        case 'remove': {
          // Soft un-pluck downward
          tone({ freq: 520 * j, endFreq: 310 * j, type: 'sine', dur: 0.1, gain: 0.2 });
          tone({ freq: 390 * j, endFreq: 240 * j, type: 'triangle', delay: 0.025, dur: 0.08, gain: 0.1, filterHz: 1400 });
          break;
        }
        case 'inspect': {
          // Gentle glass magnifying-lens ping
          tone({ freq: 784 * j, type: 'sine', dur: 0.09, gain: 0.13 });
          tone({ freq: 1175 * j, type: 'sine', delay: 0.035, dur: 0.12, gain: 0.09, reverb: true });
          break;
        }
        case 'tab':
        case 'page': {
          // Notebook paper page turn
          noiseBurst({ dur: 0.075, gain: 0.11, freq: 1900, q: 0.9 });
          tone({ freq: 620 * j, endFreq: 740 * j, type: 'sine', delay: 0.015, dur: 0.06, gain: 0.08 });
          break;
        }
        case 'hint': {
          // Bright lightbulb sparkle chime
          tone({ freq: 659.25, type: 'sine', delay: 0, dur: 0.16, gain: 0.18, reverb: true });
          tone({ freq: 987.77, type: 'sine', delay: 0.07, dur: 0.24, gain: 0.18, reverb: true });
          tone({ freq: 1318.5, type: 'sine', delay: 0.13, dur: 0.28, gain: 0.12, reverb: true });
          break;
        }
        case 'start': {
          // Experiment launch chord arpeggio
          [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            tone({ freq: f, type: 'sine', delay: idx * 0.055, dur: 0.26, gain: 0.19, reverb: true });
            tone({ freq: f * 2, type: 'triangle', delay: idx * 0.055, dur: 0.09, gain: 0.05, filterHz: 2600 });
          });
          break;
        }
        case 'step': {
          // Clockwork tick
          tone({ freq: 660 * j, type: 'triangle', dur: 0.05, gain: 0.14, filterHz: 1900 });
          noiseBurst({ dur: 0.025, gain: 0.07, freq: 3000, q: 2 });
          break;
        }
        case 'finalTurn': {
          // Warm expectant bell pulse entering the final turn
          tone({ freq: 587.33, type: 'sine', delay: 0, dur: 0.18, gain: 0.14, reverb: true });
          tone({ freq: 880, type: 'sine', delay: 0.08, dur: 0.24, gain: 0.13, reverb: true });
          break;
        }
        case 'goalMet': {
          // Sparkling chime when a stage goal flips to achieved
          [783.99, 1046.5, 1318.5].forEach((f, i) => {
            tone({ freq: f, type: 'sine', delay: i * 0.045, dur: 0.26, gain: 0.16, reverb: true });
          });
          break;
        }
        case 'undo': {
          // Reverse gentle harp notes
          [784, 659, 523].forEach((f, i) => {
            tone({ freq: f, type: 'sine', delay: i * 0.045, dur: 0.14, gain: 0.16 });
          });
          break;
        }
        case 'reset': {
          // Notebook tidy shuffle + warm low chime
          noiseBurst({ dur: 0.09, gain: 0.1, freq: 1500, q: 0.8 });
          tone({ freq: 587.33, type: 'sine', delay: 0.02, dur: 0.14, gain: 0.15 });
          tone({ freq: 440, type: 'sine', delay: 0.08, dur: 0.18, gain: 0.15 });
          break;
        }
        case 'error': {
          // Gentle wooden double-knock (never harsh)
          tone({ freq: 240, endFreq: 195, type: 'triangle', delay: 0, dur: 0.085, gain: 0.2, filterHz: 900 });
          tone({ freq: 210, endFreq: 170, type: 'triangle', delay: 0.095, dur: 0.1, gain: 0.18, filterHz: 850 });
          break;
        }
        case 'dialogueDoctor': {
          // Warm jovial low-mid marimba double-blip
          tone({ freq: 330 * j, endFreq: 370 * j, type: 'triangle', delay: 0, dur: 0.07, gain: 0.15, filterHz: 1100 });
          tone({ freq: 392 * j, endFreq: 350 * j, type: 'sine', delay: 0.06, dur: 0.075, gain: 0.13 });
          break;
        }
        case 'dialoguePipi': {
          // Crisp, cute crystalline AI chirp
          tone({ freq: 880 * j, type: 'sine', delay: 0, dur: 0.055, gain: 0.12 });
          tone({ freq: 1175 * j, type: 'sine', delay: 0.05, dur: 0.075, gain: 0.11 });
          break;
        }
        case 'dialogueNarration': {
          // Soft parchment turn + warm bell
          noiseBurst({ dur: 0.05, gain: 0.07, freq: 2100, q: 1.1 });
          tone({ freq: 587 * j, type: 'sine', delay: 0.015, dur: 0.12, gain: 0.1 });
          break;
        }
        case 'stillOpen': {
          // Shimmering cosmic storybook harp glissando
          [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
            tone({ freq: f, type: 'sine', delay: i * 0.05, dur: 0.55, gain: 0.13, reverb: true });
          });
          break;
        }
        case 'dialogueClose': {
          tone({ freq: 659.25, type: 'sine', delay: 0, dur: 0.1, gain: 0.12 });
          tone({ freq: 523.25, type: 'sine', delay: 0.055, dur: 0.14, gain: 0.12 });
          break;
        }
        // ── Simulation Event SE (with subtle chain-combo pitch ascent) ──
        case 'move': {
          tone({ freq: 340 * j, endFreq: 410 * j, type: 'sine', dur: 0.05, gain: 0.1 });
          noiseBurst({ dur: 0.03, gain: 0.045, freq: 2400, q: 1.5 });
          break;
        }
        case 'jump': {
          // Playful grasshopper boing/hop
          tone({ freq: 320 * j, endFreq: 860 * j, type: 'sine', dur: 0.14, gain: 0.2 });
          tone({ freq: 480 * j, endFreq: 980 * j, type: 'triangle', delay: 0.02, dur: 0.09, gain: 0.09, filterHz: 2000 });
          break;
        }
        case 'waterMove': {
          // Frog diving into pond plop
          tone({ freq: 340 * j, endFreq: 780 * j, type: 'sine', dur: 0.12, gain: 0.22, reverb: true });
          tone({ freq: 520 * j, endFreq: 1020 * j, type: 'sine', delay: 0.055, dur: 0.11, gain: 0.14, reverb: true });
          noiseBurst({ delay: 0.01, dur: 0.06, gain: 0.07, freq: 1800, q: 1.2 });
          break;
        }
        case 'meal': {
          // Cute nibble / munch climbing gently with chain count
          tone({ freq: 480 * j * cm, endFreq: 620 * j * cm, type: 'triangle', delay: 0, dur: 0.055, gain: 0.16, filterHz: 1900 });
          tone({ freq: 560 * j * cm, endFreq: 720 * j * cm, type: 'sine', delay: 0.055, dur: 0.065, gain: 0.15 });
          if (chainIdx >= 2) {
            tone({ freq: 880 * cm, type: 'sine', delay: 0.08, dur: 0.12, gain: 0.09, reverb: true });
          }
          break;
        }
        case 'predation': {
          // Crisp, dramatic yet storybook-friendly catch
          noiseBurst({ dur: 0.045, gain: 0.14, freq: 1400, q: 1.0 });
          tone({ freq: 420 * j * (0.96 + cm * 0.08), endFreq: 210 * j, type: 'triangle', delay: 0, dur: 0.14, gain: 0.24, filterHz: 1500 });
          tone({ freq: 290 * j, endFreq: 150 * j, type: 'sine', delay: 0.05, dur: 0.14, gain: 0.18 });
          break;
        }
        case 'visit': {
          // Bee fluttering & sipping nectar
          tone({ freq: 740 * j * cm, endFreq: 880 * j * cm, type: 'sine', delay: 0, dur: 0.08, gain: 0.14 });
          tone({ freq: 988 * j * cm, endFreq: 1175 * j * cm, type: 'sine', delay: 0.06, dur: 0.11, gain: 0.14, reverb: true });
          break;
        }
        case 'disperse': {
          // Sparkling seed scatter
          [1046.5, 1318.5, 1174.66, 1567.98].forEach((f, i) => {
            tone({ freq: f * j * Math.min(1.26, cm), type: 'sine', delay: i * 0.038, dur: 0.16, gain: 0.13, reverb: true });
          });
          break;
        }
        case 'seedGrowth': {
          tone({ freq: 523 * j * cm, endFreq: 659 * j * cm, type: 'sine', dur: 0.09, gain: 0.12 });
          break;
        }
        case 'sprout': {
          // Fresh sprouting pop (germination / mushroom growth)
          tone({ freq: 440 * j * cm, endFreq: 740 * j * cm, type: 'sine', delay: 0, dur: 0.1, gain: 0.19 });
          tone({ freq: 880 * j * cm, type: 'sine', delay: 0.06, dur: 0.16, gain: 0.15, reverb: true });
          break;
        }
        case 'decompose': {
          // Earthy warm marimba ripple
          tone({ freq: 293.66 * j * cm, type: 'sine', delay: 0, dur: 0.11, gain: 0.16 });
          tone({ freq: 369.99 * j * cm, type: 'sine', delay: 0.05, dur: 0.12, gain: 0.15 });
          tone({ freq: 440 * j * cm, type: 'sine', delay: 0.1, dur: 0.15, gain: 0.14 });
          break;
        }
        case 'bloom': {
          // Magical flower blooming chime!
          [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => {
            tone({ freq: f * Math.min(1.19, cm), type: 'sine', delay: i * 0.052, dur: 0.48, gain: 0.19, reverb: true });
          });
          break;
        }
        case 'birth': {
          // Joyful newborn chime
          [659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
            tone({ freq: f * Math.min(1.19, cm), type: 'sine', delay: i * 0.048, dur: 0.28, gain: 0.19, reverb: true });
          });
          break;
        }
        case 'poisonDeath': {
          // Bubbly quirky descending wobble
          tone({ freq: 460 * j, endFreq: 310 * j, type: 'sine', delay: 0, dur: 0.09, gain: 0.18 });
          tone({ freq: 380 * j, endFreq: 230 * j, type: 'triangle', delay: 0.08, dur: 0.11, gain: 0.17, filterHz: 1100 });
          tone({ freq: 280 * j, endFreq: 160 * j, type: 'sine', delay: 0.16, dur: 0.15, gain: 0.16 });
          break;
        }
        case 'starvation': {
          // Gentle wistful fading two-note sigh
          tone({ freq: 392 * j, endFreq: 349 * j, type: 'sine', delay: 0, dur: 0.16, gain: 0.16 });
          tone({ freq: 311 * j, endFreq: 261 * j, type: 'sine', delay: 0.14, dur: 0.24, gain: 0.14 });
          break;
        }
        case 'hunger': {
          // Subtle soft hollow tick
          tone({ freq: 310 * j, endFreq: 270 * j, type: 'sine', dur: 0.045, gain: 0.065 });
          break;
        }
        case 'win': {
          // Warm botanical-cosmic stage clear fanfare with celesta flourish!
          duckBgm(0.26, 2.2);
          const melody = [
            [523.25, 0.0, 0.24],
            [659.25, 0.095, 0.24],
            [783.99, 0.19, 0.24],
            [1046.5, 0.3, 0.65],
            [987.77, 0.48, 0.22],
            [1046.5, 0.62, 1.05],
          ];
          melody.forEach(([f, d, dur]) => {
            tone({ freq: f, type: 'sine', delay: d, dur, gain: 0.23, reverb: true });
            tone({ freq: f * 0.5, type: 'triangle', delay: d, dur: dur * 0.8, gain: 0.1, filterHz: 1400 });
          });
          // Final shimmering botanical-starlight arpeggio
          [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0].forEach((f, i) => {
            tone({ freq: f, type: 'sine', delay: 0.62 + i * 0.032, dur: 1.15, gain: 0.1, reverb: true });
          });
          break;
        }
        case 'lose': {
          // Gentle, encouraging reflective cadence
          duckBgm(0.45, 1.3);
          const notes = [
            [523.25, 0.0, 0.24],
            [493.88, 0.18, 0.24],
            [440.0, 0.36, 0.3],
            [392.0, 0.58, 0.55],
          ];
          notes.forEach(([f, d, dur]) => {
            tone({ freq: f, type: 'sine', delay: d, dur, gain: 0.18, reverb: true });
            tone({ freq: f * 0.5, type: 'triangle', delay: d, dur, gain: 0.08, filterHz: 1100 });
          });
          break;
        }
        case 'test': {
          // Pleasant preview chime when adjusting SE slider
          tone({ freq: 659.25, type: 'sine', delay: 0, dur: 0.12, gain: 0.2 });
          tone({ freq: 987.77, type: 'sine', delay: 0.06, dur: 0.18, gain: 0.18, reverb: true });
          break;
        }
        default:
          break;
      }
    }

    function unlock() {
      const c = ensureContext();
      if (!c) return false;
      unlocked = true;
      if (c.state === 'suspended') {
        c.resume()
          .then(() => {
            applyGains(false);
            if (!activeTrack) startTrack(desiredTheme);
            emit();
          })
          .catch(() => {});
      } else {
        applyGains(false);
        if (!activeTrack) startTrack(desiredTheme);
        emit();
      }
      return true;
    }

    function setTheme(themeName) {
      const next = THEMES[themeName] ? themeName : 'lab';
      if (desiredTheme === next && activeTrack?.name === next) return;
      desiredTheme = next;
      if (unlocked && ctx && ctx.state === 'running') {
        startTrack(next);
      } else {
        emit();
      }
    }

    function updateSettings(patch = {}) {
      if (patch.master !== undefined) settings.master = clamp01(patch.master);
      if (patch.bgm !== undefined) settings.bgm = clamp01(patch.bgm);
      if (patch.se !== undefined) settings.se = clamp01(patch.se);
      if (typeof patch.muted === 'boolean') settings.muted = patch.muted;
      if (typeof patch.bgmMuted === 'boolean') settings.bgmMuted = patch.bgmMuted;
      if (typeof patch.seMuted === 'boolean') settings.seMuted = patch.seMuted;
      persist();
      applyGains(false);
      emit();
      return getState();
    }

    function resetSettings() {
      settings = { ...DEFAULTS };
      persist();
      applyGains(false);
      emit();
      return getState();
    }

    function setVisible(visible) {
      if (!ctx || !unlocked) return;
      if (!visible) {
        if (ctx.state === 'running') ctx.suspend().catch(() => {});
      } else {
        if (ctx.state !== 'running') {
          ctx.resume().then(() => {
            if (ctx && ctx.state === 'running') {
              applyGains(false);
              if (!activeTrack) startTrack(desiredTheme);
            }
          }).catch(() => {});
        }
      }
    }

    function getState() {
      return {
        ...settings,
        unlocked,
        persistent,
        theme: desiredTheme,
        themeLabel: THEME_LABELS[desiredTheme] || '',
      };
    }

    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    return {
      STORAGE_KEY,
      DEFAULTS,
      THEME_LABELS,
      unlock,
      setTheme,
      playSe,
      updateSettings,
      resetSettings,
      setVisible,
      getState,
      subscribe,
    };
  }

  return {
    STORAGE_KEY,
    DEFAULTS,
    THEME_LABELS,
    createAudioController,
  };
});
