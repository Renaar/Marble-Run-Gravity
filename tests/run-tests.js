'use strict';

/* =====================================================================
 * Tests de bout en bout (Playwright + Chromium headless).
 *
 *   node tests/run-tests.js
 *
 * Playwright doit être installé (npm i -D playwright, puis
 * npx playwright install chromium). Chaque test ouvre une page neuve,
 * avec un stockage local vide, sur index.html en file://.
 * ===================================================================== */

const path = require('path');
const { chromium } = require('playwright');

const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }

/* centre d'un point du monde, en coordonnées de la page */
async function pagePoint(page, wx, wy) {
  return page.evaluate(([x, y]) => {
    const r = game.canvas.getBoundingClientRect();
    const p = game.worldToScreen(x, y);
    return { x: r.left + p.x, y: r.top + p.y };
  }, [wx, wy]);
}

/* glisse une carte de la palette jusqu'à un point du monde (souris) */
async function dragCard(page, type, wx, wy) {
  const card = page.locator('.card[data-type="' + type + '"]');
  await card.scrollIntoViewIfNeeded();
  const box = await card.boundingBox();
  const to = await pagePoint(page, wx, wy);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x - 40, to.y, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(50);
}

async function enterIncremental(page) {
  await page.click('#btnIncr');
  await page.waitForTimeout(800);            // laisse tomber la bille de bienvenue
}

/* ---------------------------------------------------------------- */

test('écran titre → chaque mode → 🏠 → écran titre', async (page) => {
  assert(await page.evaluate(() => document.body.classList.contains('m-titre')), 'pas sur le titre');
  await page.click('#btnCreatif');
  assert(await page.evaluate(() => app.mode === 'creatif' && game.worldW === 1280), 'mode créatif');
  assert(await page.isVisible('#btnDemo'), 'bouton démo visible en créatif');
  await page.click('#btnHome');
  assert(await page.evaluate(() => app.mode === 'titre'), 'retour titre (créatif)');
  await enterIncremental(page);
  assert(await page.evaluate(() => app.mode === 'incremental' && game.worldW === 720 && game.worldH === 428),
    'mode incrémental en 720 × 428');
  assert(!(await page.isVisible('#btnDemo')), 'bouton démo caché en incrémental');
  assert(await page.isVisible('#ptsVal'), 'compteur de points visible');
  await page.click('#btnHome');
  assert(await page.evaluate(() => app.mode === 'titre'), 'retour titre (incrémental)');
  assert(await page.isVisible('#btnIncrContinue'), 'bouton Continuer après une partie');
});

test('mode créatif inchangé : le parcours démo met toutes les billes au panier', async (page) => {
  await page.click('#btnCreatif');
  await page.waitForTimeout(800);            // bille de bienvenue
  await page.evaluate(() => { game.marbles = []; game.score = 0; });
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => game.dropFromLaunchers());
    await page.waitForTimeout(1500);
  }
  await page.waitForTimeout(9000);
  const r = await page.evaluate(() => ({ score: game.score, left: game.marbles.length }));
  assert(r.score === 5, 'billes au panier : ' + r.score + ' / 5 (restantes : ' + r.left + ')');
});

test('les points montent quand une bille arrive au panier', async (page) => {
  await enterIncremental(page);
  const p0 = await page.evaluate(() => app.incr.s.points);
  await page.evaluate(() => game.dropFromLaunchers());
  await page.waitForTimeout(7000);
  const p1 = await page.evaluate(() => app.incr.s.points);
  assert(p1 > p0, 'points ' + p0 + ' → ' + p1);
  const txt = await page.textContent('#ptsVal');
  assert(txt.includes(String(Math.floor(p1))), 'compteur affiché : ' + txt);
});

