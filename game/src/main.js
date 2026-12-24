// KINTSUGI REACH — input, game loop, menus, toasts, screenshot presets.
import { createRun, stepRun, ACHIEVEMENTS } from './engine.js';
import { Renderer } from './render.js';
import { Sound } from './sound.js';

const canvas = document.getElementById('cv');
const renderer = new Renderer(canvas);
const sound = new Sound();
let run = createRun();
const keys = new Set();
let bank = 0;
let toast = null;
let toastAge = 0;
let paused = false;
let best = Number(localStorage.getItem('kintsugi-best') || 0);

const $ = (id) => document.getElementById(id);
function showToast(text) { toast = text; toastAge = 0; }

function start() {
  run = createRun();
  run.phase = 'flying';
  renderer.trailL = [];
  renderer.trailR = [];
  $('menu').classList.add('hidden');
  $('won').classList.add('hidden');
  sound.ensure();
  showToast('Mend the five Titan Spires');
}

$('launch').addEventListener('click', start);
$('again').addEventListener('click', start);
window.addEventListener('resize', () => renderer.resize());
renderer.resize();

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === 'Enter' && run.phase !== 'flying') start();
  if (e.code === 'KeyM') showToast(sound.toggleMute() ? 'Sound off' : 'Sound on');
  if (e.code === 'KeyP' && run.phase === 'flying') { paused = !paused; showToast(paused ? 'Paused' : 'Flying'); }
  if (e.code === 'KeyR' && run.phase === 'flying') start();
  if (e.code === 'KeyH') $('help').classList.toggle('hidden');
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

// Pointer steering: hold and drag, or just move with mouse down.
let pointer = null;
canvas.addEventListener('pointerdown', (e) => { pointer = { x: e.clientX, y: e.clientY }; sound.ensure(); });
window.addEventListener('pointermove', (e) => { if (pointer) { pointer.x = e.clientX; pointer.y = e.clientY; } });
window.addEventListener('pointerup', () => { pointer = null; });

// Touch buttons
const touchState = { turn: 0, climb: 0, boost: false };
document.querySelectorAll('[data-touch]').forEach((btn) => {
  const [k, v] = btn.dataset.touch.split(':');
  const on = (e) => { e.preventDefault(); touchState[k] = k === 'boost' ? true : Number(v); sound.ensure(); };
  const off = () => { touchState[k] = k === 'boost' ? false : 0; };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointerleave', off);
});

function readInput() {
  let turn = 0, climb = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) turn -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) turn += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) climb += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) climb -= 1;
  if (pointer && run.phase === 'flying') {
    turn += Math.max(-1, Math.min(1, (pointer.x / window.innerWidth - 0.5) * 2.6));
    climb += Math.max(-1, Math.min(1, (0.52 - pointer.y / window.innerHeight) * 2.6));
  }
  turn += touchState.turn;
  climb += touchState.climb;
  return {
    turn: Math.max(-1, Math.min(1, turn)),
    climb: Math.max(-1, Math.min(1, climb)),
    boost: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space') || touchState.boost,
    brake: keys.has('KeyB') || keys.has('ControlLeft'),
  };
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'ring') {
      sound.ring(run.ringStreak);
      showToast(e.left ? `Ring threaded — ${e.left} to go` : 'The spire drinks the gold…');
    } else if (e.type === 'mend') {
      sound.mend();
      renderer.flash = 0.9;
      renderer.shake = 1;
      const s = run.world.spires[e.spire];
      renderer.burst(s.x, s.h * 0.8, s.z, 130, '#ffd76a', 150);
      renderer.burst(s.x, s.h * 0.5, s.z, 70, '#fff3c4', 100);
      showToast(`Spire mended — ${e.total} of 5 · boost capacity up`);
    } else if (e.type === 'thermal') {
      if (Math.random() < 0.25) sound.thermal();
    } else if (e.type === 'achievement') {
      const a = ACHIEVEMENTS.find((x) => x.id === e.id);
      if (a) showToast(`✦ ${a.name} — ${a.desc}`);
    } else if (e.type === 'won') {
      sound.won();
      const t = Math.round(e.time);
      if (!best || t < best) { best = t; localStorage.setItem('kintsugi-best', String(t)); }
      $('wonTime').textContent = `The eclipse breaks in ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} · best ${Math.floor(best / 60)}:${String(best % 60).padStart(2, '0')}`;
      $('wonAch').textContent = `${run.achievements.size} of ${ACHIEVEMENTS.length} achievements · ${Math.round(run.distance)} units flown`;
      setTimeout(() => $('won').classList.remove('hidden'), 1400);
    }
  }
}

