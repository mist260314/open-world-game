// KINTSUGI REACH — pure world/flight logic (no DOM, no canvas).
// A solar skimmer flies an open obsidian sea. Five fractured Titan
// Spires leak ash into an eclipse sky; thread the three orbiting
// ring-shards around each spire to pour molten gold into its cracks.
// Skimming the glass sea charges boost; thermal fissures vault you
// skyward. Mend all five and the eclipse breaks open.

export const WORLD_RADIUS = 2600;
export const SPIRE_COUNT = 5;
export const RINGS_PER_SPIRE = 3;
export const ACHIEVEMENTS = [
  { id: 'first-mend', name: 'First Gold', desc: 'Mend your first Titan Spire' },
  { id: 'skim-master', name: 'Glass Runner', desc: 'Skim the sea for 8 seconds straight' },
  { id: 'thermal', name: 'Thermal Vault', desc: 'Ride a thermal fissure skyward' },
  { id: 'threader', name: 'Needle Threader', desc: 'Thread 6 ring-shards without missing' },
  { id: 'halfway', name: 'Half the Sky', desc: 'Mend 3 spires' },
  { id: 'eclipse', name: 'Eclipse Breaker', desc: 'Mend all 5 spires' },
  { id: 'speed', name: 'Comet', desc: 'Reach 190 speed on boost' },
  { id: 'wanderer', name: 'Far Reach', desc: 'Fly 6000 units in one run' },
];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWorld(seed = 20261224) {
  const rnd = mulberry(seed);
  const spires = [];
  for (let i = 0; i < SPIRE_COUNT; i++) {
    const ang = (i / SPIRE_COUNT) * Math.PI * 2 + rnd() * 0.5;
    const dist = 950 + rnd() * 950;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    const h = 420 + rnd() * 260;
    const rings = [];
    for (let r = 0; r < RINGS_PER_SPIRE; r++) {
      const ra = (r / RINGS_PER_SPIRE) * Math.PI * 2 + i;
      rings.push({
        id: `${i}-${r}`,
        x: x + Math.cos(ra) * 150,
        y: h * (0.42 + r * 0.2),
        z: z + Math.sin(ra) * 150,
        radius: 46,
        done: false,
      });
    }
    spires.push({ id: i, x, z, h, baseR: 74 + rnd() * 30, lean: (rnd() - 0.5) * 0.16, rings, mended: false, mendAnim: 0 });
  }
  const monoliths = [];
  for (let i = 0; i < 150; i++) {
    const ang = rnd() * Math.PI * 2;
    const dist = 180 + Math.pow(rnd(), 0.7) * (WORLD_RADIUS - 200);
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    if (spires.some((s) => Math.hypot(s.x - x, s.z - z) < 260)) continue;
    monoliths.push({
      x, z,
      h: 40 + Math.pow(rnd(), 2) * 330,
      r: 12 + rnd() * 42,
      sides: 5 + Math.floor(rnd() * 3),
      rot: rnd() * Math.PI * 2,
      lean: (rnd() - 0.5) * 0.22,
      gold: rnd(),
    });
  }
  const thermals = [];
  for (let i = 0; i < 14; i++) {
    const ang = rnd() * Math.PI * 2;
    const dist = 320 + rnd() * 1900;
    thermals.push({ x: Math.cos(ang) * dist, z: Math.sin(ang) * dist, r: 95, power: 150 + rnd() * 70 });
  }
  const shards = [];
  for (let i = 0; i < 90; i++) {
    const ang = rnd() * Math.PI * 2;
    const dist = 200 + rnd() * 2300;
    shards.push({ x: Math.cos(ang) * dist, y: 90 + rnd() * 380, z: Math.sin(ang) * dist, s: 8 + rnd() * 26, rot: rnd() * 6.28, spin: (rnd() - 0.5) * 0.6 });
  }
  return { seed, spires, monoliths, thermals, shards };
}