test('formule de valeur d\'une bille', async (page) => {
  await enterIncremental(page);
  const v = await page.evaluate(() => {
    const I = app.incr;
    const m = { touched: new Map(), portalPairs: new Set() };
    const out = [];
    out.push(I.valueOf(m));                                   // B = 1
    m.touched.set(1, 'tige'); m.touched.set(2, 'tige');       // 2 tiges : +1 chacune
    m.touched.set(3, 'rail');                                 // neutre
    out.push(I.valueOf(m));                                   // 1 + 2 = 3
    m.touched.set(4, 'virage');                               // +2, 2 types : ×1,15
    out.push(I.valueOf(m));                                   // 5 × 1,15
    I.s.levels.tige = 1;                                      // tige ×1,5
    out.push(I.valueOf(m));                                   // (1 + 3 + 2) × 1,15
    m.touched.set(5, 'helice');                               // ×1,5
    m.portalPairs.add('6:7');                                 // ×2
    out.push(I.valueOf(m));
    I.s.upg.panier = 1;                                       // ×1,5
    m.golden = true;                                          // ×10
    out.push(I.valueOf(m));
    m.tainted = true;
    out.push(I.valueOf(m));
    I.s.levels.tige = 0; I.s.upg.panier = 0;
    return out;
  });
  const exp = [1, 3, 5 * 1.15, 6 * 1.15, 6 * 1.15 * 3, 6 * 1.15 * 3 * 1.5 * 10, 0];
  for (let i = 0; i < exp.length; i++) {
    assert(Math.abs(v[i] - exp[i]) < 1e-9, 'cas ' + i + ' : ' + v[i] + ' ≠ ' + exp[i]);
  }
});

test('acheter le distributeur : les billes tombent toutes seules', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { app.incr.s.points = 100; game.marbles = []; });
  await page.click('#btnShop');
  await page.click('button[data-up="distributeur"]');
  const r = await page.evaluate(() => ({ pts: app.incr.s.points, lvl: app.incr.s.upg.distributeur }));
  assert(r.pts === 60 && r.lvl === 1, 'achat : ' + JSON.stringify(r));
  await page.waitForTimeout(3500);
  const n = await page.evaluate(() => game.marbles.length + game.score);
  assert(n >= 1, 'aucune bille distribuée');
  const price = await page.evaluate(() => app.incr.upgradeRows().find(r => r.id === 'distributeur').price);
  assert(price === Math.ceil(40 * 3.2), 'prix niveau 2 : ' + price);
});

test('une bille attrapée à la main ne rapporte rien', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { game.playing = false; game.marbles = []; });
  await page.evaluate(() => game.spawnMarble(560, 300));
  const at = await pagePoint(page, 560, 300);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 20, at.y - 10, { steps: 3 });
  await page.mouse.up();
  const r = await page.evaluate(() => {
    const m = game.marbles[0];
    return { tainted: !!m.tainted, value: app.incr.valueOf(m) };
  });
  assert(r.tainted && r.value === 0, 'bille attrapée : ' + JSON.stringify(r));
  /* on la pose au-dessus du panier : elle doit être encaissée pour 0 */
  const p0 = await page.evaluate(() => {
    const m = game.marbles[0];
    m.x = 600; m.y = 320; m.vx = 0; m.vy = 0;
    game.playing = true;
    return app.incr.s.points;
  });
  await page.waitForTimeout(1500);
  const r2 = await page.evaluate(() => ({ pts: app.incr.s.points, left: game.marbles.length }));
  assert(r2.left === 0 && r2.pts === p0, 'encaissement : ' + JSON.stringify(r2) + ' (avant : ' + p0 + ')');
});

