'use strict';

/* =====================================================================
 * Point d'entrée : écran titre, mode créatif, mode incrémental,
 * boucle de jeu.
 * ===================================================================== */

const SAVE_KEY = 'marblerun.course.v1';     // parcours du mode créatif

/* Parcours de démonstration : lanceur -> rail -> escalier (avec cloche)
   -> virage -> rail -> entonnoir -> panier, plus quelques éléments
   à découvrir sur le côté (double-cliquez pour lâcher des billes dessus !). */
const DEMO_COURSE = [
  ['lanceur',   196,  70, 0, 0],
  ['cloche',    448, 198, 0, 0],
  ['rail-long', 285, 172, 0.13, 0],
  ['escalier',  480, 292, 0, 0],
  ['virage',    648, 418, 0, 0],
  ['rail-long', 832, 502, 0.12, 0],
  ['entonnoir', 1020, 585, 0, 0],
  ['panier',    1020, 700, 0, 0],
  ['demilune',  262, 490, 0, 0],
  ['aiguillage', 430, 478, 0, 0],
  ['roue',      430, 570, 0, 0],
  ['tige',      330, 640, 0, 0],
  ['tige',      300, 600, 0, 0],
  ['bascule',   640, 650, 0, 0],
  ['convoyeur', 600, 718, 0, 0],
  ['helice',    905, 315, 0, 0],
  ['bumper',    850, 690, -0.08, 0],
  ['portail',   745, 730, 0, 0],
  ['portail',   240, 105, 0, 0],
];

const TITLE_SPEED = 0.35;                   // démo au ralenti derrière le titre

(function main() {
  const canvas = document.getElementById('board');
  const game = new Game(canvas);
  window.game = game;                     // pratique pour déboguer / tester

  const ui = setupUI(game);
  const incrUI = new IncrementalUI(ui);
  const app = { mode: 'titre', incr: null, game, ui, incrUI };
  window.app = app;

  /* ---------------- sauvegarde du mode créatif ---------------- */

  let saveTimer = null;
  function saveCourse() {
    clearTimeout(saveTimer);
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(game.serialize()));
    } catch (err) { /* stockage indisponible : tant pis */ }
  }

  function loadCourse() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (Array.isArray(data) && data.length > 0) { game.load(data); return; }
      }
    } catch (err) { /* sauvegarde illisible : on repart de la démo */ }
    game.load(DEMO_COURSE);
  }

  game.onEdit = () => {
    if (app.mode === 'creatif') {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveCourse, 300);
    } else if (app.mode === 'incremental' && app.incr) {
      app.incr.scheduleSave();
    }
  };

  /* ---------------- changements de mode ---------------- */

  function setBodyMode(m) {
    document.body.classList.toggle('m-titre', m === 'titre');
    document.body.classList.toggle('m-creatif', m === 'creatif');
    document.body.classList.toggle('m-incr', m === 'incremental');
  }

  /* remet le moteur dans un état neutre avant d'entrer dans un mode */
  function resetEngine(w, h) {
    game.mode = 'creatif';
    game.timeScale = 1;
    game.maxMarbles = MAX_MARBLES;
    game.marbles = [];
    game.deadTrails = [];
    game.effects = [];
    game.score = 0;
    game.autoTimer = 0;
    game.setWorldSize(w, h, false);
    document.getElementById('modal').hidden = true;
  }

  function leaveMode() {
    if (app.mode === 'creatif') saveCourse();
    if (app.mode === 'incremental' && app.incr) {
      app.incr.detach();
      incrUI.detach();
      app.incr = null;
    }
  }

  function showTitle() {
    leaveMode();
    app.mode = 'titre';
    resetEngine(WORLD_W, WORLD_H);
    game.load(DEMO_COURSE);
    ui.resetForMode();
    game.timeScale = TITLE_SPEED;
    game.autoDrop = true;
    game.autoTimer = 1.9;
    SFX.quiet = true;
    setBodyMode('titre');
    game.resize();
    renderTitleButtons();
  }

  function startCreative() {
    leaveMode();
    app.mode = 'creatif';
    resetEngine(WORLD_W, WORLD_H);
    SFX.quiet = false;
    loadCourse();
    ui.resetForMode();
    setBodyMode('creatif');
    game.resize();
    setTimeout(() => { if (app.mode === 'creatif') game.dropFromLaunchers(); }, 600);
  }

  function startIncremental(state) {
    leaveMode();
    app.mode = 'incremental';
    const st = ECO.stages[state.stage] || ECO.stages[0];
    resetEngine(st.w, st.h);
    SFX.quiet = false;
    app.incr = new Incremental(game, state);
    app.incr.attach();
    ui.resetForMode();
    incrUI.attach(app.incr);
    setBodyMode('incremental');
    game.resize();
    app.incr.save();
    setTimeout(() => { if (app.mode === 'incremental') game.dropFromLaunchers(); }, 600);
  }

  /* ---------------- écran titre ---------------- */

  const title = document.getElementById('title');
  title.addEventListener('pointerdown', () => SFX.ensure());

  function renderTitleButtons() {
    const saved = Incremental.load();
    const box = document.getElementById('incrChoices');
    document.getElementById('btnIncr').hidden = !!saved;
    if (saved) {
      box.innerHTML =
        '<div class="choicehead"><b>⭐ Mode incrémental</b> · partie en cours</div>' +
        '<button class="tbtn small" id="btnIncrContinue"><b>▶ Continuer</b>' +
        '<span>⭐ ' + formatPoints(saved.points) + ' · ⏱ ' + formatDuration(saved.stats.time) + '</span></button>' +
        '<button class="tbtn small ghost" id="btnIncrNew"><b>↺ Nouvelle partie</b><span>Recommencer à zéro</span></button>';
      document.getElementById('btnIncrContinue').onclick = () => {
        const s = Incremental.load();
        startIncremental(s || Incremental.fresh());
      };
      document.getElementById('btnIncrNew').onclick = () => {
        showModal('Nouvelle partie ?',
          '<p>Ta partie en cours (⭐ ' + formatPoints(saved.points) + ', ' +
          formatDuration(saved.stats.time) + ' de jeu) sera <b>effacée</b>.</p>' +
          '<p class="muted">Le parcours du mode créatif n\'est pas touché.</p>',
          [
            { label: 'Annuler' },
            { label: 'Effacer et recommencer', cls: 'danger', action: () => {
              Incremental.clearSave();
              startIncremental(Incremental.fresh());
            } },
          ]);
      };
    } else {
      box.innerHTML = '';
    }
  }

  document.getElementById('btnCreatif').addEventListener('click', startCreative);
  document.getElementById('btnIncr').addEventListener('click', () => {
    const saved = Incremental.load();
    startIncremental(saved || Incremental.fresh());
  });
  document.getElementById('btnHome').addEventListener('click', () => {
    SFX.click();
    showTitle();
  });

  /* sauvegarde quand on quitte ou masque la page (iPad : onglet fermé) */
  function saveNow() {
    if (app.mode === 'creatif') saveCourse();
    else if (app.mode === 'incremental' && app.incr) app.incr.save();
  }
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

  /* ---------------- boucle de jeu ---------------- */

  game.resize();
  window.addEventListener('resize', () => game.resize());
  showTitle();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    if (app.incr && game.playing) app.incr.update(dt);
    game.step(dt);
    game.render();
    ui.updateSelPanel();
    incrUI.frame(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
