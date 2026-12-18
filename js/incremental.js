'use strict';

/* =====================================================================
 * Mode incrémental (spécification : docs/MODE-INCREMENTAL.md).
 *
 * On gagne des points avec les billes qui arrivent au panier, et on les
 * dépense en pièces et en améliorations. La valeur d'une bille vient de
 * son TRAJET : chaque pièce touchée l'enrichit, une seule fois par pièce.
 *
 * Toutes les valeurs d'équilibrage sont dans l'objet ECO ci-dessous :
 * on rééquilibre ici sans toucher à la logique. Le mode créatif n'est
 * pas concerné par ce fichier.
 * ===================================================================== */

const ECO = {
  saveKey: 'marblerun.incr.v1',
  ecoVersion: 3,               // 2 : cloche plafonnée ; 3 : fin = piscine olympique (cf. migrate)
  startPoints: 30,
  maxMarbles: 30,              // billes simultanées (fluidité sur iPad)
  varietyBonus: 0.15,          // +15 % par type distinct au-delà du premier
  typeLevel: { mult: 1.5, max: 3, priceMin: 40, priceFactor: 12, priceGrowth: 5 },
  basketMult: 1.5,
  rateWindow: 60,              // s, moyenne glissante du rendement

  /* aires de jeu successives (même format que le plateau créatif) */
  stages: [
    { w: 720,  h: 428 },
    { w: 900,  h: 535,  price: 16000 },
    { w: 1100, h: 654,  price: 300000 },
    { w: 1280, h: 760,  price: 4000000 },
  ],

  /* pièces à valeur, DANS L'ORDRE DE DÉBLOCAGE (chaque type exige le
     précédent). a : valeur ajoutée ; mult : multiplicateur ; max : nombre
     maximal d'exemplaires (de paires pour le portail).
     À partir de la demi-lune, déblocage et C sont doublés depuis le test
     en classe (compensation de la cloche plafonnée). */
  pieces: {
    tige:         { unlock: 0,       C: 8,       g: 1.15, a: 1 },
    virage:       { unlock: 20,      C: 8,       g: 1.15, a: 2 },
    escalier:     { unlock: 100,     C: 40,      g: 1.15, a: 3 },
    /* cloche : multiplicateur ×1,15 (+0,05 par niveau de type), 3 au plus,
       à 120 px au moins l'une de l'autre ; ne compte que si elle sonne */
    cloche:       { unlock: 900,     C: 900,     g: 4,    mult: 1.15, levelStep: 0.05, max: 3, spacing: 120 },
    demilune:     { unlock: 7000,    C: 2800,    g: 1.15, a: 8 },
    aiguillage:   { unlock: 30000,   C: 12000,   g: 1.15, a: 13 },
    bumper:       { unlock: 110000,  C: 44000,   g: 1.15, a: 21 },
    bascule:      { unlock: 280000,  C: 112000,  g: 1.15, a: 34 },
    convoyeur:    { unlock: 560000,  C: 224000,  g: 1.15, a: 55 },
    roue:         { unlock: 1500000, C: 600000,  g: 1.15, a: 89 },
    accelerateur: { unlock: 5000000, C: 2000000, g: 1.15, a: 144 },
    helice:       { unlock: 26e6,    C: 10.4e6,  g: 2.2,  mult: 1.5, max: 4 },
    portail:      { unlock: 90e6,    C: 36e6,    g: 2.2,  mult: 2,   max: 4, pair: true },
  },

  /* pièces neutres (raccords), disponibles dès le départ */
  neutral: {
    rail:        { C: 5,  g: 1.08 },
    'rail-long': { C: 8,  g: 1.08 },
    entonnoir:   { C: 25, g: 1.15 },
  },

  upgrades: {
    distributeur: { base: 40, growth: 3.2, max: 10, interval: 3, factor: 0.85 },
    lanceur:      { prices: [600, 6000, 60000] },          // jusqu'à 4 lanceurs
    bille:        { base: 25, growth: 2.3 },                // B + 1
    panier:       { base: 16000, growth: 15, max: 5 },
    doree:        { base: 110000, growth: 2.6, max: 8, chance: 0.03, mult: 10, after: 'bumper' },
  },

  /* piscine à billes (objectif final) : chaque point encaissé y verse une
     bille. cap : total cumulé qui remplit le contenant (≈ 300 billes / L).
     La boîte est terminée quand le dernier contenant est plein. */
  pool: [
    { id: 'verre',      icon: '🥛', name: 'Verre',              cap: 75,          litres: '0,25 L' },
    { id: 'seau',       icon: '🪣', name: 'Seau',               cap: 3000,        litres: '10 L' },
    { id: 'baignoire',  icon: '🛁', name: 'Baignoire',          cap: 45000,       litres: '150 L' },
    { id: 'jacuzzi',    icon: '♨️', name: 'Jacuzzi',            cap: 300000,      litres: '1 000 L' },
    { id: 'gonflable',  icon: '🛟', name: 'Piscine gonflable',  cap: 2400000,     litres: '8 m³' },
    { id: 'jardin',     icon: '🏡', name: 'Piscine de jardin',  cap: 15000000,    litres: '50 m³' },
    { id: 'municipale', icon: '🏊', name: 'Piscine municipale', cap: 120000000,   litres: '400 m³' },
    { id: 'olympique',  icon: '🏅', name: 'Piscine olympique',  cap: 750000000,   litres: '2 500 m³' },
  ],

  /* seuils des haut-faits (textes et récompenses : js/achievements.js) */
  ach: {
    collector: [5, 9, 13],        // types à valeur touchés par une bille encaissée
    chime: 3,                     // cloches sonnées par une même bille
    pachinko: 10,                 // tiges touchées par une bille
    jackpot: [1e3, 1e6, 1e9],     // valeur d'une bille au panier
    factory: [1e4, 1e6, 1e8],     // rendement par minute
    streak: 50,                   // billes de suite au panier
    coasterMargin: 10,            // px au-dessus du point d'apparition
    voyage: 30,                   // s entre l'apparition et le panier
    jam: 30,                      // billes en même temps sur le plateau
  },

  /* départ : posés et offerts (6e champ = 1), dans l'aire 720 × 428 */
  start: [
    ['lanceur', 66, 52, 0, 0, 1],
    ['rail',    118, 132, 0.14, 0, 1],
    ['rail',    262, 182, 0.14, 0, 1],
    ['rail',    406, 232, 0.14, 0, 1],
    ['panier',  600, 360, 0, 0, 1],
  ],
};