test('acheter puis revendre rembourse exactement', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { app.incr.s.points = 1000; game.playing = false; });
  await dragCard(page, 'tige', 300, 330);
  await dragCard(page, 'tige', 380, 330);
  await dragCard(page, 'rail', 300, 400);
  let r = await page.evaluate(() => ({ pts: app.incr.s.points, n: app.incr.count('tige') }));
  assert(r.n === 2 && r.pts === 1000 - 8 - Math.ceil(8 * 1.15) - 5, 'achats : ' + JSON.stringify(r));
  /* une carte trop chère ne sort pas */
  await page.evaluate(() => { app.incr.s.points = 3; });
  await dragCard(page, 'entonnoir', 500, 330);
  r = await page.evaluate(() => ({ pts: app.incr.s.points, n: game.elements.filter(e => e.type === 'entonnoir').length }));
  assert(r.n === 0 && r.pts === 3, 'carte trop chère : ' + JSON.stringify(r));
  await page.evaluate(() => { app.incr.s.points = 1000 - 8 - 10 - 5; });
  /* revente via la touche Suppr */
  for (const type of ['tige', 'tige', 'rail']) {
    await page.evaluate((t) => { game.selected = game.elements.filter(e => e.type === t).pop(); }, type);
    await page.keyboard.press('Delete');
  }
  r = await page.evaluate(() => ({ pts: app.incr.s.points, n: game.elements.length }));
  assert(r.pts === 1000 && r.n === 5, 'revente : ' + JSON.stringify(r));
  /* une pièce de départ ne rembourse rien, le panier reste */
  await page.evaluate(() => { game.selected = game.elements.find(e => e.type === 'rail'); });
  await page.keyboard.press('Delete');
  await page.evaluate(() => { game.selected = game.elements.find(e => e.type === 'panier'); });
  await page.keyboard.press('Delete');
  r = await page.evaluate(() => ({ pts: app.incr.s.points, rails: game.elements.filter(e => e.type === 'rail').length,
    panier: game.elements.some(e => e.type === 'panier') }));
  assert(r.pts === 1000 && r.rails === 2 && r.panier, 'pièce offerte / panier : ' + JSON.stringify(r));
});

test('débloquer une pièce dans l\'ordre', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { app.incr.s.points = 1000; });
  await page.click('.card[data-type="escalier"]');       // pas encore la suivante
  assert(await page.isDisabled('.modal-actions .btn.accent'), 'escalier déblocable avant le virage');
  await page.click('.modal-actions .btn:not(.accent)');
  await page.click('.card[data-type="virage"]');
  await page.click('.modal-actions .btn.accent');
  const r = await page.evaluate(() => ({ pts: app.incr.s.points, ok: app.incr.isUnlocked('virage') }));
  assert(r.ok && r.pts === 980, 'déblocage : ' + JSON.stringify(r));
});

test('les deux sauvegardes restent indépendantes', async (page) => {
  await page.click('#btnCreatif');
  await page.evaluate(() => { game.load([['tige', 100, 100, 0, 0]]); game.edited(); });
  await page.waitForTimeout(400);
  const course = await page.evaluate(() => localStorage.getItem('marblerun.course.v1'));
  await page.click('#btnHome');
  await enterIncremental(page);
  await page.evaluate(() => { app.incr.s.points = 500; });
  await dragCard(page, 'tige', 300, 330);
  await page.click('#btnHome');
  const after = await page.evaluate(() => ({
    course: localStorage.getItem('marblerun.course.v1'),
    incr: JSON.parse(localStorage.getItem('marblerun.incr.v1')),
  }));
  assert(after.course === course, 'le parcours créatif a changé');
  assert(after.incr.points === 492 && after.incr.layout.some(r => r[0] === 'tige'), 'partie incrémentale mal sauvée');
  await page.click('#btnCreatif');
  const n = await page.evaluate(() => game.elements.length);
  assert(n === 1, 'parcours créatif rechargé : ' + n + ' pièces');
  await page.click('#btnHome');
  await page.click('#btnIncrContinue');
  const r = await page.evaluate(() => ({ pts: app.incr.s.points, tiges: app.incr.count('tige') }));
  assert(r.pts === 492 && r.tiges === 1, 'partie reprise : ' + JSON.stringify(r));
});

test('nouvelle partie (avec confirmation)', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { app.incr.s.points = 777; });
  await page.click('#btnHome');
  await page.click('#btnIncrNew');
  await page.click('.modal-actions .btn.danger');
  const pts = await page.evaluate(() => app.incr.s.points);
  assert(pts === 30, 'points après nouvelle partie : ' + pts);
});