// Screenshot presets (?shot=1..4): deterministic staged moments.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  $('menu').classList.add('hidden');
  run.phase = 'flying';
  const s0 = run.world.spires[0];
  const s1 = run.world.spires[1];
  const s4 = run.world.spires[4];
  if (shot === '1') { // hero: low skim toward a spire, eclipse ahead
    run.pos = { x: s4.x + 430, y: 20, z: s4.z + 880 };
    run.yaw = Math.atan2(s4.x - run.pos.x, -(s4.z - run.pos.z));
    run.speed = 168; run.boost = 0.8; run.skimming = true;
    showToast('Skimming the glass sea');
  } else if (shot === '2') { // threading a ring
    const ring = s0.rings[0];
    run.pos = { x: ring.x - 330, y: ring.y + 14, z: ring.z + 260 };
    run.yaw = Math.atan2(ring.x - run.pos.x, -(ring.z - run.pos.z));
    run.speed = 96; run.boost = 0.55;
    s0.rings[1].done = true; run.ringsThreaded = 1;
    showToast('Thread the gold rings');
  } else if (shot === '3') { // mend moment: beam + burst, two already mended
    for (const s of [run.world.spires[2], run.world.spires[3]]) {
      s.mended = true; s.mendAnim = 1; s.rings.forEach((r) => { r.done = true; });
    }
    run.spiresMended = 2; run.ringsThreaded = 8;
    s1.mended = true; s1.mendAnim = 0.6; s1.rings.forEach((r) => { r.done = true; });
    run.spiresMended = 3;
    run.pos = { x: s1.x - 760, y: 300, z: s1.z + 680 };
    run.yaw = Math.atan2(s1.x - run.pos.x, -(s1.z - run.pos.z));
    run.speed = 150; run.boost = 1;
    renderer.burst(s1.x, s1.h * 0.8, s1.z, 160, '#ffd76a', 170);
    renderer.flash = 0.35;
    showToast('Spire mended — 3 of 5');
  } else if (shot === '4') { // high vista over the Reach
    run.pos = { x: 350, y: 600, z: 1500 };
    run.yaw = -0.5;
    run.pitch = -0.16;
    run.speed = 120; run.boost = 0.7;
    const s = run.world.spires[4];
    s.mended = true; s.mendAnim = 1; s.rings.forEach((r) => { r.done = true; });
    run.spiresMended = 1; run.ringsThreaded = 5;
  }
  // pre-roll trails/particles so the frame is alive
  for (let i = 0; i < 26; i++) {
    stepRun(run, { turn: 0.12, climb: 0, boost: shot === '1', brake: false }, 1 / 30);
    renderer.draw(run, { dt: 1 / 30, bank: 0.35, toast, toastAge: 0.8 });
  }
}

let last = performance.now();
function frame(nowMs) {
  requestAnimationFrame(frame);
  const dt = Math.min((nowMs - last) / 1000, 0.05);
  last = nowMs;
  toastAge += dt;
  if (toastAge > 3) toast = null;
  if (run.phase === 'flying' && !paused && !shot) {
    const input = readInput();
    bank += ((input.turn || 0) - bank) * Math.min(1, dt * 5);
    handleEvents(stepRun(run, input, dt));
    sound.setFlight(run.speed, run.skimming, input.boost && run.boost > 0.01);
  }
  renderer.draw(run, { dt, bank, toast, toastAge });
}
requestAnimationFrame(frame);