const UNLOCK_ORDER = Object.keys(ECO.pieces);
const TIER_NAMES = ['', 'bronze', 'argent', 'or'];

/* ---------------------------------------------------------------------
 * Affichage des nombres : 12 450 · 123 k · 3,6 M · 1,2 G
 * ------------------------------------------------------------------- */

function groupThousands(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
}

/* small : valeur d'une bille, avec une décimale sous 100 (ex. 13,8) */
function formatPoints(n, small) {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '−' + formatPoints(-n, small);
  if (small && n < 100 && Math.abs(n - Math.round(n)) > 0.05) {
    return n.toFixed(1).replace('.', ',');
  }
  if (n < 100000) return groupThousands(Math.floor(n + 1e-9));
  const units = ['k', 'M', 'G', 'T', 'P', 'E'];
  let i = -1;
  while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
  const txt = n < 100 ? n.toFixed(1).replace('.', ',').replace(/,0$/, '') : String(Math.floor(n));
  return txt + '\u202f' + units[i];
}

function formatDuration(sec) {
  sec = Math.floor(sec);
  if (sec < 60) return sec + ' s';
  const min = Math.floor(sec / 60);
  if (min < 60) return min + ' min';
  const h = Math.floor(min / 60), m = min % 60;
  return h + ' h ' + String(m).padStart(2, '0');
}

/* =====================================================================
 * Règles et état d'une partie
 * ===================================================================== */

class Incremental {
  constructor(game, state) {
    this.game = game;
    this.s = state;
    this.dispTimer = 0;
    this.events = [];          // encaissements récents { t, v } (rendement)
    this.rate = 0;
    this.saveTimer = null;
    this.autoSaveClock = 0;
    this.onFinished = null;    // callback UI : boîte terminée
    this.onAchievement = null; // callback UI : haut-fait obtenu (définition)
    this.onPoolFull = null;    // callback UI : contenant plein (index)
  }

  /* ---------------- partie : création, sauvegarde ---------------- */

  static fresh() {
    return {
      v: 1,
      eco: ECO.ecoVersion,
      points: ECO.startPoints,
      unlocked: ['tige'],
      levels: {},
      upg: { distributeur: 0, lanceurs: 0, bille: 1, panier: 0, doree: 0 },
      stage: 0,
      layout: ECO.start.map(row => row.slice()),
      stats: { time: 0, best: 0, bestRate: 0, earned: 0, finished: false, streak: 0 },
      poolSeen: 0,                 // dernier contenant montré dans la fenêtre 🏊
      ach: {},                     // haut-faits obtenus : id -> temps de jeu
      style: { ball: 'classique', trail: 'classique' },
    };
  }