test('un agrandissement garde les pièces en place les unes par rapport aux autres', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { app.incr.s.points = 20000; game.playing = false; game.marbles = []; game.spawnMarble(300, 100); });
  const before = await page.evaluate(() => game.elements.map(e => [e.x, e.y]).concat([[game.marbles[0].x, game.marbles[0].y]]));
  await page.click('#btnShop');
  await page.click('button[data-up="stage"]');
  const after = await page.evaluate(() => game.elements.map(e => [e.x, e.y]).concat([[game.marbles[0].x, game.marbles[0].y]]));
  const w = await page.evaluate(() => [game.worldW, game.worldH, app.incr.s.points]);
  assert(w[0] === 900 && w[1] === 535 && w[2] === 4000, 'taille / prix : ' + w);
  for (let i = 0; i < before.length; i++) {
    const dx = after[i][0] - before[i][0], dy = after[i][1] - before[i][1];
    assert(Math.abs(dx - 90) < 1e-9 && Math.abs(dy - 53.5) < 1e-9, 'décalage ' + i + ' : ' + dx + ', ' + dy);
  }
  await page.waitForTimeout(1200);
  const view = await page.evaluate(() => [game.viewW, game.viewH, !!game.zoomAnim]);
  assert(view[0] === 900 && view[1] === 535 && !view[2], 'animation du dézoom : ' + view);
});

test('au plus 30 billes ; double-clic : une bille par lanceur', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { game.playing = false; game.marbles = []; for (let i = 0; i < 40; i++) game.spawnMarble(100 + i * 10, 300); });
  assert(await page.evaluate(() => game.marbles.length) === 30, 'plus de 30 billes');
  await page.evaluate(() => { game.marbles = []; });
  const at = await pagePoint(page, 400, 380);
  await page.mouse.dblclick(at.x, at.y);
  const r = await page.evaluate(() => game.marbles.map(m => [Math.round(m.x), Math.round(m.y)]));
  assert(r.length === 1 && r[0][1] < 120, 'double-clic : ' + JSON.stringify(r));
});

/* ---------------- cloche (après le test en classe) ---------------- */

test('cloche : 5 cloches empilées ne comptent qu\'une fois par bille', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => {
    game.playing = false; game.marbles = [];
    for (let i = 0; i < 5; i++) { const el = game.addElement('cloche', 360 + i * 3, 150); el.bought = true; }
    window.tm = game.spawnMarble(366, 110, 0, 300);
    game.playing = true;
  });
  await page.waitForTimeout(250);
  const r = await page.evaluate(() => { game.playing = false; return { rung: tm.bells.size, value: app.incr.valueOf(tm) }; });
  assert(r.rung === 5, 'cloches sonnées : ' + r.rung);
  assert(Math.abs(r.value - 1.15) < 1e-9, 'valeur : ' + r.value + ' (attendu 1,15)');  const lv3 = await page.evaluate(() => { app.incr.s.levels.cloche = 3; return app.incr.valueOf(tm); });
  assert(Math.abs(lv3 - 1.3) < 1e-9, 'niveau 3 : ' + lv3 + ' (attendu 1,30)');
});

test('cloche : une bille lente qui la traverse ne prend pas le multiplicateur', async (page) => {
  await enterIncremental(page);
  /* rail plat qui passe dans le capteur de la cloche (centre du capteur : 560, 160) */
  await page.evaluate(() => {
    game.playing = false; game.marbles = [];
    game.addElement('cloche', 560, 150).bought = true;
    game.addElement('rail', 560, 172, 0);
    window.slow = game.spawnMarble(525, 160, 60, 0);
    window.minD = 1e9;
    game.playing = true;
  });
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(50);
    await page.evaluate(() => { minD = Math.min(minD, Math.hypot(slow.x - 560, slow.y - 160)); });
  }
  const r = await page.evaluate(() => ({ minD, speed: Math.hypot(slow.vx, slow.vy), rung: slow.bells.size,
    value: app.incr.valueOf(slow), x: slow.x }));
  assert(r.minD < 5, 'la bille lente n\'a pas traversé le capteur : ' + JSON.stringify(r));
  assert(r.rung === 0 && r.value === 1, 'bille lente comptée : ' + JSON.stringify(r));
  /* témoin : la même bille, rapide, la fait sonner */
  await page.evaluate(() => { game.marbles = []; window.fast = game.spawnMarble(525, 160, 300, 0); });
  await page.waitForTimeout(300);
  const f = await page.evaluate(() => ({ rung: fast.bells.size, value: app.incr.valueOf(fast) }));
  assert(f.rung === 1 && Math.abs(f.value - 1.15) < 1e-9, 'bille rapide : ' + JSON.stringify(f));
});

