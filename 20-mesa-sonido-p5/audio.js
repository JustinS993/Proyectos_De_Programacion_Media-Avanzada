const soundPads = [
  { id: "kick", name: "Kick", icon: "◉", key: "Q", color: "#d7f171", glow: "rgba(215, 241, 113, 0.2)" },
  { id: "snare", name: "Snare", icon: "✳", key: "W", color: "#ff8a75", glow: "rgba(255, 138, 117, 0.2)" },
  { id: "hat", name: "Hi-hat", icon: "⌁", key: "E", color: "#bda7ff", glow: "rgba(189, 167, 255, 0.2)" },
  { id: "clap", name: "Clap", icon: "✋", key: "R", color: "#7ce3d0", glow: "rgba(124, 227, 208, 0.19)" },
  { id: "bass", name: "Bass", icon: "∿", key: "A", color: "#ffc978", glow: "rgba(255, 201, 120, 0.2)" },
  { id: "laser", name: "Laser", icon: "⌁", key: "S", color: "#82b7ff", glow: "rgba(130, 183, 255, 0.2)" },
  { id: "bubble", name: "Bubble", icon: "○", key: "D", color: "#f49de0", glow: "rgba(244, 157, 224, 0.2)" },
  { id: "chime", name: "Chime", icon: "✧", key: "F", color: "#fff09a", glow: "rgba(255, 240, 154, 0.2)" },
];

let audioContext = null;
let masterGain = null;
let analyser = null;
let isMuted = false;
let previousVolume = 0.65;
let totalTriggers = 0;
let activePadTimeouts = new Map();

function renderSoundPads() {
  const grid = document.getElementById("pads-grid");
  if (!grid) {
    throw new Error("No se encontró el contenedor de pads de sonido.");
  }

  grid.innerHTML = soundPads.map((pad) => `
    <button
      class="sound-pad"
      type="button"
      data-sound="${pad.id}"
      style="--pad-color: ${pad.color}; --pad-glow: ${pad.glow}; --pad-border: ${pad.color}35"
      aria-label="${pad.name}, tecla ${pad.key}"
    >
      <span class="pad-topline">
        <span class="pad-icon" aria-hidden="true">${pad.icon}</span>
        <kbd aria-hidden="true">${pad.key}</kbd>
      </span>
      <span class="pad-name">${pad.name}</span>
    </button>
  `).join("");

  grid.addEventListener("click", (event) => {
    const pad = event.target.closest("[data-sound]");
    if (pad) triggerSound(pad.dataset.sound);
  });
}

function updateAudioStatus(message, state = "ready") {
  const status = document.getElementById("audio-status");
  const studioStatus = status?.closest(".studio-status");
  if (!status || !studioStatus) return;

  status.textContent = message;
  studioStatus.classList.toggle("is-playing", state === "playing");
  studioStatus.classList.toggle("is-error", state === "error");
}

function updateTriggerCount() {
  const count = document.getElementById("trigger-count");
  if (!count) return;
  count.textContent = `${totalTriggers} ${totalTriggers === 1 ? "TOQUE" : "TOQUES"}`;
}

function activatePad(id) {
  const padElement = document.querySelector(`[data-sound="${id}"]`);
  if (!padElement) return;

  padElement.classList.add("is-active");
  const previousTimeout = activePadTimeouts.get(id);
  if (previousTimeout) window.clearTimeout(previousTimeout);
  activePadTimeouts.set(id, window.setTimeout(() => {
    padElement.classList.remove("is-active");
    activePadTimeouts.delete(id);
  }, 180));
}

async function ensureAudioContext() {
  if (!audioContext) {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      throw new Error("Este navegador no es compatible con la reproducción de audio.");
    }

    audioContext = new AudioContextConstructor();
    masterGain = audioContext.createGain();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.82;
    masterGain.gain.value = isMuted ? 0 : previousVolume;
    analyser.connect(masterGain);
    masterGain.connect(audioContext.destination);
    window.audioAnalyser = analyser;
  }

  if (audioContext.state !== "running") {
    await audioContext.resume();
  }
}

function createEnvelope(peak, attack, decay, startTime = audioContext.currentTime) {
  const gain = audioContext.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), startTime + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + attack + decay);
  return gain;
}

function playTone({ frequency, endFrequency = frequency, type = "sine", peak = 0.4, attack = 0.008, decay = 0.25, delay = 0 }) {
  const startTime = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const envelope = createEnvelope(peak, attack, decay, startTime);
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(Math.max(frequency, 1), startTime);
  if (endFrequency !== frequency) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(endFrequency, 1), startTime + attack + decay);
  }
  oscillator.connect(envelope);
  envelope.connect(analyser);
  oscillator.start(startTime);
  oscillator.stop(startTime + attack + decay + 0.04);
}

function playNoise({ duration = 0.2, peak = 0.22, cutoff = 1800, type = "highpass", delay = 0 }) {
  const startTime = audioContext.currentTime + delay;
  const buffer = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * duration), audioContext.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let index = 0; index < channel.length; index += 1) {
    const fade = 1 - index / channel.length;
    channel[index] = (Math.random() * 2 - 1) * fade;
  }

  const source = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const envelope = createEnvelope(peak, 0.003, duration, startTime);
  source.buffer = buffer;
  filter.type = type;
  filter.frequency.setValueAtTime(cutoff, startTime);
  source.connect(filter);
  filter.connect(envelope);
  envelope.connect(analyser);
  source.start(startTime);
  source.stop(startTime + duration + 0.03);
}

