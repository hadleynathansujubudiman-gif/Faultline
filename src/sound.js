let audioCtx = null;
const STORAGE_KEY = 'faultline-ui-sound';

export function isSoundOn() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(on) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // ignore storage errors
  }
}

function getContext() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function tone(ctx, freq, start, dur, vol, type = 'sine', slideTo) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  const t = ctx.currentTime + start;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function paperNoise(ctx, dur, vol, centerFreq = 1400) {
  const len = Math.ceil(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / len) * (Math.random() > 0.5 ? 1 : 0.4);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = centerFreq;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
}

export function playSound(kind = 'tap', force = false) {
  if (!isSoundOn() && !force) return;
  const ctx = getContext();
  if (!ctx) return;

  switch (kind) {
    case 'tap':
    case 'click':
      tone(ctx, 600, 0, 0.065, 0.02, 'triangle', 430);
      break;
    case 'nav':
    case 'tab':
      tone(ctx, 410, 0, 0.085, 0.022, 'sine', 560);
      break;
    case 'create':
      tone(ctx, 510, 0, 0.11, 0.025, 'triangle', 760);
      break;
    case 'analyze':
      tone(ctx, 350, 0, 0.18, 0.028, 'sine', 680);
      break;
    case 'shelf':
      tone(ctx, 390, 0, 0.095, 0.02, 'triangle', 520);
      break;
    case 'toggle':
      tone(ctx, 540, 0, 0.095, 0.024, 'sine', 690);
      break;
    case 'save':
      tone(ctx, 523, 0, 0.09, 0.022, 'sine');
      tone(ctx, 784, 0.065, 0.12, 0.02, 'sine');
      break;
    case 'undo':
      tone(ctx, 330, 0, 0.08, 0.022, 'triangle');
      tone(ctx, 494, 0.06, 0.08, 0.022, 'triangle');
      tone(ctx, 659, 0.12, 0.12, 0.02, 'triangle');
      break;
    case 'delete':
      tone(ctx, 390, 0, 0.12, 0.026, 'triangle', 225);
      break;
    case 'trash':
      paperNoise(ctx, 0.18, 0.06, 1800);
      tone(ctx, 260, 0, 0.14, 0.026, 'triangle', 140);
      break;
    case 'crumple':
      paperNoise(ctx, 0.2, 0.075, 1300);
      break;
    case 'done':
      [523, 659, 784, 1047].forEach((f, idx) => tone(ctx, f, idx * 0.075, 0.22, 0.022, 'sine'));
      break;
    default:
      tone(ctx, 580, 0, 0.06, 0.018, 'sine', 440);
  }
}
