'use strict';

/* =====================================================================
 * Mode incrémental : haut-faits et styles décoratifs (billes, traces).
 *
 * Chaque haut-fait débloque un style. Les styles ne changent que le
 * dessin : aucun effet sur les points. Les seuils sont dans ECO.ach
 * (js/incremental.js) ; ce fichier décrit les textes et le dessin.
 * Rien ici n'est utilisé par le mode créatif.
 * ===================================================================== */

/* id : identifiant sauvegardé ; reward : [genre, style] débloqué */
const ACHIEVEMENTS = [
  { id: 'coll1',   icon: '🧩', name: 'Collectionneur I',   desc: 'Une bille touche 5 types de pièces à valeur, puis arrive au panier.', reward: ['ball', 'agate'] },
  { id: 'coll2',   icon: '🧩', name: 'Collectionneur II',  desc: 'Une bille touche 9 types de pièces à valeur, puis arrive au panier.', reward: ['ball', 'oeil'] },
  { id: 'coll3',   icon: '🧩', name: 'Collectionneur III', desc: 'Une bille touche les 13 types de pièces à valeur, puis arrive au panier.', reward: ['ball', 'arcenciel'] },
  { id: 'carillon', icon: '🔔', name: 'Carillon',          desc: 'Une même bille fait sonner 3 cloches.', reward: ['trail', 'perles'] },
  { id: 'pachinko', icon: '📍', name: 'Pachinko',          desc: 'Une bille touche 10 tiges différentes.', reward: ['ball', 'chrome'] },
  { id: 'lot1',    icon: '💰', name: 'Gros lot I',   desc: 'Une bille vaut 1 000 points au panier.', reward: ['trail', 'pointilles'] },
  { id: 'lot2',    icon: '💰', name: 'Gros lot II',  desc: 'Une bille vaut 1 million de points au panier.', reward: ['trail', 'craie'] },
  { id: 'lot3',    icon: '💰', name: 'Gros lot III', desc: 'Une bille vaut 1 milliard de points au panier.', reward: ['ball', 'etoile'] },
  { id: 'usine1',  icon: '🏭', name: 'Usine I',   desc: 'Rendement de 10 000 points par minute.', reward: ['trail', 'epaisse'] },
  { id: 'usine2',  icon: '🏭', name: 'Usine II',  desc: 'Rendement d\'un million de points par minute.', reward: ['trail', 'neon'] },
  { id: 'usine3',  icon: '🏭', name: 'Usine III', desc: 'Rendement de 100 millions de points par minute.', reward: ['ball', 'planete'] },
  { id: 'zero',    icon: '🎯', name: 'Zéro perte', desc: '50 billes de suite arrivent au panier, sans en perdre une.', reward: ['ball', 'verre'] },
  { id: 'russes',  icon: '🎢', name: 'Montagnes russes', desc: 'Une bille remonte plus haut que son point de départ.', reward: ['trail', 'comete'] },
  { id: 'voyage',  icon: '🧭', name: 'Grand voyage', desc: 'Une bille arrive au panier plus de 30 s après son départ.', reward: ['trail', 'arcenciel'] },
  { id: 'bouchon', icon: '🚗', name: 'Embouteillage', secret: true, desc: '30 billes en même temps sur le plateau.', reward: ['ball', 'smiley'] },
  { id: 'or',      icon: '🪙', name: 'Ruée vers l\'or', secret: true, desc: 'Une bille dorée arrive au panier.', reward: ['trail', 'doree'] },
];

const STYLE_NAMES = {
  ball: {
    classique: 'Classique', agate: 'Agate', oeil: 'Œil de chat', arcenciel: 'Arc-en-ciel',
    chrome: 'Acier', etoile: 'Étoile', planete: 'Planète', verre: 'Verre', smiley: 'Sourire',
  },
  trail: {
    classique: 'Classique', perles: 'Perles', pointilles: 'Pointillés', craie: 'Craie',
    epaisse: 'Épaisse', neon: 'Néon', comete: 'Comète', arcenciel: 'Arc-en-ciel', doree: 'Dorée',
  },
};