  static load() {
    try {
      const raw = localStorage.getItem(ECO.saveKey);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || s.v !== 1 || !Array.isArray(s.layout)) return null;
      const f = Incremental.fresh();          // complète une sauvegarde partielle
      return Object.assign(f, s, {
        upg: Object.assign(f.upg, s.upg),
        stats: Object.assign(f.stats, s.stats),
        levels: s.levels || {},
        ach: s.ach || {},
        style: Object.assign(f.style, s.style),
        eco: s.eco || 1,                       // sauvegarde d'avant la version 2
      });
    } catch (err) {
      return null;
    }
  }

  static clearSave() {
    try { localStorage.removeItem(ECO.saveKey); } catch (err) { /* tant pis */ }
  }

  save() {
    clearTimeout(this.saveTimer);
    this.s.layout = this.game.elements.map(el => [el.type, Math.round(el.x), Math.round(el.y),
      +el.angle.toFixed(3), el.flip ? 1 : 0, el.free ? 1 : 0]);
    try { localStorage.setItem(ECO.saveKey, JSON.stringify(this.s)); } catch (err) { /* tant pis */ }
  }

  scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), 300);
  }

  /* ---------------- entrée / sortie du mode ---------------- */

  attach() {
    const g = this.game;
    g.mode = 'incremental';
    g.maxMarbles = ECO.maxMarbles;
    g.levels = this.s.levels;
    const st = ECO.stages[this.s.stage];
    g.setWorldSize(st.w, st.h, false);
    g.load(this.s.layout);
    /* toute pièce non offerte a été achetée */
    for (const el of g.elements) if (!el.free) el.bought = true;
    this.migrate();
    g.onSpawn = (m) => this.onSpawn(m);
    g.onCash = (m) => this.cash(m);
    g.labelOf = (m) => formatPoints(this.valueOf(m), true);
    g.onLost = (m) => this.onLost(m);
    g.cashText = (m, v) => this.cashText(m, v);
    this.applyStyle();
  }

  /* styles décoratifs choisis dans la fenêtre 🏆 (aucun effet sur les points) */
  applyStyle() {
    const g = this.game, st = this.s.style;
    const ball = BALL_STYLES[st.ball];
    g.drawMarbleHook = ball ? (ctx, m) => (m.golden || m.tainted ? false : ball(ctx, m)) : null;
    const trail = TRAIL_STYLES[st.trail];
    g.trailHook = trail ? (ctx, pts, color) => { ctx.save(); trail(ctx, pts, color); ctx.restore(); } : null;
  }

  /* sauvegarde d'avant la cloche plafonnée : les cloches sont retirées et
     remboursées à l'ancien prix (360 × 1,15^n), pour ne pas pouvoir les
     revendre au nouveau prix (×4 par exemplaire) */
  migrate() {
    const eco = this.s.eco || 1;
    if (eco >= ECO.ecoVersion) return;
    if (eco < 2) this.migrateBells();
    /* version 3 : la boîte n'est plus terminée au déblocage du portail,
       mais quand la piscine olympique est pleine */
    if (eco < 3) {
      const st = this.s.stats;
      st.finished = this.poolTotal() >= ECO.pool[ECO.pool.length - 1].cap;
      if (!st.finished) delete st.finishTime;
      this.s.poolSeen = this.poolIndex();
    }
    this.s.eco = ECO.ecoVersion;
    this.save();
  }

  migrateBells() {
    const bells = this.game.elements.filter(e => e.type === 'cloche' && e.bought);
    let refund = 0;
    for (let k = 0; k < bells.length; k++) refund += Math.ceil(360 * Math.pow(1.15, k));
    for (const el of bells) this.game.removeElement(el);
    this.s.points += refund;
    if (bells.length) {
      this.migrated = bells.length + ' cloche' + (bells.length > 1 ? 's' : '') +
        ' remboursée' + (bells.length > 1 ? 's' : '') + ' (⭐ ' + formatPoints(refund) +
        ') : la cloche est devenue un multiplicateur, 3 au plus.';
    }
  }

  detach() {
    this.save();
    const g = this.game;
    g.onSpawn = null;
    g.onCash = null;
    g.labelOf = null;
    g.onLost = null;
    g.cashText = null;
    g.drawMarbleHook = null;
    g.trailHook = null;
    g.levels = {};
    g.maxMarbles = MAX_MARBLES;
  }

  /* ---------------- billes ---------------- */

  onSpawn(m) {
    m.born = this.s.stats.time;
    const d = this.s.upg.doree;
    if (d > 0 && Math.random() < ECO.upgrades.doree.chance * d) {
      m.golden = true;
      m.color = '#e8ad06';
      m.colorLight = '#fff3c4';
      m.colorDark = '#8a6200';
    }
  }

  /* bille attrapée à la main : elle ne rapportera plus rien */
  taint(m) {
    if (m.tainted) return;
    m.tainted = true;
    m.golden = false;
    m.color = '#9aa0a6';
    m.colorLight = '#e6e8eb';
    m.colorDark = '#5b6067';
  }

  /* multiplicateur des cloches sonnées par une bille : les cloches à moins
     de 120 px d'une cloche déjà comptée ne comptent pas (cloches empilées),
     et 3 au plus */
  bellMult(m) {
    const p = ECO.pieces.cloche;
    const kept = [];
    if (m.bells) {
      for (const b of m.bells.values()) {
        if (kept.length >= p.max) break;
        if (kept.every(k => Math.hypot(k.x - b.x, k.y - b.y) >= p.spacing)) kept.push(b);
      }
    }
    return Math.pow(this.bellFactor(), kept.length);
  }

  bellFactor(level) {
    const p = ECO.pieces.cloche;
    if (level === undefined) level = this.s.levels.cloche || 0;
    return p.mult + p.levelStep * level;
  }

  varietyOf(nTypes) { return 1 + ECO.varietyBonus * Math.max(0, nTypes - 1); }

  /* types de pièces à valeur touchés (additives seulement : bonus de variété) */
  additiveTypes(m) {
    const types = new Set();
    for (const type of m.touched.values()) if (ECO.pieces[type] && ECO.pieces[type].a) types.add(type);
    return types;
  }

  /* texte du gain au panier, avec le bonus de variété dès qu'il dépasse ×1 */
  cashText(m, v) {
    const k = this.varietyOf(this.additiveTypes(m).size);
    return '+' + formatPoints(v, true) + (v > 0 && k > 1 ? ' ×' + fmtMult(k) + ' 🌈' : '');
  }

  /* V = (B + Σ a × 1,5^niv) × Π mult × (1 + 0,15 × (types − 1)) × 1,5^panier × 10 si dorée */
  valueOf(m) {
    if (m.tainted) return 0;
    let sum = 0, mult = 1;
    const types = new Set();
    for (const type of m.touched.values()) {
      const p = ECO.pieces[type];
      if (!p) continue;                         // pièce neutre
      if (p.a) {
        sum += p.a * Math.pow(ECO.typeLevel.mult, this.s.levels[type] || 0);
        types.add(type);
      } else if (type === 'helice') {
        mult *= p.mult;
      }
    }
    mult *= this.bellMult(m);
    mult *= Math.pow(ECO.pieces.portail.mult, m.portalPairs.size);
    const variety = this.varietyOf(types.size);
    return (this.s.upg.bille + sum) * mult * variety *
      Math.pow(ECO.basketMult, this.s.upg.panier) *
      (m.golden ? ECO.upgrades.doree.mult : 1);
  }

  cash(m) {
    const v = this.valueOf(m);
    const st = this.s.stats;
    const before = this.poolIndex();
    this.s.points += v;
    st.earned += v;                 // cumul : jamais diminué par les achats
    if (v > st.best) st.best = v;
    this.events.push({ t: st.time, v });
    if (!m.tainted) {
      st.streak = (st.streak || 0) + 1;
      this.checkCashAchievements(m, v);
    }
    this.checkPool(before);
    return v;
  }

  /* bille perdue (sortie du plateau, retirée) sans être encaissée */
  onLost(m) {
    if (!m.tainted) this.s.stats.streak = 0;
  }

  /* ---------------- piscine ---------------- */

  poolTotal() { return Math.floor(this.s.stats.earned + 1e-6); }

  /* index du contenant en cours (ECO.pool.length quand tout est plein) */
  poolIndex() {
    const t = this.poolTotal();
    let i = 0;
    while (i < ECO.pool.length && t >= ECO.pool[i].cap) i++;
    return i;
  }

  checkPool(before) {
    const now = this.poolIndex();
    if (now <= before) return;
    for (let i = before; i < now; i++) if (this.onPoolFull) this.onPoolFull(i);
    if (now >= ECO.pool.length && !this.s.stats.finished) {
      this.s.stats.finished = true;
      this.s.stats.finishTime = this.s.stats.time;
      this.save();
      if (this.onFinished) setTimeout(() => this.onFinished(), 900);
    }
  }

  /* ---------------- haut-faits ---------------- */

  /* accorde un haut-fait une seule fois ; renvoie true s'il est nouveau */
  grant(id) {
    if (this.s.ach[id] !== undefined) return false;
    const def = ACHIEVEMENTS.find(a => a.id === id);
    if (!def) return false;
    this.s.ach[id] = Math.round(this.s.stats.time);
    if (this.onAchievement) this.onAchievement(def);
    this.scheduleSave();
    return true;
  }

  /* types à valeur touchés (cloche : seulement si elle a sonné) */
  valueTypes(m) {
    const types = new Set();
    for (const type of m.touched.values()) if (ECO.pieces[type]) types.add(type);
    return types;
  }

  /* pendant le trajet d'une bille (appelé régulièrement) */
  checkFlightAchievements(m) {
    if (m.tainted) return;
    const A = ECO.ach;
    if (m.bells.size >= A.chime) this.grant('carillon');
    let tiges = 0;
    for (const type of m.touched.values()) if (type === 'tige') tiges++;
    if (tiges >= A.pachinko) this.grant('pachinko');
    if (m.y < m.originY - A.coasterMargin) this.grant('russes');
  }

  checkCashAchievements(m, v) {
    const A = ECO.ach;
    this.checkFlightAchievements(m);
    const n = this.valueTypes(m).size;
    A.collector.forEach((k, i) => { if (n >= k) this.grant('coll' + (i + 1)); });
    A.jackpot.forEach((k, i) => { if (v >= k) this.grant('lot' + (i + 1)); });
    if (this.s.stats.streak >= A.streak) this.grant('zero');
    if (m.born !== undefined && this.s.stats.time - m.born > A.voyage) this.grant('voyage');
    if (m.golden) this.grant('or');
  }

  /* style débloqué ? (classique : toujours) */
  styleUnlocked(kind, name) {
    if (name === 'classique') return true;
    return ACHIEVEMENTS.some(a => a.reward[0] === kind && a.reward[1] === name && this.s.ach[a.id] !== undefined);
  }

  setStyle(kind, name) {
    if (!this.styleUnlocked(kind, name)) return false;
    this.s.style[kind] = name;
    this.applyStyle();
    this.scheduleSave();
    return true;
  }

  /* ---------------- boucle ---------------- */

  dispenserInterval(level) {
    const u = ECO.upgrades.distributeur;
    return u.interval * Math.pow(u.factor, level - 1);
  }

  update(dt) {
    const st = this.s.stats;
    st.time += dt;

    const lvl = this.s.upg.distributeur;
    if (lvl > 0) {
      const iv = this.dispenserInterval(lvl);
      this.dispTimer += dt;
      if (this.dispTimer >= iv) {
        this.dispTimer = Math.min(this.dispTimer - iv, iv);
        this.game.dropFromLaunchers();
      }
    }

    /* rendement : points encaissés pendant la dernière minute */
    while (this.events.length && this.events[0].t < st.time - ECO.rateWindow) this.events.shift();
    let sum = 0;
    for (const e of this.events) sum += e.v;
    this.rate = sum * 60 / ECO.rateWindow;
    if (st.time >= ECO.rateWindow && this.rate > st.bestRate) st.bestRate = this.rate;

    /* haut-faits suivis en continu (billes attrapées exclues) */
    const A = ECO.ach;
    A.factory.forEach((k, i) => { if (this.rate >= k) this.grant('usine' + (i + 1)); });
    let clean = 0;
    for (const m of this.game.marbles) {
      if (m.tainted) continue;
      clean++;
      if (!m.scored) this.checkFlightAchievements(m);
    }
    if (clean >= A.jam) this.grant('bouchon');

    this.autoSaveClock += dt;
    if (this.autoSaveClock > 5) { this.autoSaveClock = 0; this.save(); }
  }

  /* ---------------- pièces : prix, achat, revente ---------------- */

  def(type) { return ECO.pieces[type] || ECO.neutral[type] || null; }

  /* exemplaires achetés (les pièces offertes ne comptent pas) */
  count(type) {
    let n = 0;
    for (const el of this.game.elements) if (el.type === type && el.bought) n++;
    return n;
  }

  owned(type) {
    const n = this.count(type);
    return this.def(type) && this.def(type).pair ? Math.floor(n / 2) : n;
  }

  /* prix du prochain exemplaire (d'une paire pour le portail) */
  price(type, offset = 0) {
    const d = this.def(type);
    return Math.ceil(d.C * Math.pow(d.g, this.owned(type) + offset));
  }

  isUnlocked(type) {
    return !!ECO.neutral[type] || this.s.unlocked.includes(type);
  }

  nextLocked() {
    return UNLOCK_ORDER.find(t => !this.s.unlocked.includes(t)) || null;
  }

  maxed(type) {
    const d = this.def(type);
    return !!(d && d.max && this.owned(type) >= d.max);
  }

  launcherStock() {
    let placed = 0;
    for (const el of this.game.elements) if (el.type === 'lanceur') placed++;
    return 1 + this.s.upg.lanceurs - placed;
  }

  /* état d'une carte de la palette */
  cardState(type) {
    if (type === 'panier') return { hidden: true };
    if (type === 'lanceur') {
      const n = this.launcherStock();
      return { hidden: n <= 0, text: '×' + n + ' à poser', ok: n > 0 };
    }
    if (!this.def(type)) return { hidden: true };
    if (!this.isUnlocked(type)) {
      const next = this.nextLocked() === type;
      const cost = ECO.pieces[type].unlock;
      return { locked: true, next, ok: next && this.s.points >= cost, text: '🔒 ' + formatPoints(cost) };
    }
    if (this.maxed(type)) return { maxed: true, text: 'max' };
    const p = this.price(type);
    return { ok: this.s.points >= p, poor: this.s.points < p, text: '⭐ ' + formatPoints(p) };
  }

  /* la carte peut-elle sortir de la palette ? (avec un retour au joueur) */
  canDrag(type) {
    if (type === 'lanceur') {
      if (this.launcherStock() > 0) return true;
      toast('Aucun lanceur en réserve : achète-en un dans 🛒 Améliorations.');
      return false;
    }
    if (!this.isUnlocked(type)) { this.ui.openUnlock(type); return false; }
    if (this.maxed(type)) {
      SFX.refuse();
      toast('Maximum atteint pour : ' + DEFS[type].label + '.');
      return false;
    }
    const p = this.price(type);
    if (this.s.points < p) {
      SFX.refuse();
      toast('Il manque ' + formatPoints(p - this.s.points) + ' ⭐ pour : ' + DEFS[type].label + '.');
      return false;
    }
    return true;
  }

  /* une cloche ne se pose pas à moins de 120 px du centre d'une autre */
  placementOk(el) {
    if (el.type !== 'cloche') return true;
    const d = ECO.pieces.cloche.spacing;
    return this.game.elements.every(o => o === el || o.type !== 'cloche' ||
      Math.hypot(o.x - el.x, o.y - el.y) >= d);
  }

  placementZones(el) {
    if (el.type !== 'cloche') return null;
    const r = ECO.pieces.cloche.spacing;
    return this.game.elements.filter(o => o !== el && o.type === 'cloche').map(o => ({ x: o.x, y: o.y, r }));
  }

  /* pièce lâchée sur le plateau : on encaisse son prix */
  onPlaced(el) {
    if (!this.placementOk(el)) return false;
    if (el.type === 'lanceur') {
      if (this.launcherStock() < 0) return false;   // compte déjà la pièce posée
      el.free = true;
      return true;
    }
    if (!this.def(el.type) || !this.isUnlocked(el.type) || this.maxed(el.type)) return false;
    const p = this.price(el.type);
    if (this.s.points < p) { SFX.refuse(); return false; }
    this.s.points -= p;
    el.bought = true;
    if (this.def(el.type).pair) {
      /* le portail s'achète par paire : on pose aussi son partenaire */
      const g = this.game;
      const x = el.x + 90 <= g.worldW - 20 ? el.x + 90 : el.x - 90;
      const twin = g.addElement('portail', x, el.y);
      twin.bought = true;
      toast('Paire de portails posée : déplace-les où tu veux.');
    }
    SFX.buy();
    this.scheduleSave();
    return true;
  }

  /* revente : remboursement intégral du dernier prix payé */
  sell(el) {
    const g = this.game;
    if (el.type === 'panier') {
      SFX.refuse();
      toast('Le panier se déplace, mais ne peut pas être retiré.');
      return;
    }
    if (el.type === 'lanceur') {
      g.removeElement(el);
      toast('Lanceur remis en réserve (palette).');
      this.scheduleSave();
      return;
    }
    let refund = 0;
    if (el.bought && this.def(el.type)) refund = this.price(el.type, -1);
    if (el.type === 'portail' && el.bought) {
      const portals = g.elements.filter(e => e.type === 'portail');
      const twin = portals[portals.indexOf(el) ^ 1];
      if (twin) g.removeElement(twin);
    }
    g.removeElement(el);
    this.s.points += refund;
    g.effects.push({ x: el.x, y: el.y - 20, t: 1.2, text: refund > 0 ? '+' + formatPoints(refund) : 'offerte',
      color: '140,146,154' });
    SFX.click();
    this.scheduleSave();
  }

  unlock(type) {
    if (this.nextLocked() !== type) return false;
    const cost = ECO.pieces[type].unlock;
    if (this.s.points < cost) return false;
    this.s.points -= cost;
    this.s.unlocked.push(type);
    SFX.unlock();
    toast('Nouvelle pièce : ' + DEFS[type].label + ' !');
    this.save();
    return true;
  }

  /* ---------------- améliorations ---------------- */

  upgradeRows() {
    const s = this.s, U = ECO.upgrades, rows = [];
    const pts = (base, growth, n) => Math.ceil(base * Math.pow(growth, n));

    const d = s.upg.distributeur;
    rows.push({
      id: 'distributeur', icon: '⏱', name: 'Distributeur', level: d, max: U.distributeur.max,
      desc: d === 0
        ? 'Lâche seul une bille toutes les ' + fmtSec(this.dispenserInterval(1)) + ' par lanceur'
        : 'Une bille toutes les ' + fmtSec(this.dispenserInterval(d)) + ' → ' +
          fmtSec(this.dispenserInterval(d + 1)),
      price: pts(U.distributeur.base, U.distributeur.growth, d),
    });

    if (d > 0) {
      const total = 1 + s.upg.lanceurs;
      rows.push({
        id: 'lanceur', icon: '🔽', name: 'Lanceur supplémentaire', level: total, max: 4,
        desc: total + ' → ' + (total + 1) + ' lanceurs (à poser depuis la palette)',
        price: U.lanceur.prices[s.upg.lanceurs],
      });
    }

    const B = s.upg.bille;
    rows.push({
      id: 'bille', icon: '🔵', name: 'Bille de valeur', level: B,
      desc: 'Valeur de départ d\'une bille : ' + B + ' → ' + (B + 1),
      price: pts(U.bille.base, U.bille.growth, B - 1),
    });

    const pn = s.upg.panier;
    rows.push({
      id: 'panier', icon: '🧺', name: 'Panier', level: pn, max: U.panier.max,
      desc: 'Encaissement ×' + fmtMult(Math.pow(ECO.basketMult, pn)) + ' → ×' +
        fmtMult(Math.pow(ECO.basketMult, pn + 1)),
      price: pts(U.panier.base, U.panier.growth, pn),
    });

    if (this.isUnlocked(U.doree.after)) {
      const g = s.upg.doree;
      rows.push({
        id: 'doree', icon: '🟡', name: 'Bille dorée', level: g, max: U.doree.max,
        desc: Math.round(g * U.doree.chance * 100) + ' % → ' + Math.round((g + 1) * U.doree.chance * 100) +
          ' % de chance qu\'une bille vaille ×' + U.doree.mult,
        price: pts(U.doree.base, U.doree.growth, g),
      });
    }

    if (s.stage < ECO.stages.length - 1) {
      const a = ECO.stages[s.stage], b = ECO.stages[s.stage + 1];
      rows.push({
        id: 'stage', icon: '🔭', name: 'Agrandissement ' + (s.stage + 1), level: s.stage, max: ECO.stages.length - 1,
        desc: 'Aire de jeu ' + a.w + ' × ' + a.h + ' → ' + b.w + ' × ' + b.h,
        price: b.price,
      });
    }

    const T = ECO.typeLevel;
    for (const type of UNLOCK_ORDER) {
      const p = ECO.pieces[type];
      if (!(p.a || p.levelStep) || !this.isUnlocked(type)) continue;
      const l = s.levels[type] || 0;
      const effect = p.a
        ? '+' + formatPoints(p.a * Math.pow(T.mult, l), true) + ' → +' +
          formatPoints(p.a * Math.pow(T.mult, l + 1), true) + ' par pièce'
        : '×' + fmtMult(this.bellFactor(l)) + ' → ×' + fmtMult(this.bellFactor(l + 1)) + ' par cloche';
      rows.push({
        id: 'niv:' + type, icon: '🏅', name: 'Niveau ' + DEFS[type].label, level: l, max: T.max,
        desc: effect + ' · supports ' + TIER_NAMES[Math.min(l + 1, 3)],
        price: Math.ceil(Math.max(T.priceMin, p.unlock) * T.priceFactor * Math.pow(T.priceGrowth, l)),
      });
    }

    for (const r of rows) {
      r.done = r.max !== undefined && r.level >= r.max;
      r.can = !r.done && this.s.points >= r.price;
    }
    return rows;
  }

  buyUpgrade(id) {
    const row = this.upgradeRows().find(r => r.id === id);
    if (!row || !row.can) { SFX.refuse(); return false; }
    const s = this.s;
    s.points -= row.price;
    if (id === 'distributeur') {
      s.upg.distributeur++;
      this.dispTimer = this.dispenserInterval(s.upg.distributeur) * 0.8;   // première bille rapide
    } else if (id === 'lanceur') {
      s.upg.lanceurs++;
      toast('Nouveau lanceur : glisse-le depuis la palette.');
    } else if (id === 'bille') {
      s.upg.bille++;
    } else if (id === 'panier') {
      s.upg.panier++;
    } else if (id === 'doree') {
      s.upg.doree++;
    } else if (id === 'stage') {
      s.stage++;
      const st = ECO.stages[s.stage];
      this.game.setWorldSize(st.w, st.h, true);
      SFX.zoom();
    } else if (id.startsWith('niv:')) {
      const type = id.slice(4);
      s.levels[type] = (s.levels[type] || 0) + 1;
    }
    if (id !== 'stage') SFX.buy();
    this.save();
    return true;
  }
}