test('cloche : 3 au plus (la 4e est refusée), prix ×4', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { const I = app.incr; I.s.points = 1e6; I.unlock('virage'); I.unlock('escalier');
    I.unlock('cloche'); I.s.points = 1e6; game.playing = false; });
  for (const [x, y] of [[150, 330], [300, 330], [450, 330]]) await dragCard(page, 'cloche', x, y);
  let r = await page.evaluate(() => ({ n: app.incr.count('cloche'), pts: app.incr.s.points }));
  assert(r.n === 3 && r.pts === 1e6 - 900 - 3600 - 14400, '3 cloches : ' + JSON.stringify(r));
  await dragCard(page, 'cloche', 620, 120);
  r = await page.evaluate(() => ({ n: game.elements.filter(e => e.type === 'cloche').length, pts: app.incr.s.points }));
  assert(r.n === 3 && r.pts === 1e6 - 18900, '4e cloche : ' + JSON.stringify(r));
});

test('cloche : pas à moins de 120 px d\'une autre (rouge pendant le glisser)', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { const I = app.incr; I.s.points = 1e6; I.unlock('virage'); I.unlock('escalier');
    I.unlock('cloche'); I.s.points = 10000; game.playing = false; });
  await dragCard(page, 'cloche', 300, 330);
  /* deuxième cloche glissée à 60 px : rouge pendant le glisser, puis refusée */
  const card = await page.locator('.card[data-type="cloche"]').boundingBox();
  const to = await pagePoint(page, 360, 330);
  await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  const during = await page.evaluate(() => ({ invalid: !!game.selected.invalid, zones: (game.dragZones || []).length }));
  await page.mouse.up();
  const after = await page.evaluate(() => ({ n: game.elements.filter(e => e.type === 'cloche').length, pts: app.incr.s.points }));
  assert(during.invalid && during.zones === 1, 'pendant le glisser : ' + JSON.stringify(during));
  assert(after.n === 1 && after.pts === 10000 - 900, 'après : ' + JSON.stringify(after));
  /* déplacer une cloche trop près : elle revient à sa place */
  await dragCard(page, 'cloche', 500, 330);
  const from = await pagePoint(page, 500, 330), near = await pagePoint(page, 380, 330);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(near.x, near.y, { steps: 6 });
  await page.mouse.up();
  const pos = await page.evaluate(() => game.elements.filter(e => e.type === 'cloche').map(e => [Math.round(e.x), Math.round(e.y)]));
  assert(JSON.stringify(pos) === '[[300,330],[500,330]]', 'déplacement refusé : ' + JSON.stringify(pos));
});

test('ancienne sauvegarde : cloches remboursées à l\'ancien prix, fin réévaluée', async (page) => {
  await page.evaluate(() => {
    const s = Incremental.fresh();
    delete s.eco;
    s.points = 0;
    s.unlocked = ['tige', 'virage', 'escalier', 'cloche'];
    for (let i = 0; i < 5; i++) s.layout.push(['cloche', 300 + i * 4, 300, 0, 0, 0]);
    s.stats.finished = true;                    // ancienne fin (déblocage du portail)
    localStorage.setItem('marblerun.incr.v1', JSON.stringify(s));
  });
  await page.reload();
  await page.click('#btnIncrContinue');
  const r = await page.evaluate(() => ({ n: game.elements.filter(e => e.type === 'cloche').length,
    pts: app.incr.s.points, eco: app.incr.s.eco, fin: app.incr.s.stats.finished }));
  let exp = 0;
  for (let k = 0; k < 5; k++) exp += Math.ceil(360 * Math.pow(1.15, k));
  assert(r.n === 0 && r.pts === exp && r.eco === 3 && !r.fin, 'migration : ' + JSON.stringify(r) + ' (attendu ' + exp + ')');
});

/* ---------------- piscine à billes et haut-faits ---------------- */