export function createRun(seed = 20261224) {
  return {
    world: createWorld(seed),
    phase: 'menu', // menu | flying | won
    time: 0,
    pos: { x: 0, y: 120, z: 620 },
    yaw: Math.PI, // facing -z toward world centre
    pitch: 0,
    speed: 0,
    boost: 0.45, // 0..1 aether
    boostCap: 1,
    skimming: false,
    skimTime: 0,
    bestSkim: 0,
    distance: 0,
    ringsThreaded: 0,
    ringStreak: 0,
    spiresMended: 0,
    achievements: new Set(),
    events: [],
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function award(run, id) {
  if (!run.achievements.has(id)) {
    run.achievements.add(id);
    run.events.push({ type: 'achievement', id });
  }
}

// input: {turn:-1..1, climb:-1..1, boost:bool, brake:bool}
export function stepRun(run, input, dt) {
  run.events = [];
  if (run.phase !== 'flying') return run.events;
  run.time += dt;
  const p = run.pos;

  run.yaw += input.turn * 1.15 * dt * clamp(run.speed / 70, 0.35, 1.25);
  run.pitch = clamp(run.pitch + input.climb * 0.85 * dt, -0.62, 0.62);
  if (input.climb === 0) run.pitch *= Math.pow(0.35, dt); // settle level

  const boosting = input.boost && run.boost > 0.01;
  if (boosting) run.boost = Math.max(0, run.boost - dt * 0.24);
  const target = input.brake ? 34 : boosting ? 196 : 92;
  run.speed += (target - run.speed) * Math.min(1, dt * (boosting ? 1.5 : 0.8));
  if (run.speed > 188) award(run, 'speed');

  const vx = Math.sin(run.yaw) * Math.cos(run.pitch) * run.speed;
  const vz = -Math.cos(run.yaw) * Math.cos(run.pitch) * run.speed;
  let vy = Math.sin(run.pitch) * run.speed;

  // Sea-skim slipstream: low over the glass charges aether fast.
  run.skimming = p.y < 26 && run.speed > 55;
  if (run.skimming) {
    run.skimTime += dt;
    run.bestSkim = Math.max(run.bestSkim, run.skimTime);
    run.boost = Math.min(run.boostCap, run.boost + dt * 0.3);
    if (run.skimTime >= 8) award(run, 'skim-master');
    run.events.push({ type: 'skim' });
  } else {
    run.skimTime = 0;
    run.boost = Math.min(run.boostCap, run.boost + dt * 0.018);
  }

  // Thermal fissures convert speed into altitude.
  for (const t of run.world.thermals) {
    if (Math.hypot(p.x - t.x, p.z - t.z) < t.r && p.y < 560) {
      vy += t.power;
      run.events.push({ type: 'thermal' });
      award(run, 'thermal');
    }
  }

  p.x += vx * dt;
  p.z += vz * dt;
  p.y += vy * dt;
  run.distance += run.speed * dt;
  if (run.distance > 6000) award(run, 'wanderer');

  // Soft world edge: the ash wall turns you back.
  const dc = Math.hypot(p.x, p.z);
  if (dc > WORLD_RADIUS) {
    p.x *= WORLD_RADIUS / dc;
    p.z *= WORLD_RADIUS / dc;
    run.events.push({ type: 'edge' });
  }
  p.y = clamp(p.y, 7, 780);

  // Ring-shards: thread all three around a spire to mend it.
  for (const spire of run.world.spires) {
    if (spire.mended) { spire.mendAnim = Math.min(1, spire.mendAnim + dt * 0.5); continue; }
    for (const ring of spire.rings) {
      if (ring.done) continue;
      const d = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
      if (d < ring.radius) {
        ring.done = true;
        run.ringsThreaded += 1;
        run.ringStreak += 1;
        if (run.ringStreak >= 6) award(run, 'threader');
        run.events.push({ type: 'ring', spire: spire.id, left: spire.rings.filter((r) => !r.done).length });
        if (spire.rings.every((r) => r.done)) mendSpire(run, spire);
      }
    }
  }
  return run.events;
}

function mendSpire(run, spire) {
  spire.mended = true;
  spire.mendAnim = 0.001;
  run.spiresMended += 1;
  run.boostCap += 0.25;
  run.boost = run.boostCap;
  run.events.push({ type: 'mend', spire: spire.id, total: run.spiresMended });
  award(run, 'first-mend');
  if (run.spiresMended >= 3) award(run, 'halfway');
  if (run.spiresMended >= SPIRE_COUNT) {
    award(run, 'eclipse');
    run.phase = 'won';
    run.events.push({ type: 'won', time: run.time });
  }
}

// Deterministic autopilot used by main.ts verification: steers the real
// stepRun toward the nearest unfinished ring until every spire is mended.
export function autopilot(seed = 20261224, maxSeconds = 900) {
  const run = createRun(seed);
  run.phase = 'flying';
  const dt = 1 / 30;
  let sawSkim = false;
  let sawThermal = false;
  for (let t = 0; t < maxSeconds; t += dt) {
    let target = null;
    let best = Infinity;
    for (const spire of run.world.spires) {
      for (const ring of spire.rings) {
        if (ring.done) continue;
        const d = Math.hypot(run.pos.x - ring.x, run.pos.y - ring.y, run.pos.z - ring.z);
        if (d < best) { best = d; target = ring; }
      }
    }
    if (!target) break;
    const desiredYaw = Math.atan2(target.x - run.pos.x, -(target.z - run.pos.z));
    const yawErr = wrapAngle(desiredYaw - run.yaw);
    const horiz = Math.hypot(target.x - run.pos.x, target.z - run.pos.z);
    const desiredPitch = clamp(Math.atan2(target.y - run.pos.y, Math.max(horiz, 1)), -0.6, 0.6);
    const events = stepRun(run, {
      turn: clamp(yawErr * 2.2, -1, 1),
      climb: clamp((desiredPitch - run.pitch) * 3, -1, 1),
      boost: Math.abs(yawErr) < 0.25 && best > 420,
      brake: best < 190 && Math.abs(yawErr) > 0.5,
    }, dt);
    if (events.some((e) => e.type === 'skim')) sawSkim = true;
    if (events.some((e) => e.type === 'thermal')) sawThermal = true;
    if (run.phase === 'won') break;
  }
  return {
    won: run.phase === 'won',
    time: run.time,
    spiresMended: run.spiresMended,
    ringsThreaded: run.ringsThreaded,
    distance: run.distance,
    sawSkim,
    sawThermal,
    achievements: [...run.achievements],
  };
}
