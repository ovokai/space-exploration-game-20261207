/* Starfall Survey — synthesized sound: no audio files, every beep is built in code.
   One job: give thrust, scans and discoveries a sound without loading anything. */
'use strict';

/* Lazily created on first user gesture so browsers allow audio. */
let audioContext = null;
let muted = false;

function ensureAudioContext() {
  if (!audioContext) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioContext = new AudioCtx();
    } catch (err) {
      audioContext = null;
    }
  }
  if (audioContext && audioContext.state === 'suspended') audioContext.resume();
  return audioContext;
}

function toggleMute() {
  muted = !muted;
  return muted;
}

/* One short oscillator blip: frequency, length and shape. */
function playTone(freq, duration, type, volume, slideTo) {
  if (muted) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
  gain.gain.setValueAtTime(volume || 0.08, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

/* A soft engine hum while thrusting (called sparingly, not every frame). */
function playThrustHum() {
  playTone(64, 0.18, 'sawtooth', 0.03, 96);
}

/* Scan lock-on tick, rising as the scan completes. */
function playScanTick(progress) {
  playTone(420 + progress * 520, 0.07, 'square', 0.04);
}

/* Discovery fanfare: three rising notes. */
function playDiscoveryChime() {
  playTone(523, 0.16, 'sine', 0.09);
  setTimeout(function () { playTone(659, 0.16, 'sine', 0.09); }, 110);
  setTimeout(function () { playTone(784, 0.3, 'sine', 0.1); }, 220);
}

/* A dull thud for an asteroid impact. */
function playImpactThud() {
  playTone(110, 0.22, 'triangle', 0.14, 55);
}

/* A low warning when fuel drops under 20. */
function playLowFuelWarning() {
  playTone(220, 0.3, 'sawtooth', 0.05, 180);
}
