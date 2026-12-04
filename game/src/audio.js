// Starlight Cartographer — sound, made not fetched.
// One job: WebAudio bleeps. A thrust hum that follows the engine, a scan ping
// that rises while the ring closes, a discovery chime, a dock blip, and a
// low-fuel warning. No audio files, no network: every sound is an oscillator.

export function makeAudio() {
  return {
    context: null,
    muted: false,
    thrustGain: null,
    thrustOsc: null,
    thrustFilter: null,
  };
}

// Audio needs a user gesture first; call from any key or pointer handler.
export function ensureAudio(audio) {
  if (audio.context) {
    if (audio.context.state === 'suspended') audio.context.resume();
    return;
  }
  const Ctor = window.AudioContext ?? window.webkitAudioContext;
  if (!Ctor) return;
  audio.context = new Ctor();

  // The thrust hum: a low sawtooth through a low-pass filter, silent until
  // the engine burns. It is built once and its gain follows the ship.
  audio.thrustOsc = audio.context.createOscillator();
  audio.thrustOsc.type = 'sawtooth';
  audio.thrustOsc.frequency.value = 52;
  audio.thrustFilter = audio.context.createBiquadFilter();
  audio.thrustFilter.type = 'lowpass';
  audio.thrustFilter.frequency.value = 320;
  audio.thrustGain = audio.context.createGain();
  audio.thrustGain.gain.value = 0;
  audio.thrustOsc.connect(audio.thrustFilter);
  audio.thrustFilter.connect(audio.thrustGain);
  audio.thrustGain.connect(audio.context.destination);
  audio.thrustOsc.start();
}

export function setThrustSound(audio, thrusting) {
  if (!audio.context || !audio.thrustGain) return;
  const target = audio.muted ? 0 : thrusting ? 0.05 : 0;
  audio.thrustGain.gain.setTargetAtTime(target, audio.context.currentTime, 0.08);
}

function blip(audio, frequency, duration, type, volume, when = 0) {
  if (!audio.context || audio.muted) return;
  const start = audio.context.currentTime + when;
  const osc = audio.context.createOscillator();
  const gain = audio.context.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(audio.context.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

// A ping that climbs as the scan ring closes.
export function playScanPing(audio, progress) {
  blip(audio, 620 + progress * 620, 0.12, 'sine', 0.06);
}

// A discovery lands: a rising three-note chime.
export function playDiscoveryChime(audio) {
  blip(audio, 523.25, 0.5, 'sine', 0.09, 0);
  blip(audio, 659.25, 0.5, 'sine', 0.09, 0.09);
  blip(audio, 783.99, 0.7, 'sine', 0.1, 0.18);
}

export function playDockBlip(audio) {
  blip(audio, 440, 0.15, 'triangle', 0.07, 0);
  blip(audio, 660, 0.2, 'triangle', 0.07, 0.1);
}

export function playWarningBeep(audio) {
  blip(audio, 220, 0.18, 'square', 0.045, 0);
}

export function playClick(audio) {
  blip(audio, 880, 0.06, 'sine', 0.05, 0);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.thrustGain) audio.thrustGain.gain.value = 0;
  return audio.muted;
}
