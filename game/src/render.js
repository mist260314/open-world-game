// KINTSUGI REACH — software-3D painter renderer (Canvas 2D).
// Obsidian glass sea with mirrored monoliths, a solar eclipse, gold
// kintsugi veins, ash plumes, light pillars and wingtip ribbons.
// Everything is procedural; no external assets.

const GOLD = '#ffb830';
const GOLD_HI = '#fff3c4';
const CYAN = '#7fe7ff';

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f);
  const g = Math.min(255, ((n >> 8) & 255) * f);
  const b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.trailL = [];
    this.trailR = [];
    this.particles = [];
    this.shake = 0;
    this.flash = 0;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.cv.width = this.w * dpr;
    this.cv.height = this.h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  burst(x, y, z, n, color, speed = 60) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const b = (Math.random() - 0.5) * Math.PI;
      this.particles.push({
        x, y, z,
        vx: Math.cos(a) * Math.cos(b) * speed * (0.3 + Math.random()),
        vy: Math.sin(b) * speed + 26,
        vz: Math.sin(a) * Math.cos(b) * speed * (0.3 + Math.random()),
        life: 1.4 + Math.random() * 1.4, age: 0, color, size: 1.6 + Math.random() * 2.6,
      });
    }
  }

  // Project world -> screen. Camera basis from yaw/pitch.
  makeCam(run, menuOrbit) {
    const p = run.pos;
    let cx, cy, cz, yaw, pitch;
    if (menuOrbit) {
      const a = performance.now() * 0.000045;
      cx = Math.cos(a) * 760; cz = Math.sin(a) * 760; cy = 300;
      yaw = Math.atan2(-cx, cz);
      pitch = -0.1;
    } else {
      const back = 60;
      cx = p.x - Math.sin(run.yaw) * back;
      cz = p.z + Math.cos(run.yaw) * back;
      cy = p.y + 21 - run.pitch * 22;
      yaw = run.yaw;
      pitch = run.pitch * 0.72;
    }
    const sy = Math.sin(yaw), cyw = Math.cos(yaw);
    const sp = Math.sin(pitch), cp = Math.cos(pitch);
    const f = this.h * 0.94;
    return (x, y, z) => {
      const dx = x - cx, dy = y - cy, dz = z - cz;
      // rotate into camera space: forward = (sin yaw, ., -cos yaw)
      const rx = dx * cyw + dz * sy;
      let rz = dx * sy - dz * cyw;
      let ry = dy;
      const ry2 = ry * cp - rz * sp;
      const rz2 = ry * sp + rz * cp;
      ry = ry2; rz = rz2;
      if (rz < 4) return null;
      return {
        x: this.w / 2 + (rx / rz) * f,
        y: this.h * 0.54 - (ry / rz) * f,
        z: rz,
        s: f / rz,
      };
    };
  }

  poly(pts, fill, stroke, lw = 1) {
    if (pts.length < 3 || pts.some((q) => !q)) return;
    const c = this.ctx;
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  }

  line(a, b, stroke, lw = 1) {
    if (!a || !b) return;
    const c = this.ctx;
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
    c.strokeStyle = stroke; c.lineWidth = lw; c.stroke();
  }

  draw(run, opts = {}) {
    const c = this.ctx;
    const { w, h } = this;
    const now = performance.now() / 1000;
    const menu = run.phase === 'menu';
    const proj = this.makeCam(run, menu);
    const mendedFrac = run.spiresMended / run.world.spires.length;

    // ---- sky ----
    const sky = c.createLinearGradient(0, 0, 0, h * 0.72);
    sky.addColorStop(0, '#17102b');
    sky.addColorStop(0.45, '#2a1f3d');
    sky.addColorStop(0.78, mendedFrac > 0.5 ? '#5a3a4d' : '#3d2c46');
    sky.addColorStop(1, '#7a4a3a');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);

    // stars (fade as eclipse breaks)
    c.save();
    for (let i = 0; i < 150; i++) {
      const sx = ((i * 733) % 1000) / 1000 * w;
      const sy2 = ((i * 389) % 1000) / 1000 * h * 0.5;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(now * 0.7 + i * 1.7));
      c.globalAlpha = tw * (1 - mendedFrac * 0.75) * 0.85;
      c.fillStyle = i % 7 === 0 ? GOLD_HI : '#dfe9ff';
      const r = i % 11 === 0 ? 1.8 : 1;
      c.fillRect(sx, sy2, r, r);
    }
    c.restore();

    // ---- eclipse (fixed world direction, far away) ----
    const sunDir = { x: -0.42, y: 0.34, z: -0.84 };
    const camYaw = menu ? Math.atan2(-Math.cos(now * 0.045) * 760, Math.sin(now * 0.045) * 760) : run.yaw;
    const rel = Math.atan2(sunDir.x, -sunDir.z) - camYaw;
    const ex = w / 2 + Math.sin(rel) * w * 0.85;
    const ey = h * 0.3 - (menu ? 0 : run.pitch * h * 0.35);
    if (Math.cos(rel) > -0.15) {
      const R = h * 0.17;
      const glow = c.createRadialGradient(ex, ey, R * 0.6, ex, ey, R * 3.1);
      glow.addColorStop(0, 'rgba(255,184,48,0.5)');
      glow.addColorStop(0.35, 'rgba(255,140,60,0.18)');
      glow.addColorStop(1, 'rgba(255,140,60,0)');
      c.fillStyle = glow;
      c.fillRect(ex - R * 3.1, ey - R * 3.1, R * 6.2, R * 6.2);
      // corona rays
      c.save();
      c.translate(ex, ey);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + now * 0.012;
        const len = R * (1.25 + 0.55 * Math.abs(Math.sin(i * 2.39 + now * 0.4)));
        c.strokeStyle = `rgba(255,214,130,${0.1 + 0.16 * Math.abs(Math.sin(i * 1.3))})`;
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02);
        c.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        c.stroke();
      }
      c.restore();
      c.beginPath(); c.arc(ex, ey, R, 0, 7); c.fillStyle = '#0a0714'; c.fill();
      c.beginPath(); c.arc(ex, ey, R, 0, 7);
      c.strokeStyle = GOLD_HI; c.lineWidth = 3; c.stroke();
      c.beginPath(); c.arc(ex, ey, R * 1.045, 0, 7);
      c.strokeStyle = 'rgba(255,184,48,0.55)'; c.lineWidth = 6; c.stroke();
      if (mendedFrac >= 1) { // broken eclipse: gold flood
        const flood = c.createRadialGradient(ex, ey, 0, ex, ey, R * 2.2);
        flood.addColorStop(0, 'rgba(255,243,196,0.95)');
        flood.addColorStop(1, 'rgba(255,184,48,0)');
        c.fillStyle = flood;
        c.beginPath(); c.arc(ex, ey, R * 2.2, 0, 7); c.fill();
      }
    }

    // ---- sea ----
    const horizon = proj(run.pos.x + Math.sin(camYaw) * 4000, 0, run.pos.z - Math.cos(camYaw) * 4000);
    const hy = horizon ? horizon.y : h * 0.54;
    const sea = c.createLinearGradient(0, Math.max(hy, 0), 0, h);
    sea.addColorStop(0, '#3d6b74');
    sea.addColorStop(0.25, '#1d3448');
    sea.addColorStop(1, '#070b14');
    c.fillStyle = sea;
    c.fillRect(0, Math.max(hy, 0), w, h - Math.max(hy, 0));

    // gold reflection column under the eclipse
    if (Math.cos(rel) > -0.15) {
      c.save();
      c.globalAlpha = 0.5;
      for (let i = 0; i < 46; i++) {
        const yy = hy + (i / 46) * (h - hy);
        const spread = 14 + i * i * 0.16;
        const off = Math.sin(i * 12.9898 + now * 1.6) * spread * 0.5;
        const len = spread * (0.5 + 0.5 * Math.abs(Math.sin(i * 4.7 + now)));
        c.strokeStyle = i % 3 ? 'rgba(255,184,48,0.5)' : 'rgba(255,243,196,0.75)';
        c.lineWidth = 1 + i * 0.07;
        c.beginPath();
        c.moveTo(ex + off - len / 2, yy);
        c.lineTo(ex + off + len / 2, yy);
        c.stroke();
      }
      c.restore();
    }

    // sea grid (glass panes) around the player
    c.save();
    c.strokeStyle = 'rgba(127,231,255,0.13)';
    c.lineWidth = 1;
    const gx = Math.round(run.pos.x / 220) * 220;
    const gz = Math.round(run.pos.z / 220) * 220;
    for (let i = -9; i <= 9; i++) {
      this.line(proj(gx + i * 220, 0, gz - 2000), proj(gx + i * 220, 0, gz + 2000), 'rgba(127,231,255,0.10)');
      this.line(proj(gx - 2000, 0, gz + i * 220), proj(gx + 2000, 0, gz + i * 220), 'rgba(127,231,255,0.10)');
    }
    c.restore();

    // glass sparkles drifting on the sea surface
    c.save();
    for (let i = 0; i < 130; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const dist = 90 + ((i * 613) % 1500);
      const q = proj(run.pos.x + Math.cos(a) * dist, 0.6, run.pos.z + Math.sin(a) * dist);
      if (!q) continue;
      const tw = Math.abs(Math.sin(now * 1.8 + i * 2.7));
      c.globalAlpha = 0.12 + tw * 0.5;
      c.fillStyle = i % 5 === 0 ? GOLD_HI : '#a8e6f5';
      const len = Math.min(26, q.s * (6 + tw * 14));
      c.fillRect(q.x - len / 2, q.y, len, Math.max(1, q.s * 0.9));
    }
    c.restore();

    // ---- collect drawables sorted far -> near ----
    const items = [];
    for (const m of run.world.monoliths) items.push({ kind: 'mono', o: m, d: Math.hypot(m.x - run.pos.x, m.z - run.pos.z) });
    for (const s of run.world.spires) items.push({ kind: 'spire', o: s, d: Math.hypot(s.x - run.pos.x, s.z - run.pos.z) });
    for (const s of run.world.shards) items.push({ kind: 'shard', o: s, d: Math.hypot(s.x - run.pos.x, s.z - run.pos.z) });
    items.sort((a, b) => b.d - a.d);

    // mirrored reflections first (under everything)
    c.save();
    c.globalAlpha = 0.16;
    for (const it of items) {
      if (it.d > 1500 || it.kind === 'shard') continue;
      this.drawPrism(proj, it.o, true, run, now);
    }
    c.restore();

    for (const it of items) {
      if (it.d > 3400 || it.d < 78) continue;
      if (it.kind === 'shard') this.drawShard(proj, it.o, now);
      else this.drawPrism(proj, it.o, false, run, now);
    }

    // thermals: rising gold columns
    for (const t of run.world.thermals) {
      const base = proj(t.x, 0, t.z);
      if (!base || base.z > 2600) continue;
      for (let i = 0; i < 22; i++) {
        const ph = (now * 0.55 + i / 22) % 1;
        const a = ph * 9 + i;
        const q = proj(t.x + Math.cos(a) * t.r * 0.55 * (1 - ph * 0.4), ph * 520, t.z + Math.sin(a) * t.r * 0.55 * (1 - ph * 0.4));
        if (!q) continue;
        c.globalAlpha = (1 - ph) * 0.75;
        c.fillStyle = i % 3 ? GOLD : GOLD_HI;
        c.beginPath(); c.arc(q.x, q.y, Math.min(4, Math.max(1, q.s * 2.4)), 0, 7); c.fill();
      }
      c.globalAlpha = 1;
      const ringPts = [];
      for (let i = 0; i <= 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        ringPts.push(proj(t.x + Math.cos(a) * t.r, 1, t.z + Math.sin(a) * t.r));
      }
      c.strokeStyle = 'rgba(255,184,48,0.4)';
      c.lineWidth = 2;
      c.beginPath();
      ringPts.forEach((q, i) => { if (q) i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); });
      c.stroke();
    }

    // spire beams + ash plumes + rings (on top of prisms)
    for (const s of run.world.spires) this.drawSpireFx(proj, s, run, now);

    // particles
    const dt = Math.min(opts.dt || 0.016, 0.05);
    this.particles = this.particles.filter((pt) => (pt.age += dt) < pt.life);
    for (const pt of this.particles) {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt;
      pt.vy -= 30 * dt;
      const q = proj(pt.x, pt.y, pt.z);
      if (!q) continue;
      c.globalAlpha = 1 - pt.age / pt.life;
      c.fillStyle = pt.color;
      c.beginPath(); c.arc(q.x, q.y, Math.min(6, Math.max(0.8, q.s * pt.size)), 0, 7); c.fill();
    }
    c.globalAlpha = 1;

    if (!menu) {
      this.drawTrails(proj, run, now);
      this.drawSkimmer(run, now, opts);
      this.drawHud(run, now, opts);
    }

    // vignette + speed lines
    const vg = c.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(4,2,10,0.55)');
    c.fillStyle = vg;
    c.fillRect(0, 0, w, h);
    if (!menu && run.speed > 140) {
      c.save();
      c.strokeStyle = 'rgba(255,243,196,0.35)';
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + Math.sin(now * 7 + i) * 0.1;
        const r0 = h * (0.34 + 0.1 * Math.abs(Math.sin(i * 3.1 + now * 3)));
        const r1 = r0 + (run.speed - 140) * 0.9;
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(w / 2 + Math.cos(a) * r0 * 1.5, h / 2 + Math.sin(a) * r0);
        c.lineTo(w / 2 + Math.cos(a) * r1 * 1.5, h / 2 + Math.sin(a) * r1);
        c.stroke();
      }
      c.restore();
    }
    if (this.flash > 0) {
      c.fillStyle = `rgba(255,230,170,${this.flash * 0.5})`;
      c.fillRect(0, 0, w, h);
      this.flash = Math.max(0, this.flash - dt * 1.6);
    }
  }

  drawPrism(proj, o, mirrored, run, now) {
    const isSpire = o.rings !== undefined;
    const sides = isSpire ? 7 : o.sides;
    const baseR = isSpire ? o.baseR : o.r;
    const topR = baseR * (isSpire ? 0.16 : 0.3);
    const rot = isSpire ? o.id * 1.3 : o.rot;
    const lean = o.lean || 0;
    const H = o.h * (mirrored ? -1 : 1);
    const base = [], top = [];
    for (let i = 0; i < sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const jag = 1 + 0.24 * Math.sin(i * 12.9898 + (isSpire ? o.id * 7 : o.x * 0.01));
      base.push(proj(o.x + Math.cos(a) * baseR * jag, 0, o.z + Math.sin(a) * baseR * jag));
      top.push(proj(o.x + Math.cos(a) * topR * jag + lean * o.h, H, o.z + Math.sin(a) * topR * jag));
    }
    const apex = proj(o.x + lean * o.h, H * 1.06, o.z);
    const mended = isSpire && o.mended;
    const goldAmt = isSpire ? (mended ? 1 : 0.35) : o.gold;
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const faceAng = rot + ((i + 0.5) / sides) * Math.PI * 2;
      const light = 0.45 + 0.75 * Math.max(0, Math.cos(faceAng - 2.6));
      const col = shade(isSpire ? '#35305a' : '#2a3352', light);
      this.poly([base[i], base[j], top[j], top[i]], col);
      this.poly([top[i], top[j], apex], shade('#453d6e', light));
      // kintsugi vein up the face
      if (goldAmt > 0.25 && !mirrored) {
        const c = this.ctx;
        const segs = 5;
        let prev = null;
        for (let k = 0; k <= segs; k++) {
          const f = k / segs;
          const wob = Math.sin(k * 2.7 + i * 5.1 + (isSpire ? o.id : o.z * 0.02)) * baseR * 0.34 * (1 - f);
          const px = o.x + Math.cos(faceAng) * (baseR + (topR - baseR) * f) * 0.96 - Math.sin(faceAng) * wob + lean * o.h * f;
          const pz = o.z + Math.sin(faceAng) * (baseR + (topR - baseR) * f) * 0.96 + Math.cos(faceAng) * wob;
          const q = proj(px, o.h * f * 0.96, pz);
          if (q && prev) {
            c.strokeStyle = mended ? GOLD_HI : `rgba(255,184,48,${0.35 + goldAmt * 0.5})`;
            c.lineWidth = Math.min(3.4, Math.max(1, q.s * (mended ? 3.2 : 2)));
            c.beginPath(); c.moveTo(prev.x, prev.y); c.lineTo(q.x, q.y); c.stroke();
          }
          prev = q;
        }
      }
    }
    if (isSpire && !mirrored) {
      // fractured crown shards orbiting the peak
      const c = this.ctx;
      for (let i = 0; i < 5; i++) {
        const a = now * 0.24 + i * 1.256 + o.id;
        const q = proj(o.x + Math.cos(a) * baseR * 1.15 + lean * o.h, o.h * (0.88 + 0.08 * Math.sin(now + i * 2)), o.z + Math.sin(a) * baseR * 1.15);
        if (!q) continue;
        const s = Math.max(2, q.s * 16);
        c.fillStyle = mended ? '#3a2c50' : '#241f3d';
        c.beginPath();
        c.moveTo(q.x, q.y - s); c.lineTo(q.x + s * 0.6, q.y + s * 0.5); c.lineTo(q.x - s * 0.6, q.y + s * 0.5);
        c.closePath(); c.fill();
        c.strokeStyle = mended ? GOLD : 'rgba(255,184,48,0.4)';
        c.lineWidth = 1.2; c.stroke();
      }
    }
  }

  drawShard(proj, s, now) {
    const bob = Math.sin(now * 0.8 + s.rot * 4) * 9;
    const q = proj(s.x, s.y + bob, s.z);
    if (!q || q.z > 2600 || q.z < 130) return;
    const c = this.ctx;
    const r = Math.min(24, Math.max(1.5, q.s * s.s));
    const a = s.rot + now * s.spin;
    c.fillStyle = '#2a2347';
    c.beginPath();
    c.moveTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 1.7);
    c.lineTo(q.x + Math.cos(a + 2.1) * r * 0.8, q.y + Math.sin(a + 2.1) * r);
    c.lineTo(q.x + Math.cos(a + 4.2) * r * 0.8, q.y + Math.sin(a + 4.2) * r);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,184,48,0.55)';
    c.lineWidth = 1; c.stroke();
  }

  drawSpireFx(proj, s, run, now) {
    const c = this.ctx;
    const top = proj(s.x + (s.lean || 0) * s.h, s.h * 1.04, s.z);
    if (s.mended && top) {
      // permanent light pillar into the eclipse
      const grad = c.createLinearGradient(top.x, top.y, top.x, -60);
      grad.addColorStop(0, 'rgba(255,243,196,0.9)');
      grad.addColorStop(1, 'rgba(255,184,48,0)');
      c.fillStyle = grad;
      const bw = Math.min(24, Math.max(3, top.s * 26 * (0.7 + s.mendAnim * 0.6)));
      c.beginPath();
      c.moveTo(top.x - bw / 2, top.y);
      c.lineTo(top.x - bw * 0.22, -60);
      c.lineTo(top.x + bw * 0.22, -60);
      c.lineTo(top.x + bw / 2, top.y);
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,243,196,0.16)';
      c.beginPath();
      c.moveTo(top.x - bw * 1.5, top.y);
      c.lineTo(top.x - bw * 0.6, -60);
      c.lineTo(top.x + bw * 0.6, -60);
      c.lineTo(top.x + bw * 1.5, top.y);
      c.closePath(); c.fill();
    } else if (top && top.z < 3200) {
      // ash plume leaking from the fracture
      for (let i = 0; i < 16; i++) {
        const ph = (now * 0.11 + i / 16) % 1;
        const q = proj(
          s.x + (s.lean || 0) * s.h + Math.sin(ph * 7 + i) * 46 * ph + ph * 130,
          s.h + ph * 420,
          s.z + Math.cos(ph * 5 + i * 2) * 40 * ph,
        );
        if (!q) continue;
        c.globalAlpha = (1 - ph) * 0.32;
        c.fillStyle = '#14101f';
        c.beginPath(); c.arc(q.x, q.y, Math.min(54, Math.max(2, q.s * (20 + ph * 90))), 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    }
    // ring-shards
    for (const ring of s.rings) {
      if (ring.done) continue;
      const centre = proj(ring.x, ring.y, ring.z);
      if (!centre || centre.z > 3200) continue;
      const pulse = 1 + Math.sin(now * 3 + ring.x * 0.01) * 0.06;
      // ring plane faces outward from the spire axis
      const nx = ring.x - s.x, nz = ring.z - s.z;
      const nl = Math.hypot(nx, nz) || 1;
      const tx = -nz / nl, tz = nx / nl;
      const pts = [];
      for (let i = 0; i <= 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        pts.push(proj(
          ring.x + tx * Math.cos(a) * ring.radius * pulse,
          ring.y + Math.sin(a) * ring.radius * pulse,
          ring.z + tz * Math.cos(a) * ring.radius * pulse,
        ));
      }
      c.save();
      c.shadowColor = GOLD;
      c.shadowBlur = 16;
      c.strokeStyle = GOLD;
      c.lineWidth = Math.min(9, Math.max(2, centre.s * 5));
      c.beginPath();
      pts.forEach((q, i) => { if (q) i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); });
      c.stroke();
      c.strokeStyle = GOLD_HI;
      c.lineWidth = Math.max(1, centre.s * 1.8);
      c.stroke();
      c.restore();
      // orbiting shardlets on the ring
      for (let i = 0; i < 3; i++) {
        const a = now * 1.4 + i * 2.09;
        const q = proj(ring.x + tx * Math.cos(a) * ring.radius, ring.y + Math.sin(a) * ring.radius, ring.z + tz * Math.cos(a) * ring.radius);
        if (!q) continue;
        c.fillStyle = GOLD_HI;
        c.beginPath(); c.arc(q.x, q.y, Math.max(1.6, q.s * 4), 0, 7); c.fill();
      }
    }
  }

  drawTrails(proj, run, now) {
    const p = run.pos;
    const rx = Math.cos(run.yaw), rz = Math.sin(run.yaw);
    const push = (arr, side) => {
      arr.push({ x: p.x + rx * 17 * side, y: p.y - 1, z: p.z + rz * 17 * side, t: now });
      while (arr.length && now - arr[0].t > 1.15) arr.shift();
    };
    push(this.trailL, -1);
    push(this.trailR, 1);
    const c = this.ctx;
    for (const [arr, col] of [[this.trailL, CYAN], [this.trailR, GOLD]]) {
      for (let i = 1; i < arr.length; i++) {
        const a = proj(arr[i - 1].x, arr[i - 1].y, arr[i - 1].z);
        const b = proj(arr[i].x, arr[i].y, arr[i].z);
        if (!a || !b) continue;
        const f = i / arr.length;
        c.strokeStyle = col;
        c.globalAlpha = f * (run.speed > 120 ? 0.85 : 0.45);
        c.lineWidth = 1 + f * 3.4;
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }
    }
    c.globalAlpha = 1;
    if (run.skimming && Math.random() < 0.8) {
      this.burst(p.x, 4, p.z, 2, '#bfefff', 34);
    }
  }

  drawSkimmer(run, now, opts) {
    const c = this.ctx;
    const { w, h } = this;
    const bank = (opts.bank || 0);
    const bob = Math.sin(now * 2.1) * 3;
    const cx = w / 2 + bank * -26;
    const cy = h * 0.8 + bob - run.pitch * h * 0.05;
    const S = Math.min(w, h) / 840;
    c.save();
    c.translate(cx, cy);
    c.rotate(bank * 0.42);
    c.scale(S, S);
    const flex = Math.sin(now * 3.2) * 4 + run.speed * 0.02;
    // shadow glow on the sea
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath(); c.ellipse(0, 128, 190, 26, 0, 0, 7); c.fill();
    // wings (swept delta, gold leading edge)
    for (const side of [-1, 1]) {
      const grad = c.createLinearGradient(0, 0, side * 240, 60);
      grad.addColorStop(0, '#3d3468');
      grad.addColorStop(1, '#171233');
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(side * 14, -46);
      c.quadraticCurveTo(side * 150, -18 - flex, side * 252, 34 - flex * 1.6);
      c.quadraticCurveTo(side * 160, 44, side * 40, 52);
      c.closePath(); c.fill();
      c.strokeStyle = GOLD;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(side * 14, -46);
      c.quadraticCurveTo(side * 150, -18 - flex, side * 252, 34 - flex * 1.6);
      c.stroke();
      // wingtip light
      c.fillStyle = side < 0 ? CYAN : GOLD_HI;
      c.shadowColor = c.fillStyle; c.shadowBlur = 18;
      c.beginPath(); c.arc(side * 252, 34 - flex * 1.6, 6, 0, 7); c.fill();
      c.shadowBlur = 0;
      // gold vein across the wing
      c.strokeStyle = 'rgba(255,184,48,0.65)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(side * 30, -20);
      c.quadraticCurveTo(side * 120, 2, side * 205, 30 - flex);
      c.stroke();
    }
    // fuselage
    const body = c.createLinearGradient(-30, 0, 30, 0);
    body.addColorStop(0, '#241d4a');
    body.addColorStop(0.5, '#574a8f');
    body.addColorStop(1, '#241d4a');
    c.fillStyle = body;
    c.beginPath();
    c.moveTo(0, -118);
    c.quadraticCurveTo(30, -40, 26, 58);
    c.quadraticCurveTo(14, 82, 0, 84);
    c.quadraticCurveTo(-14, 82, -26, 58);
    c.quadraticCurveTo(-30, -40, 0, -118);
    c.fill();
    c.strokeStyle = 'rgba(255,184,48,0.8)';
    c.lineWidth = 2; c.stroke();
    // canopy
    const can = c.createLinearGradient(0, -96, 0, -18);
    can.addColorStop(0, '#cfe9ff');
    can.addColorStop(1, '#2c5f7a');
    c.fillStyle = can;
    c.beginPath();
    c.moveTo(0, -96);
    c.quadraticCurveTo(17, -58, 13, -16);
    c.quadraticCurveTo(0, -6, -13, -16);
    c.quadraticCurveTo(-17, -58, 0, -96);
    c.fill();
    // tail fin + engine glow
    c.fillStyle = '#2c2456';
    c.beginPath();
    c.moveTo(0, 34); c.lineTo(0, 96); c.lineTo(20, 74); c.lineTo(8, 40);
    c.closePath(); c.fill();
    const eg = c.createRadialGradient(0, 84, 2, 0, 84, 46 + run.speed * 0.24);
    eg.addColorStop(0, 'rgba(255,243,196,0.95)');
    eg.addColorStop(0.4, 'rgba(255,184,48,0.55)');
    eg.addColorStop(1, 'rgba(255,140,60,0)');
    c.fillStyle = eg;
    c.beginPath(); c.arc(0, 84, 46 + run.speed * 0.24, 0, 7); c.fill();
    c.restore();
  }

  drawHud(run, now, opts) {
    const c = this.ctx;
    const { w, h } = this;
    c.save();
    // spire pips top-centre
    const n = run.world.spires.length;
    for (let i = 0; i < n; i++) {
      const x = w / 2 + (i - (n - 1) / 2) * 34;
      const s = run.world.spires[i];
      c.save();
      c.translate(x, 40);
      c.rotate(Math.PI / 4);
      if (s.mended) {
        c.fillStyle = GOLD;
        c.shadowColor = GOLD; c.shadowBlur = 14;
        c.fillRect(-8, -8, 16, 16);
      } else {
        const done = s.rings.filter((r) => r.done).length;
        c.strokeStyle = done ? GOLD : 'rgba(223,233,255,0.55)';
        c.lineWidth = 2;
        c.strokeRect(-8, -8, 16, 16);
        if (done) { c.fillStyle = 'rgba(255,184,48,0.5)'; c.fillRect(-8, 8 - 16 * done / 3, 16, 16 * done / 3); }
      }
      c.restore();
    }
    c.fillStyle = 'rgba(255,243,196,0.92)';
    c.font = '600 13px Georgia, serif';
    c.textAlign = 'center';
    c.fillText(`SPIRES MENDED  ${run.spiresMended} / ${n}`, w / 2, 72);

    // compass strip with spire bearings
    const cw = Math.min(520, w * 0.55);
    c.strokeStyle = 'rgba(223,233,255,0.25)';
    c.beginPath(); c.moveTo(w / 2 - cw / 2, 92); c.lineTo(w / 2 + cw / 2, 92); c.stroke();
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    c.font = '11px Georgia, serif';
    for (let i = 0; i < 8; i++) {
      let rel = (i * Math.PI / 4) - run.yaw;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      if (Math.abs(rel) > 1.25) continue;
      const x = w / 2 + (rel / 1.25) * (cw / 2);
      c.fillStyle = 'rgba(223,233,255,0.7)';
      c.fillText(dirs[i], x, 88);
    }
    for (const s of run.world.spires) {
      const bearing = Math.atan2(s.x - run.pos.x, -(s.z - run.pos.z));
      let rel = Math.atan2(Math.sin(bearing - run.yaw), Math.cos(bearing - run.yaw));
      if (Math.abs(rel) > 1.25) continue;
      const x = w / 2 + (rel / 1.25) * (cw / 2);
      c.fillStyle = s.mended ? GOLD : '#ff7a5c';
      c.beginPath();
      c.moveTo(x, 96); c.lineTo(x + 5, 104); c.lineTo(x - 5, 104);
      c.closePath(); c.fill();
    }

    // objective line
    c.font = 'italic 15px Georgia, serif';
    c.fillStyle = 'rgba(255,243,196,0.9)';
    const next = run.world.spires.find((s) => !s.mended);
    if (next) {
      const left = next.rings.filter((r) => !r.done).length;
      const d = Math.round(Math.hypot(next.x - run.pos.x, next.z - run.pos.z));
      c.fillText(`Thread the gold rings — ${left} shard${left === 1 ? '' : 's'} left on the nearest spire · ${d}m`, w / 2, 122);
    }

    // boost arc bottom-left
    const bx = 92, by = h - 84;
    c.lineWidth = 9;
    c.strokeStyle = 'rgba(223,233,255,0.18)';
    c.beginPath(); c.arc(bx, by, 52, Math.PI * 0.75, Math.PI * 2.25); c.stroke();
    const frac = Math.min(1, run.boost / run.boostCap);
    c.strokeStyle = run.skimming ? CYAN : GOLD;
    c.shadowColor = c.strokeStyle; c.shadowBlur = run.skimming ? 16 : 6;
    c.beginPath(); c.arc(bx, by, 52, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * frac); c.stroke();
    c.shadowBlur = 0;
    c.fillStyle = '#fff3c4';
    c.font = '700 21px Georgia, serif';
    c.fillText(String(Math.round(run.speed)), bx, by + 2);
    c.font = '10px Georgia, serif';
    c.fillStyle = 'rgba(223,233,255,0.75)';
    c.fillText('SPEED', bx, by + 18);
    c.fillText(run.skimming ? 'SKIMMING — AETHER RISING' : 'AETHER · SHIFT BOOST', bx, by + 74);

    // minimap bottom-right
    const mx = w - 104, my = h - 104, mr = 78;
    c.beginPath(); c.arc(mx, my, mr, 0, 7);
    c.fillStyle = 'rgba(10,14,28,0.62)'; c.fill();
    c.strokeStyle = 'rgba(255,184,48,0.5)'; c.lineWidth = 1.6; c.stroke();
    const scale = mr / 2700;
    for (const s of run.world.spires) {
      const x = mx + s.x * scale, y = my + s.z * scale;
      c.fillStyle = s.mended ? GOLD : '#ff7a5c';
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4);
      c.fillRect(-4.5, -4.5, 9, 9); c.restore();
    }
    for (const t of run.world.thermals) {
      c.fillStyle = 'rgba(255,184,48,0.55)';
      c.beginPath(); c.arc(mx + t.x * scale, my + t.z * scale, 2.2, 0, 7); c.fill();
    }
    const px = mx + run.pos.x * scale, py = my + run.pos.z * scale;
    c.save(); c.translate(px, py); c.rotate(run.yaw);
    c.fillStyle = '#fff';
    c.beginPath(); c.moveTo(0, -8); c.lineTo(5, 6); c.lineTo(-5, 6); c.closePath(); c.fill();
    c.restore();
    c.fillStyle = 'rgba(223,233,255,0.7)';
    c.font = '10px Georgia, serif';
    c.fillText('THE REACH', mx, my + mr + 16);

    // timer + rings
    c.textAlign = 'left';
    c.font = '600 14px Georgia, serif';
    c.fillStyle = 'rgba(255,243,196,0.9)';
    const mm = String(Math.floor(run.time / 60)).padStart(2, '0');
    const ss = String(Math.floor(run.time % 60)).padStart(2, '0');
    c.fillText(`${mm}:${ss}   ·   rings ${run.ringsThreaded}/15`, 22, 36);
    c.restore();

    if (opts.toast) {
      c.save();
      c.globalAlpha = Math.min(1, opts.toastAge < 0.25 ? opts.toastAge * 4 : opts.toastAge > 2.4 ? (3 - opts.toastAge) * 1.7 : 1);
      c.font = '700 24px Georgia, serif';
      c.textAlign = 'center';
      c.fillStyle = GOLD_HI;
      c.shadowColor = GOLD; c.shadowBlur = 18;
      c.fillText(opts.toast, w / 2, h * 0.3);
      c.restore();
    }
  }
}
