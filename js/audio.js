/**
 * 地板大作戰 — Procedural Web Audio API SFX Engine
 * Synthesizes countdown ticks, gate-open horns, footsteps, giant bump thuds,
 * red crack rumbles, floor collapse screams, cheer chords, and victory fanfares.
 */
(function (global) {
  'use strict';

  let ctx = null;
  let muted = false;
  let lastBumpTime = 0;
  let lastStepTime = 0;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(flag) {
    muted = Boolean(flag);
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    muted = !muted;
    if (!muted) {
      ensureContext();
      playClick();
    }
    return muted;
  }

  function tone(freq, duration, type, volume, delay, endFreq) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + (delay || 0);
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume || 0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function noiseBurst(duration, filterFreq, volume, delay) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(c.sampleRate * duration));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.3);
    }
    const src = c.createBufferSource();
    src.buffer = buf;

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq || 600, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = c.createGain();
    gain.gain.setValueAtTime(volume || 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(now);
  }

  function playClick() {
    tone(580, 0.06, 'triangle', 0.12, 0, 820);
  }

  function playJoin() {
    tone(523.25, 0.08, 'triangle', 0.12, 0, 659.25);
    tone(783.99, 0.12, 'triangle', 0.12, 0.07, 1046.5);
  }

  function playReadStart() {
    tone(440, 0.11, 'sine', 0.12, 0);
    tone(554.37, 0.14, 'sine', 0.12, 0.09);
  }

  function playGateOpen() {
    // Fall Guys-style bouncy brass start horn!
    tone(392, 0.14, 'sawtooth', 0.1, 0, 392);
    tone(523.25, 0.24, 'sawtooth', 0.13, 0.11, 587.33);
    tone(783.99, 0.3, 'triangle', 0.16, 0.11, 783.99);
  }

  function playTick(urgent) {
    if (urgent) {
      tone(920, 0.09, 'square', 0.11, 0, 620);
      tone(1240, 0.06, 'triangle', 0.08, 0.05);
    } else {
      tone(660, 0.055, 'triangle', 0.09, 0, 520);
    }
  }

  function playStep() {
    const now = performance.now();
    if (now - lastStepTime < 110) return;
    lastStepTime = now;
    const base = 240 + Math.random() * 90;
    tone(base, 0.045, 'sine', 0.045, 0, base * 0.65);
  }

  function playBump(giantScale) {
    const now = performance.now();
    if (now - lastBumpTime < 85) return;
    lastBumpTime = now;
    const scale = giantScale || 1.0;
    // Bigger giants make deeper comical bass thud + rubbery boing!
    const low = Math.max(70, 190 / scale);
    tone(low * 1.4, 0.13, 'sine', Math.min(0.24, 0.1 * scale), 0, low * 0.45);
    if (scale >= 1.45) {
      tone(320, 0.11, 'triangle', 0.11, 0.02, 560);
      noiseBurst(0.08, 220, 0.1, 0);
    }
  }

  function playCrackWarning() {
    noiseBurst(0.35, 320, 0.2, 0);
    tone(145, 0.32, 'sawtooth', 0.11, 0, 88);
    noiseBurst(0.22, 1600, 0.12, 0.22);
    noiseBurst(0.25, 1900, 0.13, 0.48);
  }

  function playCollapseAndScream(loserCount) {
    // Floor breaking whoosh
    noiseBurst(0.55, 240, 0.22, 0);
    tone(160, 0.45, 'sawtooth', 0.12, 0, 42);

    // Comical cascading cartoon screams ("AAAAAH!")
    const screams = Math.min(4, Math.max(0, loserCount || 0));
    for (let i = 0; i < screams; i++) {
      const startPitch = 820 + Math.random() * 440;
      const delay = 0.08 + i * 0.14;
      tone(startPitch, 0.58, 'triangle', 0.11, delay, 160 + Math.random() * 70);
      tone(startPitch * 1.04, 0.52, 'sine', 0.06, delay + 0.02, 145);
    }
  }

  function playCheer(hasUnderdogBonus) {
    const notes = hasUnderdogBonus
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      tone(n, 0.22, 'triangle', 0.14, idx * 0.075);
    });
  }

  function playVictoryFanfare() {
    const melody = [
      [523.25, 0.13, 0.0],
      [659.25, 0.13, 0.13],
      [783.99, 0.13, 0.26],
      [1046.5, 0.28, 0.4],
      [783.99, 0.13, 0.7],
      [1046.5, 0.52, 0.85]
    ];
    melody.forEach(([f, dur, dly]) => {
      tone(f, dur, 'triangle', 0.16, dly);
      tone(f * 0.5, dur, 'sine', 0.1, dly);
    });
  }

  global.FloorBattle = global.FloorBattle || {};
  global.FloorBattle.Audio = {
    unlock,
    setMuted,
    isMuted,
    toggleMute,
    playClick,
    playJoin,
    playReadStart,
    playGateOpen,
    playTick,
    playStep,
    playBump,
    playCrackWarning,
    playCollapseAndScream,
    playCheer,
    playVictoryFanfare
  };
})(window);