const soundActions = {
  kick() {
    playTone({ frequency: 165, endFrequency: 43, type: "sine", peak: 0.85, attack: 0.008, decay: 0.34 });
    playTone({ frequency: 1100, endFrequency: 180, type: "triangle", peak: 0.13, attack: 0.001, decay: 0.025 });
  },
  snare() {
    playNoise({ duration: 0.2, peak: 0.4, cutoff: 1400, type: "highpass" });
    playTone({ frequency: 190, endFrequency: 95, type: "triangle", peak: 0.19, attack: 0.004, decay: 0.12 });
  },
  hat() {
    playNoise({ duration: 0.1, peak: 0.22, cutoff: 7600, type: "highpass" });
  },
  clap() {
    playNoise({ duration: 0.12, peak: 0.28, cutoff: 2200, type: "bandpass" });
    playNoise({ duration: 0.16, peak: 0.32, cutoff: 1900, type: "bandpass", delay: 0.035 });
    playNoise({ duration: 0.2, peak: 0.24, cutoff: 1500, type: "bandpass", delay: 0.07 });
  },
  bass() {
    playTone({ frequency: 92, endFrequency: 46, type: "triangle", peak: 0.6, attack: 0.012, decay: 0.42 });
    playTone({ frequency: 184, endFrequency: 92, type: "sine", peak: 0.16, attack: 0.008, decay: 0.38 });
  },
  laser() {
    playTone({ frequency: 1200, endFrequency: 75, type: "sawtooth", peak: 0.35, attack: 0.004, decay: 0.42 });
  },
  bubble() {
    playTone({ frequency: 420, endFrequency: 1150, type: "sine", peak: 0.38, attack: 0.035, decay: 0.22 });
    playTone({ frequency: 660, endFrequency: 1400, type: "sine", peak: 0.16, attack: 0.025, decay: 0.18, delay: 0.06 });
  },
  chime() {
    playTone({ frequency: 880, type: "sine", peak: 0.32, attack: 0.008, decay: 0.75 });
    playTone({ frequency: 1320, type: "sine", peak: 0.17, attack: 0.01, decay: 0.64, delay: 0.025 });
    playTone({ frequency: 1760, type: "sine", peak: 0.09, attack: 0.012, decay: 0.52, delay: 0.05 });
  },
};

async function triggerSound(id) {
  const play = soundActions[id];
  if (!play) return;

  try {
    await ensureAudioContext();
    play();
    totalTriggers += 1;
    activatePad(id);
    updateTriggerCount();
    updateAudioStatus("SONANDO AHORA", "playing");
    window.visualPulse = Math.min(1, (window.visualPulse || 0) + 0.38);
    window.setTimeout(() => {
      if (audioContext?.state === "running") updateAudioStatus("AUDIO ACTIVO", "ready");
    }, 750);
  } catch (error) {
    console.error("No se pudo reproducir el efecto de sonido:", error);
    updateAudioStatus(error.message || "NO SE PUDO INICIAR EL AUDIO", "error");
  }
}

function setVolume(value) {
  const volume = Number(value) / 100;
  if (!Number.isFinite(volume)) {
    throw new TypeError("El volumen debe ser un valor numérico.");
  }
  previousVolume = Math.min(1, Math.max(0, volume));
  if (masterGain) masterGain.gain.setTargetAtTime(isMuted ? 0 : previousVolume, audioContext.currentTime, 0.015);
  const output = document.getElementById("volume-value");
  if (output) output.value = `${Math.round(previousVolume * 100)}%`;
}

function toggleMute() {
  isMuted = !isMuted;
  if (masterGain) masterGain.gain.setTargetAtTime(isMuted ? 0 : previousVolume, audioContext.currentTime, 0.015);

  const button = document.getElementById("mute-button");
  if (button) {
    button.setAttribute("aria-pressed", String(isMuted));
    button.setAttribute("aria-label", isMuted ? "Activar audio" : "Silenciar audio");
    button.textContent = isMuted ? "ACTIVAR" : "SILENCIO";
  }
  updateAudioStatus(isMuted ? "AUDIO EN SILENCIO" : "AUDIO ACTIVO", "ready");
}

function initAudioControls() {
  const volume = document.getElementById("volume");
  const mute = document.getElementById("mute-button");
  if (!volume || !mute) {
    throw new Error("No se encontraron los controles de audio.");
  }

  volume.addEventListener("input", () => setVolume(volume.value));
  mute.addEventListener("click", toggleMute);
  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    const target = event.target;
    if (target instanceof HTMLElement && (
      target.isContentEditable
      || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
    )) return;

    const pad = soundPads.find((item) => item.key.toLowerCase() === event.key.toLowerCase());
    if (pad) {
      event.preventDefault();
      triggerSound(pad.id);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  try {
    renderSoundPads();
    initAudioControls();
  } catch (error) {
    console.error("No se pudo preparar la mesa de sonido:", error);
    updateAudioStatus("ERROR AL INICIAR", "error");
  }
});
