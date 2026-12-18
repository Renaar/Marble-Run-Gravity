'use strict';

/* =====================================================================
 * Mode incrémental : la piscine à billes (objectif final).
 *
 * Chaque point encaissé verse une bille dans la piscine. Les contenants
 * (capacités dans ECO.pool, js/incremental.js) se remplissent l'un après
 * l'autre : un contenant est plein quand le total cumulé atteint sa
 * capacité, et le suivant prend le relais avec toutes les billes.
 *
 * Ce fichier dessine les contenants (en cm, sol à y = 0, le haut vers
 * les y négatifs) et anime la fenêtre 🏊. Pas de physique : les billes
 * sont rangées en quinconce et tombent à leur place quand elles arrivent.
 * ===================================================================== */

const POOL_DRAWN = 240;          // billes dessinées dans un contenant plein

/* bx0..bx1 / by0..by1 : boîte englobante (cadrage) ;
   inner : intérieur où vont les billes [x0, yTop, x1, yBottom] (+ évasement) */
const POOL_SHAPES = {
  verre: {
    box: [-6, -13, 6, 1], inner: [-3.6, -11, 3.6, -0.8], flare: 0.6,
    draw(ctx) {
      ctx.beginPath();
      ctx.moveTo(-4.3, -11.8); ctx.lineTo(-3.5, 0); ctx.lineTo(3.5, 0); ctx.lineTo(4.3, -11.8);
      ctx.strokeStyle = 'rgba(120,160,190,0.9)'; ctx.lineWidth = 0.5; ctx.stroke();
      ctx.fillStyle = 'rgba(170,210,235,0.35)';
      ctx.fillRect(-3.5, -0.8, 7, 0.8);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.35;
      ctx.beginPath(); ctx.moveTo(-3.3, -10); ctx.lineTo(-2.8, -2); ctx.stroke();
    },
  },
  seau: {
    box: [-22, -46, 22, 2], inner: [-14, -30, 14, -1.5], flare: 2.5,
    draw(ctx) {
      ctx.beginPath();
      ctx.moveTo(-17, -32); ctx.lineTo(-14, 0); ctx.lineTo(14, 0); ctx.lineTo(17, -32);
      ctx.strokeStyle = '#7d8793'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = '#a7b0ba'; ctx.lineWidth = 1;
      for (const y of [-24, -10]) { ctx.beginPath(); ctx.moveTo(-16.3 + (y + 32) * 0.09, y); ctx.lineTo(16.3 - (y + 32) * 0.09, y); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, -30, 17, Math.PI * 1.08, Math.PI * 1.92);
      ctx.strokeStyle = '#5d6670'; ctx.lineWidth = 1; ctx.stroke();
    },
  },
  baignoire: {
    box: [-105, -80, 105, 6], inner: [-80, -55, 80, -8],
    draw(ctx) {
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-88, -58); ctx.lineTo(-88, -25); ctx.quadraticCurveTo(-88, -6, -66, -6);
      ctx.lineTo(66, -6); ctx.quadraticCurveTo(88, -6, 88, -25); ctx.lineTo(88, -58);
      ctx.lineTo(80, -58); ctx.lineTo(80, -14); ctx.lineTo(-80, -14); ctx.lineTo(-80, -58); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c9a227';
      for (const x of [-70, 70]) { ctx.beginPath(); ctx.ellipse(x, -2, 6, 5, 0, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = '#8d96a0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(74, -58); ctx.lineTo(74, -72); ctx.lineTo(62, -72); ctx.stroke();
    },
  },
  jacuzzi: {
    box: [-130, -110, 130, 4], inner: [-95, -84, 95, -10],
    draw(ctx) {
      ctx.fillStyle = '#9b6b43';
      ctx.fillRect(-110, -92, 15, 92); ctx.fillRect(95, -92, 15, 92); ctx.fillRect(-110, -10, 220, 10);
      ctx.strokeStyle = '#6e4a2b'; ctx.lineWidth = 1.5;
      for (const x of [-105, -100, 100, 105]) { ctx.beginPath(); ctx.moveTo(x, -92); ctx.lineTo(x, 0); ctx.stroke(); }
      ctx.fillStyle = '#4a3220'; ctx.fillRect(-114, -96, 228, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';                 // bulles
      for (let i = 0; i < 14; i++) {
        ctx.beginPath(); ctx.arc(-85 + i * 13, -100 - (i * 37 % 11), 2 + (i % 3), 0, TAU); ctx.fill();
      }
    },
  },
  gonflable: {
    box: [-190, -110, 190, 4], inner: [-150, -70, 150, -4],
    draw(ctx) {
      ctx.fillStyle = '#3d9be0'; ctx.strokeStyle = '#1f6aa5'; ctx.lineWidth = 2.5;
      for (const y of [-52, -22]) {
        ctx.beginPath(); ctx.ellipse(-158, y, 14, 22, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(158, y, 14, 22, 0, 0, TAU); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#69b8f0';
      ctx.fillRect(-150, -4, 300, 4);
      ctx.fillStyle = '#ffffff';
      for (const x of [-158, 158]) { ctx.beginPath(); ctx.arc(x - 4, -60, 3, 0, TAU); ctx.fill(); }
    },
  },
  jardin: {
    box: [-310, -190, 310, 6], inner: [-250, -128, 250, -3],
    draw(ctx) {
      ctx.fillStyle = '#5f7d95';
      ctx.fillRect(-262, -134, 12, 134); ctx.fillRect(250, -134, 12, 134);
      ctx.fillStyle = '#8eb3cf'; ctx.fillRect(-266, -140, 532, 8);
      ctx.strokeStyle = '#3c5468'; ctx.lineWidth = 3;
      for (let x = -262; x <= 262; x += 75) { ctx.beginPath(); ctx.moveTo(x, -132); ctx.lineTo(x, 0); ctx.stroke(); }
      ctx.strokeStyle = '#b9c2ca'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(275, 0); ctx.lineTo(262, -165); ctx.moveTo(298, 0); ctx.lineTo(285, -165);
      for (let y = -30; y > -160; y -= 30) { ctx.moveTo(273 + (y / -165) * -13 + 0, y); ctx.lineTo(296 + (y / -165) * -13, y); }
      ctx.stroke();
    },
  },
  municipale: {
    box: [-1330, -120, 1330, 560], inner: [-1250, 8, 1250, 500], ground: true,
    draw(ctx) { drawInGround(ctx, 1250, 500, 6, '#d94b3d', false); },
  },
  olympique: {
    box: [-2650, -200, 2650, 1060], inner: [-2500, 8, 2500, 1000], ground: true,
    draw(ctx) { drawInGround(ctx, 2500, 1000, 8, '#e6c229', true); },
  },
};

/* bassin enterré : margelle, couloirs, échelle (et plots de départ) */
function drawInGround(ctx, hw, depth, lanes, ropeColor, blocks) {
  const u = hw / 1250;                            // unité des décors
  ctx.fillStyle = '#d8d2c6';
  ctx.fillRect(-hw - 80 * u, -6 * u, hw * 2 + 160 * u, 12 * u);
  ctx.strokeStyle = '#a9b4bd'; ctx.lineWidth = hw / 120;
  ctx.strokeRect(-hw, 6, hw * 2, depth);
  ctx.strokeStyle = '#8aa'; ctx.lineWidth = 6 * u;
  ctx.beginPath(); ctx.moveTo(hw - 90 * u, -90 * u); ctx.quadraticCurveTo(hw - 90 * u, -10 * u, hw - 60 * u, 60 * u);
  ctx.moveTo(hw - 50 * u, -90 * u); ctx.quadraticCurveTo(hw - 50 * u, -10 * u, hw - 20 * u, 60 * u); ctx.stroke();
  /* couloirs, vus de côté : flotteurs posés en surface */
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : ropeColor;
    ctx.fillRect(-hw + i * (hw * 2 / 26), 2 * u, hw * 2 / 26, 10 * u);
  }
  if (blocks) {                                  // plot de départ et fanions
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#7a8591'; ctx.lineWidth = 3 * u;
    ctx.fillRect(-hw - 70 * u, -40 * u, 60 * u, 34 * u); ctx.strokeRect(-hw - 70 * u, -40 * u, 60 * u, 34 * u);
    ctx.strokeStyle = '#7a8591'; ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.moveTo(-hw, -150 * u); ctx.lineTo(hw, -150 * u); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const x = -hw + (i + 0.25) * hw / 6;
      ctx.fillStyle = i % 2 ? '#2f6fb3' : '#e04a3a';
      ctx.beginPath(); ctx.moveTo(x, -150 * u); ctx.lineTo(x + 40 * u, -110 * u); ctx.lineTo(x + 80 * u, -150 * u); ctx.fill();
    }
  }
}

function poolMarbleColor(i) {
  const h = Math.round((i * 137.508) % 360);
  return [`hsl(${h},70%,52%)`, `hsl(${h},65%,85%)`];
}

/* positions des billes dessinées dans un contenant (quinconce, de bas en haut) */
function poolLayout(shape) {
  if (shape.layout) return shape.layout;
  const [x0, y0, x1, y1] = shape.inner;
  const w = x1 - x0, h = y1 - y0;
  const r = Math.sqrt(w * h / (POOL_DRAWN * 3.7));
  const pts = [];
  const dy = r * 1.75;
  let row = 0;
  for (let y = y1 - r; y >= y0 + r * 0.8 && pts.length < POOL_DRAWN; y -= dy, row++) {
    const t = (y1 - y) / h;                      // évasement vers le haut
    const half = w / 2 + (shape.flare || 0) * t;
    const cx = (x0 + x1) / 2;
    for (let x = cx - half + r + (row % 2) * r; x < cx + half - r * 0.6 && pts.length < POOL_DRAWN; x += r * 2.02) {
      const j = ((pts.length * 7919) % 100) / 100 - 0.5;
      pts.push([x + j * r * 0.3, y + j * r * 0.2]);
    }
  }
  shape.layout = { pts, r };
  return shape.layout;
}

function drawPoolContainer(ctx, id, frac, now, drops) {
  const shape = POOL_SHAPES[id];
  const { pts, r } = poolLayout(shape);
  const n = Math.min(pts.length, Math.round(Math.max(0, Math.min(1, frac)) * pts.length));
  const [x0, y0, x1, y1] = shape.inner;
  if (shape.ground) {                            // eau / fond du bassin
    ctx.fillStyle = '#cfe8f5';
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  for (let i = 0; i < n; i++) {
    const [px, py0] = pts[i];
    let py = py0;
    const t0 = drops ? drops.get(i) : undefined;
    if (t0 !== undefined) {
      const k = Math.min(1, (now - t0) / 450);
      py = py0 - (1 - k * k) * (py0 - (y0 - r * 6));
      if (k >= 1) drops.delete(i);
    }
    const [c, l] = poolMarbleColor(i);
    const g = ctx.createRadialGradient(px - r * 0.35, py - r * 0.35, r * 0.1, px, py, r);
    g.addColorStop(0, l);
    g.addColorStop(0.5, c);
    g.addColorStop(1, c);
    ctx.beginPath();
    ctx.arc(px, py, r * 0.97, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
  }
  shape.draw(ctx);
  return n;
}

/* ---------------------------------------------------------------------
 * Fenêtre 🏊 : contenant en cours à gauche, échelle des contenants à droite
 * ------------------------------------------------------------------- */

class PoolView {
  constructor() {
    this.panel = document.getElementById('pool');
    this.canvas = document.getElementById('poolCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.ladder = document.getElementById('poolLadder');
    this.caption = document.getElementById('poolCaption');
    this.incr = null;
    this.raf = 0;
    this.shown = -1;                   // nombre de billes dessinées
    this.drops = new Map();
    this.reveal = null;                // { from, to, t0 }
    this.frame = this.frame.bind(this);
  }

  get isOpen() { return !this.panel.hidden; }

  open(incr) {
    this.incr = incr;
    this.panel.hidden = false;
    const s = incr.s, idx = incr.poolIndex();
    const seen = Math.min(s.poolSeen || 0, idx);
    this.reveal = seen < idx && idx < ECO.pool.length
      ? { from: idx - 1, to: idx, t0: performance.now() + 500 } : null;
    if (seen < idx && idx < ECO.pool.length) SFX.zoom();
    s.poolSeen = idx;
    this.shown = -1;
    this.drops.clear();
    this.renderLadder();
    this.resize();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.frame);
  }

  close() {
    this.panel.hidden = true;
    cancelAnimationFrame(this.raf);
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.w = Math.max(10, r.width);
    this.h = Math.max(10, r.height);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.dpr = dpr;
  }

  renderLadder() {
    const incr = this.incr, total = incr.poolTotal(), idx = incr.poolIndex();
    this.ladder.innerHTML = ECO.pool.map((c, i) => {
      const full = total >= c.cap, cur = i === idx;
      const pct = Math.min(100, total / c.cap * 100);
      return '<li class="' + (full ? 'full' : cur ? 'cur' : '') + '">' +
        '<span class="pico">' + c.icon + '</span>' +
        '<span class="pname"><b>' + c.name + '</b><small>' + formatPoints(c.cap) + ' billes · ' + c.litres + '</small>' +
        '<i class="pbar"><i style="width:' + pct.toFixed(1) + '%"></i></i></span>' +
        '<span class="pstate">' + (full ? '✔' : cur ? Math.floor(pct) + ' %' : '') + '</span></li>';
    }).reverse().join('');
  }

  /* cadre d'un contenant : [cx, cy, demi-largeur, demi-hauteur] */
  frameOf(i) {
    const b = POOL_SHAPES[ECO.pool[i].id].box;
    return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, (b[2] - b[0]) / 2, (b[3] - b[1]) / 2];
  }

  frame(now) {
    if (!this.isOpen) return;
    const incr = this.incr, ctx = this.ctx;
    const total = incr.poolTotal();
    const idx = Math.min(incr.poolIndex(), ECO.pool.length - 1);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, this.h);
    bg.addColorStop(0, '#eaf5fc'); bg.addColorStop(1, '#f7f3ea');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.w, this.h);

    /* cadrage : le contenant en cours, ou la transition (dézoom) */
    let cur = this.frameOf(idx), prevIdx = -1, cam = cur;
    if (this.reveal) {
      prevIdx = this.reveal.from;
      const a = this.frameOf(prevIdx);
      const k = Math.max(0, Math.min(1, (now - this.reveal.t0) / 1600));
      const e = 1 - Math.pow(1 - k, 3);
      const prevX = cur[0] - cur[2] - a[2] * 1.3;          // l'ancien, à gauche du nouveau
      const fa = [prevX, a[1], a[2], a[3]];
      /* à la fin : le nouveau et l'ancien dans le cadre */
      const fb = [(prevX - a[2] + cur[0] + cur[2]) / 2, cur[1], (cur[0] + cur[2] - prevX + a[2]) / 2, Math.max(cur[3], a[3])];
      cam = fa.map((v, j) => v + (fb[j] - v) * e);
      this.prevX = prevX;
      if (k >= 1 && now - this.reveal.t0 > 2600) this.reveal = null;   // puis on recadre
    }
    const scale = Math.min(this.w * 0.86 / (cam[2] * 2), this.h * 0.8 / (cam[3] * 2));
    ctx.translate(this.w / 2, this.h / 2 + 10);
    ctx.scale(scale, scale);
    ctx.translate(-cam[0], -cam[1]);

    /* sol */
    ctx.fillStyle = '#e3dccd';
    ctx.fillRect(cam[0] - cam[2] * 4, 0, cam[2] * 8, cam[3] * 8 + 2000);

    if (prevIdx >= 0) {
      ctx.save();
      const pb = POOL_SHAPES[ECO.pool[prevIdx].id].box;
      ctx.translate(this.prevX - (pb[0] + pb[2]) / 2, 0);
      drawPoolContainer(ctx, ECO.pool[prevIdx].id, 1, now, null);
      ctx.restore();
    }

    const c = ECO.pool[idx];
    const frac = total / c.cap;
    const target = Math.round(Math.min(1, frac) * POOL_DRAWN);
    if (this.shown < 0) this.shown = target;
    if (target > this.shown) {
      const step = Math.max(1, Math.ceil((target - this.shown) / 20));
      for (let i = 0; i < step && this.shown < target; i++) this.drops.set(this.shown++, now + i * 40);
    } else if (target < this.shown) this.shown = target;
    drawPoolContainer(ctx, c.id, this.shown / POOL_DRAWN, now, this.drops);

    this.caption.textContent = c.icon + ' ' + c.name + ' : ' + formatPoints(Math.min(total, c.cap)) +
      ' / ' + formatPoints(c.cap) + ' billes (' + Math.min(100, Math.floor(frac * 100)) + ' %)';
    this.raf = requestAnimationFrame(this.frame);
  }
}
