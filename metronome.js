

let tickTimer, silenceTimer;
let isSilent = false;
let bpm = 60;
let silenceSeconds = 5;
let nextStep = 0;
let tickCount = 0;
let groove = 'rock';

const startBtn = document.getElementById('start');
const stopBtn = document.getElementById('stop');
const bpmInput = document.getElementById('bpm');
const silenceInput = document.getElementById('silence');
const grooveSelect = document.getElementById('groove');
const statusDiv = document.getElementById('status');

// Drum synths
const kick = new Tone.MembraneSynth().toDestination();
const snare = new Tone.NoiseSynth({
  noise: { type: 'white' },
  envelope: { attack: 0.005, decay: 0.1, sustain: 0 }
}).toDestination();
const hihat = new Tone.MetalSynth({
  frequency: 400,
  envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
  harmonicity: 5.1,
  modulationIndex: 32,
  resonance: 4000,
  octaves: 1.5
}).toDestination();

// Simple groove patterns (16 steps per compás)
let grooves = {
  rock: [
    { k:1, s:0, h:1 }, { k:0, s:0, h:1 }, { k:0, s:0, h:1 }, { k:0, s:1, h:1 },
    { k:1, s:0, h:1 }, { k:0, s:0, h:1 }, { k:0, s:0, h:1 }, { k:0, s:1, h:1 },
    { k:1, s:0, h:1 }, { k:0, s:0, h:1 }, { k:0, s:0, h:1 }, { k:0, s:1, h:1 },
    { k:1, s:0, h:1 }, { k:0, s:0, h:1 }, { k:0, s:0, h:1 }, { k:0, s:1, h:1 },
  ],
  funk: [
    { k:1, s:0, h:1 }, { k:0, s:0, h:1 }, { k:0, s:1, h:1 }, { k:0, s:0, h:1 },
    { k:1, s:0, h:1 }, { k:0, s:1, h:1 }, { k:0, s:0, h:1 }, { k:0, s:1, h:1 },
    { k:1, s:0, h:1 }, { k:0, s:0, h:1 }, { k:0, s:1, h:1 }, { k:0, s:0, h:1 },
    { k:1, s:0, h:1 }, { k:0, s:1, h:1 }, { k:0, s:0, h:1 }, { k:0, s:1, h:1 },
  ],
  midi: [], // Groove cargado desde MIDI
};

// Cargar ejemplos MIDI (archivos remotos)
window.loadMidiExample = async function(type) {
  let url = '';
  if (type === 'rock') {
    url = 'https://cdn.jsdelivr.net/gh/Tonejs/Midi/examples/drum.mid';
  } else if (type === 'funk') {
    url = 'https://cdn.jsdelivr.net/gh/Tonejs/Midi/examples/funk.mid';
  }
  if (!url) return;
  const resp = await fetch(url);
  const arrayBuffer = await resp.arrayBuffer();
  parseMidiFile(arrayBuffer);
};

// Cargar archivo MIDI local
document.getElementById('midiFile').addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(ev) {
    parseMidiFile(ev.target.result);
  };
  reader.readAsArrayBuffer(file);
});

function parseMidiFile(arrayBuffer) {
  const midi = new Midi(arrayBuffer);
  // Buscar canal de percusión (generalmente canal 10)
  const drumTrack = midi.tracks.find(t => t.channel === 9 || t.instrument.family === 'drums');
  if (!drumTrack) return;
  // Convertir eventos a pasos de groove
  const steps = [];
  const ticksPerStep = midi.header.ppq / 4; // 16th notes
  let lastTick = 0;
  drumTrack.notes.forEach(note => {
    const stepIdx = Math.floor(note.ticks / ticksPerStep);
    if (!steps[stepIdx]) steps[stepIdx] = { k:0, s:0, h:0 };
    // Mapear nota MIDI a drum
    if (note.midi === 36 || note.midi === 35) steps[stepIdx].k = 1; // Kick
    if (note.midi === 38 || note.midi === 40) steps[stepIdx].s = 1; // Snare
    if (note.midi === 42 || note.midi === 44 || note.midi === 46) steps[stepIdx].h = 1; // Hihat
    lastTick = Math.max(lastTick, note.ticks);
  });
  grooves.midi = steps;
  groove = 'midi';
  grooveSelect.value = 'custom';
  statusDiv.textContent = 'Groove MIDI cargado';
}

function playStep(stepIdx) {
  if (isSilent) return;
  let pattern = grooves[groove] || grooves['rock'];
  // Si groove es 'custom', usar midi si está cargado
  if (groove === 'custom' && grooves.midi.length > 0) pattern = grooves.midi;
  const step = pattern[stepIdx % pattern.length];
  if (step && step.k) kick.triggerAttackRelease('C2', '8n');
  if (step && step.s) snare.triggerAttackRelease('16n');
  if (step && step.h) hihat.triggerAttackRelease('16n');
}

function grooveLoop() {
  const stepsPerBar = 16;
  const interval = 60 / bpm / (stepsPerBar / 4); // 16th notes
  playStep(nextStep);
  nextStep++;
  tickTimer = setTimeout(grooveLoop, interval * 1000);
}

function startMetronome() {
  bpm = parseInt(bpmInput.value);
  silenceSeconds = parseInt(silenceInput.value);
  groove = grooveSelect.value;
  nextStep = 0;
  tickCount = 0;
  isSilent = false;
  statusDiv.textContent = 'Groove activo';
  Tone.start(); // Necesario para activar audio en navegadores
  clearTimeout(tickTimer);
  clearTimeout(silenceTimer);
  grooveLoop();
  silenceTimer = setTimeout(startSilence, silenceSeconds * 1000);
}

function startSilence() {
  isSilent = true;
  statusDiv.textContent = 'Silencio... ¡Mantén el groove mentalmente!';
  clearTimeout(silenceTimer);
  silenceTimer = setTimeout(endSilence, silenceSeconds * 1000);
}

function endSilence() {
  isSilent = false;
  statusDiv.textContent = '¡El groove volvió! ¿Seguiste el ritmo?';
  clearTimeout(silenceTimer);
  silenceTimer = setTimeout(startSilence, silenceSeconds * 1000);
}

function stopMetronome() {
  clearTimeout(tickTimer);
  clearTimeout(silenceTimer);
  statusDiv.textContent = 'Detenido';
  isSilent = false;
}

startBtn.onclick = startMetronome;
stopBtn.onclick = stopMetronome;
grooveSelect.onchange = () => { groove = grooveSelect.value; };
