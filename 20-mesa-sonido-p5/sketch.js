let visualizerCanvas;
let waveform;
let spectrum;
let idlePhase = 0;
let visualEnergy = 0;

function setup() {
  const container = document.getElementById("visualizer");
  if (!container) {
    throw new Error("No se encontró el área del visualizador.");
  }

  const density = Math.min(window.devicePixelRatio || 1, 2);
  pixelDensity(density);
  visualizerCanvas = createCanvas(container.clientWidth, container.clientHeight);
  visualizerCanvas.parent(container);
  visualizerCanvas.elt.setAttribute("aria-hidden", "true");
  colorMode(HSB, 360, 100, 100, 1);
  waveform = new Uint8Array(512);
  spectrum = new Uint8Array(256);
  noFill();
}

function draw() {
  const width = windowWidth > 0 ? document.getElementById("visualizer").clientWidth : 0;
  const height = document.getElementById("visualizer").clientHeight;
  if (width > 0 && height > 0 && (width !== visualizerCanvas.width / pixelDensity() || height !== visualizerCanvas.height / pixelDensity())) {
    resizeCanvas(width, height);
  }

  idlePhase += 0.018;
  const analyser = window.audioAnalyser;
  if (analyser) {
    analyser.getByteTimeDomainData(waveform);
    analyser.getByteFrequencyData(spectrum);
  }

  background(249, 30, 18);
  drawGrid(width, height);

  const centerX = width * 0.5;
  const centerY = height * 0.5;
  const pulse = Number.isFinite(window.visualPulse) ? window.visualPulse : 0;
  window.visualPulse = Math.max(0, pulse * 0.965 - 0.002);

  visualEnergy = 0;
  if (analyser) {
    for (let index = 0; index < spectrum.length; index += 1) {
      visualEnergy += spectrum[index] / 255;
    }
    visualEnergy = Math.min(1, visualEnergy / spectrum.length * 3.8);
  }

  const radius = Math.min(width, height) * 0.15 + visualEnergy * 9 + pulse * 5;
  drawSoundRing(centerX, centerY, radius, pulse);
  drawWaveform(centerX, centerY, width, radius, analyser, pulse);
  drawOrbitDots(centerX, centerY, radius, pulse);
}

function drawGrid(width, height) {
  stroke(272, 18, 77, 0.09);
  strokeWeight(1);
  for (let x = 20; x < width; x += 32) {
    line(x, 0, x, height);
  }
  for (let y = 16; y < height; y += 32) {
    line(0, y, width, y);
  }
}

function drawSoundRing(centerX, centerY, radius, pulse) {
  const levels = spectrum || [];
  const bars = 72;
  push();
  translate(centerX, centerY);

  noFill();
  stroke(270, 42, 91, 0.16);
  strokeWeight(1);
  circle(0, 0, radius * 2.2);
  stroke(270, 42, 91, 0.08);
  circle(0, 0, radius * 3.05);

  for (let index = 0; index < bars; index += 1) {
    const angle = (TWO_PI * index) / bars - HALF_PI;
    const sampleIndex = Math.floor(index / bars * levels.length);
    const liveLevel = levels[sampleIndex] ? levels[sampleIndex] / 255 : 0;
    const idleLevel = 0.15 + (Math.sin(idlePhase * 2 + index * 0.22) + 1) * 0.08;
    const amplitude = Math.max(liveLevel * 0.9, idleLevel) * (1 + pulse * 0.45);
    const innerRadius = radius;
    const outerRadius = innerRadius + 5 + amplitude * 31;
    const hue = 74 + Math.sin(index * 0.075 + idlePhase) * 24;
    stroke(hue, 43 + amplitude * 28, 99, 0.55 + amplitude * 0.4);
    strokeWeight(index % 6 === 0 ? 2 : 1.4);
    line(
      Math.cos(angle) * innerRadius,
      Math.sin(angle) * innerRadius,
      Math.cos(angle) * outerRadius,
      Math.sin(angle) * outerRadius,
    );
  }

  noStroke();
  fill(270, 35, 91, 0.12 + visualEnergy * 0.28);
  circle(0, 0, radius * 1.3 + pulse * 10);
  fill(270, 22, 98, 0.95);
  circle(0, 0, 5 + visualEnergy * 9 + pulse * 4);
  pop();
}

function drawWaveform(centerX, centerY, width, radius, analyser, pulse) {
  const pointCount = 128;
  const span = Math.min(width * 0.72, 540);
  const startX = centerX - span / 2;
  const verticalScale = Math.min(35, radius * 0.8);

  push();
  noFill();
  stroke(13, 49, 98, 0.82);
  strokeWeight(1.6);
  beginShape();
  for (let point = 0; point <= pointCount; point += 1) {
    const progress = point / pointCount;
    let value;
    if (analyser) {
      const sample = Math.floor(progress * (waveform.length - 1));
      value = (waveform[sample] - 128) / 128;
    } else {
      value = Math.sin(progress * TWO_PI * 2.4 + idlePhase * 1.8) * 0.15;
      value += Math.sin(progress * TWO_PI * 5.2 - idlePhase * 1.2) * 0.07;
    }
    const x = startX + progress * span;
    const y = centerY + value * (verticalScale + pulse * 15);
    curveVertex(x, y);
  }
  endShape();
  pop();
}

function drawOrbitDots(centerX, centerY, radius, pulse) {
  const dotCount = 9;
  noStroke();
  for (let index = 0; index < dotCount; index += 1) {
    const angle = (TWO_PI * index) / dotCount - idlePhase * (index % 2 === 0 ? 0.15 : 0.1);
    const orbitRadius = radius * 1.85 + Math.sin(idlePhase * 2 + index) * 4 + pulse * 8;
    const dotSize = 2.5 + (index % 3) * 0.8 + visualEnergy * 2;
    fill(index % 2 === 0 ? 75 : 278, index % 2 === 0 ? 60 : 38, 100, 0.56);
    circle(
      centerX + Math.cos(angle) * orbitRadius,
      centerY + Math.sin(angle) * orbitRadius,
      dotSize,
    );
  }
}

function windowResized() {
  const container = document.getElementById("visualizer");
  if (!container || !visualizerCanvas) return;
  resizeCanvas(container.clientWidth, container.clientHeight);
}