function fmtSec(s) { return s.toFixed(s < 10 ? 2 : 1).replace(/0$/, '').replace(/\.$/, '').replace('.', ',') + ' s'; }
function fmtMult(x) { return (Math.round(x * 100) / 100).toString().replace('.', ','); }

/* =====================================================================
 * Interface du mode : compteurs, prix sur les cartes, boutique,
 * fenêtres de déblocage et de fin de boîte.
 * ===================================================================== */

class IncrementalUI {
  constructor(ui) {
    this.ui = ui;
    this.incr = null;
    this.ptsEl = document.getElementById('ptsVal');
    this.rateEl = document.getElementById('rateVal');
    this.shop = document.getElementById('shop');
    this.shopList = document.getElementById('shopList');
    this.btnShop = document.getElementById('btnShop');
    this.lastPts = null;
    this.lastRate = null;
    this.clock = 0;
    this.shopSig = '';
    /* doigts / boutons enfoncés : on ne cache pas une carte en plein glisser
       (le lanceur posé vide la réserve avant d'être lâché) */
    this.down = new Set();
    window.addEventListener('pointerdown', (e) => this.down.add(e.pointerId), true);
    for (const t of ['pointerup', 'pointercancel']) {
      window.addEventListener(t, (e) => {
        this.down.delete(e.pointerId);
        if (this.incr && !this.down.size) this.refreshCards();
      });
    }

    this.btnPool = document.getElementById('btnPool');
    this.poolGauge = document.getElementById('poolGauge');
    this.btnAch = document.getElementById('btnAch');
    this.achCount = document.getElementById('achCount');
    this.achPanel = document.getElementById('achPanel');
    this.poolView = new PoolView();
    this.btnPool.addEventListener('click', () => { SFX.ensure(); this.togglePool(); });
    document.getElementById('poolClose').addEventListener('click', () => this.togglePool(false));
    this.btnAch.addEventListener('click', () => { SFX.ensure(); this.toggleAch(); });
    document.getElementById('achClose').addEventListener('click', () => this.toggleAch(false));
    this.achPanel.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-style]');
      if (!b || !this.incr) return;
      const [kind, name] = b.dataset.style.split(':');
      if (this.incr.setStyle(kind, name)) { SFX.click(); this.renderAch(); } else SFX.refuse();
    });
    window.addEventListener('resize', () => { if (this.poolView.isOpen) this.poolView.resize(); });

    this.btnShop.addEventListener('click', () => { SFX.ensure(); this.toggleShop(); });
    document.getElementById('shopClose').addEventListener('click', () => this.toggleShop(false));
    this.shopList.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-up]');
      if (!btn || !this.incr) return;
      if (this.incr.buyUpgrade(btn.dataset.up)) this.renderShop(true);
    });
  }

  attach(incr) {
    this.incr = incr;
    incr.ui = this;
    const h = this.ui.hooks;
    h.canDrag = (type) => incr.canDrag(type);
    h.onPlaced = (el) => incr.onPlaced(el);
    h.placementOk = (el) => incr.placementOk(el);
    h.placementZones = (el) => incr.placementZones(el);
    h.onPlacementRefused = (el) => {
      if (el.type === 'cloche') toast('Trop près d\'une autre cloche : ' + ECO.pieces.cloche.spacing + ' px au moins.');
    };
    h.onDelete = (el) => incr.sell(el);
    h.onCardClick = (type) => this.onCardClick(type);
    h.onGrabMarble = (m) => incr.taint(m);
    h.onDropRequest = () => incr.game.dropFromLaunchers();
    incr.onFinished = () => this.showFinished();
    incr.onAchievement = (def) => {
      SFX.unlock();
      toast('🏆 Haut-fait : ' + def.name + ' ! Nouveau style dans 🏆.', true);
      this.btnAch.classList.add('ready');
      this.updateBadges();
      if (!this.achPanel.hidden) this.renderAch();
    };
    incr.onPoolFull = (i) => {
      const c = ECO.pool[i], next = ECO.pool[i + 1];
      SFX.score();
      toast(c.icon + ' ' + c.name + ' plein !' + (next ? ' Place au contenant suivant : ' + next.icon + ' ' + next.name + '.' : ''), true);
      this.btnPool.classList.add('ready');
    };
    this.lastPts = this.lastRate = null;
    this.shopSig = '';
    this.closePanels();
    this.btnPool.classList.toggle('ready', (incr.s.poolSeen || 0) < Math.min(incr.poolIndex(), ECO.pool.length - 1));
    this.btnAch.classList.remove('ready');
    this.updateBadges();
    this.refreshCards();
    if (incr.migrated) { toast(incr.migrated); incr.migrated = null; }
  }

  detach() {
    const h = this.ui.hooks;
    for (const k of Object.keys(h)) h[k] = null;
    this.incr = null;
    this.closePanels();
    /* palette du mode créatif : toutes les cartes, sans prix */
    for (const card of Object.values(this.ui.cardEls)) {
      card.hidden = false;
      card.className = 'card';
      card.style.order = '';
      card.querySelector('.price').textContent = '';
    }
  }

  /* appelé à chaque image */
  frame(dt) {
    const incr = this.incr;
    if (!incr) return;
    const p = formatPoints(incr.s.points);
    if (p !== this.lastPts) { this.ptsEl.textContent = '⭐ ' + p; this.lastPts = p; }
    this.clock += dt;
    if (this.clock < 0.2) return;
    this.clock = 0;
    const r = formatPoints(incr.rate) + ' / min';
    if (r !== this.lastRate) { this.rateEl.textContent = '📈 ' + r; this.lastRate = r; }
    this.refreshCards();
    this.updateBadges();
    if (this.poolView.isOpen) this.poolView.renderLadder();
    const rows = incr.upgradeRows();
    this.btnShop.classList.toggle('ready', rows.some(row => row.can));
    if (!this.shop.hidden) this.renderShop(false, rows);
  }

  refreshCards() {
    const incr = this.incr;
    const order = ['lanceur', 'rail', 'rail-long', 'entonnoir', ...UNLOCK_ORDER];
    for (const [type, card] of Object.entries(this.ui.cardEls)) {
      const st = incr.cardState(type);
      if (st.hidden && !card.hidden && this.down.size) continue;
      card.hidden = !!st.hidden;
      if (st.hidden) continue;
      card.style.order = String(order.indexOf(type));
      card.classList.toggle('locked', !!st.locked);
      card.classList.toggle('next', !!(st.locked && st.next));
      card.classList.toggle('afford', !!(st.locked && st.ok));
      card.classList.toggle('poor', !!st.poor);
      card.classList.toggle('maxed', !!st.maxed);
      const price = card.querySelector('.price');
      if (price.textContent !== st.text) price.textContent = st.text;
    }
  }

  onCardClick(type) {
    const incr = this.incr;
    if (!incr) return;
    if (type !== 'lanceur' && incr.def(type) && !incr.isUnlocked(type)) this.openUnlock(type);
  }

  openUnlock(type) {
    const incr = this.incr;
    const p = ECO.pieces[type];
    const next = incr.nextLocked();
    const cost = p.unlock;
    const effect = p.a
      ? 'Chaque bille qui la touche gagne <b>+' + p.a + '</b>.'
      : type === 'cloche'
      ? 'Multiplie la valeur des billes qui la font <b>sonner</b> (assez vite) par <b>×' + fmtMult(p.mult) +
        '</b>. ' + p.max + ' cloches au plus, à ' + p.spacing + ' px au moins l\'une de l\'autre.'
      : 'Multiplie la valeur des billes qui la ' + (p.pair ? 'traversent' : 'touchent') +
        ' par <b>×' + fmtMult(p.mult) + '</b> (' + p.max + (p.pair ? ' paires' : ' exemplaires') + ' au plus).';
    let body = '<p>' + effect + '</p>' +
      '<p>Déblocage : <b>⭐ ' + formatPoints(cost) + '</b>, puis chaque ' +
      (p.pair ? 'paire' : 'exemplaire') + ' à partir de <b>⭐ ' + formatPoints(p.C) + '</b>.</p>';
    let ok = false;
    if (next !== type) {
      body += '<p class="muted">Débloque d\'abord : <b>' + DEFS[next].label + '</b>.</p>';
    } else if (incr.s.points < cost) {
      body += '<p class="muted">Il te manque ⭐ ' + formatPoints(cost - incr.s.points) + '.</p>';
    } else {
      ok = true;
    }
    showModal('🔒 ' + DEFS[type].label, body, [
      { label: 'Fermer' },
      { label: '🔓 Débloquer', cls: 'accent', disabled: !ok,
        action: () => { incr.unlock(type); this.refreshCards(); } },
    ]);
  }

  toggleShop(open) {
    const show = open === undefined ? this.shop.hidden : open;
    if (show) this.closePanels();
    this.shop.hidden = !show;
    if (show) this.renderShop(true);
  }

  closePanels() {
    this.shop.hidden = true;
    this.poolView.close();
    this.achPanel.hidden = true;
  }

  /* mini-jauge 🏊 et compteur 🏆 de la barre du haut */
  updateBadges() {
    const incr = this.incr;
    const idx = incr.poolIndex();
    const c = ECO.pool[Math.min(idx, ECO.pool.length - 1)];
    const frac = idx >= ECO.pool.length ? 1 : incr.poolTotal() / c.cap;
    const w = (Math.min(1, frac) * 100).toFixed(1) + '%';
    if (this.poolGauge.style.width !== w) this.poolGauge.style.width = w;
    this.btnPool.title = c.name + ' : ' + Math.floor(Math.min(1, frac) * 100) + ' %';
    const n = Object.keys(incr.s.ach).length + ' / ' + ACHIEVEMENTS.length;
    if (this.achCount.textContent !== n) this.achCount.textContent = n;
  }

  togglePool(open) {
    const show = open === undefined ? !this.poolView.isOpen : open;
    if (show) {
      this.closePanels();
      this.btnPool.classList.remove('ready');
      this.poolView.open(this.incr);
      this.incr.scheduleSave();
    } else this.poolView.close();
  }

  toggleAch(open) {
    const show = open === undefined ? this.achPanel.hidden : open;
    if (show) {
      this.closePanels();
      this.btnAch.classList.remove('ready');
      this.renderAch();
    }
    this.achPanel.hidden = !show;
  }

  renderAch() {
    const incr = this.incr, s = incr.s;
    const list = ACHIEVEMENTS.map(a => {
      const got = s.ach[a.id] !== undefined;
      const hidden = a.secret && !got;
      const reward = STYLE_NAMES[a.reward[0]][a.reward[1]];
      return '<li class="' + (got ? 'got' : '') + '">' +
        '<span class="aico">' + (hidden ? '❔' : a.icon) + '</span>' +
        '<span class="atxt"><b>' + (hidden ? '???' : a.name) + '</b>' +
        '<small>' + (hidden ? 'Haut-fait secret' : a.desc) + '</small>' +
        '<small class="arew">' + (hidden ? '' : (a.reward[0] === 'ball' ? '🔵 Bille ' : '〰️ Trace ') + '« ' + reward + ' »') + '</small></span>' +
        '<span class="astate">' + (got ? '✔' : '') + '</span></li>';
    }).join('');
    const picker = (kind, title) => '<div class="stylerow"><h4>' + title + '</h4><div class="stylebtns">' +
      Object.keys(STYLE_NAMES[kind]).map(name => {
        const ok = incr.styleUnlocked(kind, name), on = s.style[kind] === name;
        const src = ACHIEVEMENTS.find(a => a.reward[0] === kind && a.reward[1] === name);
        const tip = ok ? '' : ' title="À débloquer : ' + (src && src.secret && s.ach[src.id] === undefined ? '???' : src ? src.name : '') + '"';
        return '<button class="sbtn' + (on ? ' on' : '') + (ok ? '' : ' locked') + '" data-style="' + kind + ':' + name + '"' + tip +
          (ok ? '' : ' disabled') + '>' + (ok ? '' : '🔒 ') + STYLE_NAMES[kind][name] + '</button>';
      }).join('') + '</div></div>';
    document.getElementById('achBody').innerHTML =
      '<p class="muted">Chaque haut-fait débloque un style de bille ou de trace. Les styles sont décoratifs : ils ne changent pas les points.</p>' +
      picker('ball', 'Style des billes') + picker('trail', 'Style des traces (case « Traces »)') +
      '<ul class="achlist">' + list + '</ul>';
  }

  renderShop(force, rows) {
    rows = rows || this.incr.upgradeRows();
    const sig = rows.map(r => r.id + r.level + (r.can ? 1 : 0) + r.price).join('|');
    if (!force && sig === this.shopSig) return;
    this.shopSig = sig;
    this.shopList.innerHTML = rows.map(r => {
      const lvl = r.max !== undefined ? 'niv. ' + r.level + ' / ' + r.max : 'niv. ' + r.level;
      const btn = r.done
        ? '<button class="btn" disabled>max</button>'
        : '<button class="btn ' + (r.can ? 'accent' : '') + '" data-up="' + r.id + '"' +
          (r.can ? '' : ' disabled') + '>⭐ ' + formatPoints(r.price) + '</button>';
      return '<div class="uprow' + (r.done ? ' done' : '') + '">' +
        '<span class="upico">' + r.icon + '</span>' +
        '<div class="uptxt"><b>' + r.name + '</b> <small>' + lvl + '</small><br><span>' + r.desc + '</span></div>' +
        btn + '</div>';
    }).join('');
  }

  showFinished() {
    const st = this.incr.s.stats;
    showModal('📦 Boîte terminée !',
      '<p>🏅 La piscine olympique est pleine : <b>' + formatPoints(ECO.pool[ECO.pool.length - 1].cap) +
      ' billes</b>. Bravo !</p>' +
      '<ul class="stats">' +
      '<li>⏱ Temps de jeu : <b>' + formatDuration(st.finishTime || st.time) + '</b></li>' +
      '<li>🔵 Meilleure bille : <b>⭐ ' + formatPoints(st.best, true) + '</b></li>' +
      '<li>📈 Meilleur rendement : <b>' + formatPoints(st.bestRate) + ' / min</b></li>' +
      '</ul><p class="muted">Tu peux continuer à jouer et à améliorer ta machine.</p>',
      [{ label: 'Continuer à jouer', cls: 'accent' }]);
  }
}