/* ---------------------------------------------------------------------
 * Dessin des billes. Renvoie true si la bille a été dessinée (sinon le
 * moteur dessine la bille classique). Les billes dorées et les billes
 * attrapées gardent leur aspect : il porte une information de jeu.
 * ------------------------------------------------------------------- */

function marbleBase(ctx, m, light, mid, dark) {
  const g = ctx.createRadialGradient(m.x - 3, m.y - 3, 1, m.x, m.y, m.r);
  g.addColorStop(0, light);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, dark);
  ctx.beginPath();
  ctx.arc(m.x, m.y, m.r, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
}

function marbleShine(ctx, m) {
  ctx.beginPath();
  ctx.arc(m.x - 3.2, m.y - 3.5, 2.2, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fill();
}

/* angle de roulement approximatif (la bille n'a pas d'orientation propre) */
function marbleSpin(m) { return m.x / m.r; }

const BALL_STYLES = {
  agate(ctx, m) {
    marbleBase(ctx, m, m.colorLight, m.color, m.colorDark);
    ctx.save();
    ctx.beginPath(); ctx.arc(m.x, m.y, m.r - 0.5, 0, TAU); ctx.clip();
    ctx.translate(m.x, m.y); ctx.rotate(marbleSpin(m));
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(-4 + i * 4, 0, 6 + i * 2, -0.9, 0.9);
      ctx.stroke();
    }
    ctx.restore();
    marbleShine(ctx, m);
    return true;
  },
  oeil(ctx, m) {
    marbleBase(ctx, m, 'rgba(235,245,255,0.95)', 'rgba(190,215,235,0.75)', 'rgba(120,150,180,0.9)');
    ctx.save();
    ctx.translate(m.x, m.y); ctx.rotate(marbleSpin(m));
    ctx.beginPath();
    ctx.moveTo(-m.r + 1, 0);
    ctx.quadraticCurveTo(0, -5, m.r - 1, 0);
    ctx.quadraticCurveTo(0, 5, -m.r + 1, 0);
    ctx.fillStyle = m.color;
    ctx.fill();
    ctx.restore();
    marbleShine(ctx, m);
    return true;
  },
  arcenciel(ctx, m) {
    const h = (performance.now() / 12 + m.x) % 360;
    marbleBase(ctx, m, `hsl(${h},70%,88%)`, `hsl(${h},80%,55%)`, `hsl(${(h + 60) % 360},80%,30%)`);
    marbleShine(ctx, m);
    return true;
  },
  chrome(ctx, m) {
    marbleBase(ctx, m, '#ffffff', '#b9c0c8', '#4d5560');
    ctx.save();
    ctx.beginPath(); ctx.arc(m.x, m.y, m.r - 0.5, 0, TAU); ctx.clip();
    ctx.fillStyle = 'rgba(60,70,80,0.35)';
    ctx.fillRect(m.x - m.r, m.y + 1, m.r * 2, 3);
    ctx.restore();
    marbleShine(ctx, m);
    return true;
  },
  etoile(ctx, m) {
    marbleBase(ctx, m, m.colorLight, m.color, m.colorDark);
    ctx.save();
    ctx.translate(m.x, m.y); ctx.rotate(marbleSpin(m));
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.6 : 6;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#fff3b0';
    ctx.fill();
    ctx.restore();
    return true;
  },
  planete(ctx, m) {
    ctx.save();
    ctx.translate(m.x, m.y); ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(214,170,90,0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, m.r + 5, 3.5, 0, Math.PI, TAU); ctx.stroke();
    ctx.restore();
    marbleBase(ctx, m, m.colorLight, m.color, m.colorDark);
    ctx.save();
    ctx.translate(m.x, m.y); ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(214,170,90,0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, m.r + 5, 3.5, 0, 0, Math.PI); ctx.stroke();
    ctx.restore();
    return true;
  },
  verre(ctx, m) {
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, TAU);
    ctx.fillStyle = 'rgba(210,235,250,0.35)';
    ctx.fill();
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(m.x, m.y, 3, 0, TAU);
    ctx.fillStyle = m.color;
    ctx.fill();
    marbleShine(ctx, m);
    return true;
  },
  smiley(ctx, m) {
    marbleBase(ctx, m, '#fff7c2', '#ffd21f', '#b88a00');
    ctx.save();
    ctx.translate(m.x, m.y); ctx.rotate(Math.sin(marbleSpin(m)) * 0.6);
    ctx.fillStyle = '#3a2a00';
    ctx.beginPath(); ctx.arc(-3, -2, 1.3, 0, TAU); ctx.arc(3, -2, 1.3, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a2a00'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(0, 0.5, 4, 0.35, Math.PI - 0.35); ctx.stroke();
    ctx.restore();
    return true;
  },
};