/* pose une bille juste au-dessus du panier de départ et attend l'encaissement */
async function cashOne(page, setup) {
  await page.evaluate((setup) => {
    game.playing = true;
    const m = game.spawnMarble(600, 330);
    if (setup) new Function('m', setup)(m);
  }, setup || '');
  await page.waitForTimeout(1300);
}

test('piscine : le cumul ne baisse pas après un achat', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { game.marbles = []; app.incr.s.points = 1000; app.incr.s.stats.earned = 500; });
  await page.click('#btnShop');
  await page.click('button[data-up="distributeur"]');
  await page.click('button[data-up="bille"]');
  await dragCard(page, 'tige', 300, 330);
  let r = await page.evaluate(() => ({ pts: app.incr.s.points, earned: app.incr.s.stats.earned, pool: app.incr.poolTotal() }));
  assert(r.pts === 1000 - 40 - 25 - 8 && r.earned === 500 && r.pool === 500, 'après achats : ' + JSON.stringify(r));
  await page.evaluate(() => { game.selected = game.elements.find(e => e.type === 'tige'); });
  await page.keyboard.press('Delete');                       // revente : le cumul ne bouge pas non plus
  r = await page.evaluate(() => ({ earned: app.incr.s.stats.earned }));
  assert(r.earned === 500, 'après revente : ' + JSON.stringify(r));
  await page.evaluate(() => { game.marbles = []; app.incr.s.upg.distributeur = 0; });
  await cashOne(page);
  r = await page.evaluate(() => ({ earned: app.incr.s.stats.earned, idx: app.incr.poolIndex(),
    gauge: document.getElementById('poolGauge').style.width }));
  assert(r.earned === 502 && r.idx === 1, 'encaissement : ' + JSON.stringify(r));
});

test('piscine : la boîte est terminée quand la piscine olympique est pleine (750 M)', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => {
    const I = app.incr;
    game.marbles = [];
    I.s.points = 1e10;
    for (const t of UNLOCK_ORDER.slice(1)) I.unlock(t);      // débloquer le portail ne termine plus la boîte
    document.getElementById('modal').hidden = true;
    I.s.upg.bille = 3;
    I.s.stats.earned = 750e6 - 5;
    I.s.poolSeen = I.poolIndex();
  });
  let r = await page.evaluate(() => ({ fin: app.incr.s.stats.finished, unlocked: app.incr.isUnlocked('portail') }));
  assert(r.unlocked && !r.fin, 'fin au déblocage du portail : ' + JSON.stringify(r));
  await cashOne(page);                                         // 750 M − 2 : pas encore
  r = await page.evaluate(() => ({ fin: app.incr.s.stats.finished, earned: app.incr.s.stats.earned }));
  assert(!r.fin && r.earned === 750e6 - 2, 'avant 750 M : ' + JSON.stringify(r));
  await cashOne(page);                                         // 750 M + 1 : terminé
  r = await page.evaluate(() => ({ fin: app.incr.s.stats.finished, idx: app.incr.poolIndex(),
    modal: !document.getElementById('modal').hidden && document.querySelector('#modal h3').textContent }));
  assert(r.fin && r.idx === 8 && r.modal === '📦 Boîte terminée !', 'à 750 M : ' + JSON.stringify(r));
});

test('haut-faits : un haut-fait n\'est accordé qu\'une fois', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => {
    game.marbles = [];
    window.granted = [];
    const prev = app.incr.onAchievement;
    app.incr.onAchievement = (d) => { granted.push(d.id); prev(d); };
  });
  await cashOne(page, 'm.golden = true;');
  await cashOne(page, 'm.golden = true;');
  const r = await page.evaluate(() => ({ granted, ach: Object.keys(app.incr.s.ach), count: document.getElementById('achCount').textContent }));
  assert(JSON.stringify(r.granted) === '["or"]' && JSON.stringify(r.ach) === '["or"]', 'accordés : ' + JSON.stringify(r));
  assert(r.count === '1 / 16', 'compteur : ' + r.count);
  /* la récompense (trace dorée) se choisit dans la fenêtre 🏆, les autres restent verrouillées */
  await page.click('#btnAch');
  assert(await page.isDisabled('button[data-style="ball:agate"]'), 'style verrouillé sélectionnable');
  await page.click('button[data-style="trail:doree"]');
  const st = await page.evaluate(() => [app.incr.s.style.trail, !!game.trailHook]);
  assert(st[0] === 'doree' && st[1], 'style choisi : ' + st);
  /* sauvegardé : toujours là après un aller-retour par l'écran titre */
  await page.click('#achClose');
  await page.click('#btnHome');
  await page.click('#btnIncrContinue');
  const again = await page.evaluate(() => [Object.keys(app.incr.s.ach).join(), app.incr.s.style.trail]);
  assert(again[0] === 'or' && again[1] === 'doree', 'après reprise : ' + again);
});