/* ---------------------------------------------------------------------
 * Dessin des traces (même signature que strokeTrail dans game.js)
 * ------------------------------------------------------------------- */

function trailRuns(pts) {
  const runs = [];
  let cur = [];
  for (const p of pts) {
    if (!p) { if (cur.length > 1) runs.push(cur); cur = []; continue; }
    cur.push(p);
  }
  if (cur.length > 1) runs.push(cur);
  return runs;
}

function strokeRuns(ctx, runs) {
  ctx.beginPath();
  for (const run of runs) {
    ctx.moveTo(run[0][0], run[0][1]);
    for (let i = 1; i < run.length; i++) ctx.lineTo(run[i][0], run[i][1]);
  }
  ctx.stroke();
}

const TRAIL_STYLES = {
  perles(ctx, pts, color) {
    ctx.fillStyle = color;
    for (let i = 0; i < pts.length; i += 2) {
      const p = pts[i];
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 2.6, 0, TAU);
      ctx.fill();
    }
  },
  pointilles(ctx, pts, color) {
    ctx.strokeStyle = color;
    ctx.setLineDash([2, 7]);
    ctx.lineWidth = 3;
    strokeRuns(ctx, trailRuns(pts));
  },
  craie(ctx, pts, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    const runs = trailRuns(pts);
    for (const [ox, oy] of [[0, 0], [1.6, -1.2], [-1.4, 1.5]]) {
      ctx.save();
      ctx.translate(ox, oy);
      strokeRuns(ctx, runs);
      ctx.restore();
    }
  },
  epaisse(ctx, pts, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.globalAlpha *= 0.55;
    strokeRuns(ctx, trailRuns(pts));
  },
  neon(ctx, pts, color) {
    const runs = trailRuns(pts);
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.globalAlpha *= 0.35;
    strokeRuns(ctx, runs);
    ctx.globalAlpha /= 0.35;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    strokeRuns(ctx, runs);
  },
  comete(ctx, pts, color) {
    /* seulement la fin de la trace, de plus en plus épaisse */
    const n = pts.length, start = Math.max(1, n - 45);
    ctx.strokeStyle = color;
    for (let i = start; i < n; i++) {
      const a = pts[i - 1], b = pts[i];
      if (!a || !b) continue;
      ctx.lineWidth = 1 + 6 * (i - start) / (n - start);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
  },
  arcenciel(ctx, pts) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (!a || !b) continue;
      ctx.strokeStyle = `hsl(${(i * 9) % 360},85%,55%)`;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
  },
  doree(ctx, pts) {
    ctx.strokeStyle = '#e0a927';
    ctx.lineWidth = 3;
    strokeRuns(ctx, trailRuns(pts));
    ctx.fillStyle = '#fff6c9';
    for (let i = 3; i < pts.length; i += 6) {
      const p = pts[i];
      if (!p) continue;
      const s = 2 + ((i * 7) % 3);
      ctx.fillRect(p[0] - s / 2, p[1] - 0.5, s, 1);
      ctx.fillRect(p[0] - 0.5, p[1] - s / 2, 1, s);
    }
  },
};