test('haut-faits : une bille attrapée à la main n\'en déclenche aucun', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { game.playing = false; game.marbles = []; app.incr.s.stats.streak = 49; game.spawnMarble(560, 300); });
  const at = await pagePoint(page, 560, 300);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 10, at.y - 5, { steps: 3 });
  await page.mouse.up();
  /* on lui donne tout ce qui déclencherait un haut-fait */
  await page.evaluate(() => {
    const m = game.marbles[0];
    let id = 1000;
    for (const t of UNLOCK_ORDER) m.touched.set(id++, t);
    for (let i = 0; i < 10; i++) m.touched.set(id++, 'tige');
    for (let i = 0; i < 3; i++) m.bells.set(id++, { x: i * 200, y: 0 });
    m.golden = true;
    m.born = -100;
    m.y = m.originY - 200;                         // plus haut que son départ
  });
  await page.evaluate(() => { game.playing = true; });
  await page.waitForTimeout(300);
  await page.evaluate(() => { const m = game.marbles[0]; m.x = 600; m.y = 330; m.vx = 0; m.vy = 0; });
  await page.waitForTimeout(1300);
  const r = await page.evaluate(() => ({ ach: Object.keys(app.incr.s.ach), streak: app.incr.s.stats.streak, left: game.marbles.length }));
  assert(r.left === 0, 'bille non encaissée : ' + JSON.stringify(r));
  assert(r.ach.length === 0 && r.streak === 49, 'haut-faits : ' + JSON.stringify(r));
});

test('haut-faits : série « zéro perte » remise à zéro par une bille perdue', async (page) => {
  await enterIncremental(page);
  await page.evaluate(() => { game.marbles = []; app.incr.s.stats.streak = 48; });
  await cashOne(page);
  let r = await page.evaluate(() => app.incr.s.stats.streak);
  assert(r === 49, 'série : ' + r);
  await page.evaluate(() => { game.spawnMarble(-200, 100); });   // hors du plateau : perdue
  await page.waitForTimeout(200);
  r = await page.evaluate(() => app.incr.s.stats.streak);
  assert(r === 0, 'après une perte : ' + r);
});

test('variété visible au panier : « +N ×1,15 🌈 »', async (page) => {
  await enterIncremental(page);
  const r = await page.evaluate(() => {
    const I = app.incr;
    const m = { touched: new Map([[1, 'tige']]), portalPairs: new Set(), bells: new Map() };
    const one = I.cashText(m, I.valueOf(m));
    m.touched.set(2, 'virage');
    const two = I.cashText(m, I.valueOf(m));
    return [one, two];
  });
  assert(r[0] === '+2' && r[1] === '+4,6 ×1,15 🌈', 'textes : ' + JSON.stringify(r));
});

/* ---------------------------------------------------------------- */

(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  for (const t of tests) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(URL);
    await page.waitForTimeout(200);
    try {
      await t.fn(page);
      assert(errors.length === 0, 'erreurs JS : ' + errors.join(' | '));
      console.log('✔ ' + t.name);
    } catch (err) {
      failed++;
      console.log('✘ ' + t.name + '\n    ' + err.message);
    }
    await ctx.close();
  }
  await browser.close();
  console.log(failed ? '\n' + failed + ' test(s) en échec' : '\nTous les tests passent (' + tests.length + ').');
  process.exit(failed ? 1 : 0);
})();
