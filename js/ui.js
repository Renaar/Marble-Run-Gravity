'use strict';

/* =====================================================================
 * Interface : palette, glisser-déposer, sélection, clavier, boutons.
 * ===================================================================== */

function setupUI(game) {
  const canvas = document.getElementById('board');
  const selpanel = document.getElementById('selpanel');
  const scoreVal = document.getElementById('scoreVal');

  /* crochets du mode incrémental (null en mode créatif : comportement
     d'origine). Chacun est décrit là où il est appelé. */
  const hooks = {
    canDrag: null,       // (type) -> bool : la carte peut-elle sortir ?
    onPlaced: null,      // (élément posé) -> bool : achat accepté ?
    placementOk: null,   // (élément) -> bool : peut-il rester à cet endroit ?
    placementZones: null, // (élément) -> [{x, y, r}] : zones interdites à afficher
    onPlacementRefused: null, // (élément) : message après un refus
    onDelete: null,      // (élément) : revente à la place de la suppression
    onCardClick: null,   // (type) : toucher simple sur une carte
    onGrabMarble: null,  // (bille) : bille attrapée à la main
    onDropRequest: null, // () : double-clic / double-tap sur le plateau
  };
  const cardEls = {};    // type -> élément .card de la palette

  function deleteElement(el) {
    if (hooks.onDelete) hooks.onDelete(el);
    else game.removeElement(el);
  }

  /* état des interactions souris */
  const drag = {
    mode: null,        // 'new' | 'move' | 'marble'
    el: null,
    marble: null,
    offX: 0, offY: 0,
    lastX: 0, lastY: 0,
    lastT: 0,
    onBoard: false,    // dernier point connu au-dessus du plateau ?
    pointerId: null,   // seul ce pointeur (doigt, souris) pilote le glisser
  };

  /* carte de la palette touchée au doigt, en attente : on ne sait pas
     encore si l'utilisateur veut faire défiler la liste (geste vertical,
     géré par le navigateur) ou sortir une pièce (geste horizontal). */
  let pending = null;  // { type, id, x, y }
  const DRAG_SLOP = 10;    // px écran avant de décider

  /* ---------------- aimant ---------------- */

  const SNAP_KEY = 'marblerun.snap';
  const SNAP_R = 18;       // rayon de capture, en px du monde
  const JOINT_EPS = 2;     // deux accroches plus proches que ça sont « collées »
  let snapOn = true;
  try { snapOn = localStorage.getItem(SNAP_KEY) !== '0'; } catch (err) { /* tant pis */ }

  const btnSnap = document.getElementById('btnSnap');
  function refreshSnapButton() {
    btnSnap.classList.toggle('on', snapOn);
    btnSnap.setAttribute('aria-pressed', snapOn ? 'true' : 'false');
    btnSnap.textContent = snapOn ? '🧲 Aimant activé' : '🧲 Aimant coupé';
  }
  function setSnap(on) {
    snapOn = on;
    refreshSnapButton();
    try { localStorage.setItem(SNAP_KEY, on ? '1' : '0'); } catch (err) { /* tant pis */ }
  }
  refreshSnapButton();
  btnSnap.addEventListener('click', () => { SFX.ensure(); setSnap(!snapOn); SFX.click(); });

  /* colle l'élément déplacé sur le point d'accroche le plus proche */
  function applySnap(el, disabled) {
    const before = game.snapTarget;
    game.snapDrag = null;
    game.snapTarget = null;
    if (!snapOn || disabled) return;
    const mine = anchorsWorld(el);
    if (mine.length === 0) return;
    game.snapDrag = el;
    let best = null, bestD = SNAP_R;
    for (const other of game.elements) {
      if (other === el) continue;
      for (const b of anchorsWorld(other)) {
        for (const a of mine) {
          const d = Math.hypot(b.x - a.x, b.y - a.y);
          if (d < bestD) { bestD = d; best = { dx: b.x - a.x, dy: b.y - a.y, x: b.x, y: b.y }; }
        }
      }
    }
    if (!best) return;
    el.x += best.dx;
    el.y += best.dy;
    game.snapTarget = { x: best.x, y: best.y };
    if (!before || Math.hypot(before.x - best.x, before.y - best.y) > 0.5) SFX.snap();
  }

  /* point d'accroche de l'élément collé à un autre (ou null) */
  function findJoint(el) {
    const loc = DEFS[el.type].anchors;
    if (!loc) return null;
    const mine = anchorsWorld(el);
    for (const other of game.elements) {
      if (other === el) continue;
      for (const b of anchorsWorld(other)) {
        for (let i = 0; i < mine.length; i++) {
          if (Math.hypot(b.x - mine[i].x, b.y - mine[i].y) < JOINT_EPS) {
            return { local: loc[i], x: b.x, y: b.y };
          }
        }
      }
    }
    return null;
  }

  /* rotation : une pièce collée pivote sur son support, comme un aimant */
  function rotateElement(el, dAngle) {
    const joint = snapOn ? findJoint(el) : null;
    el.angle += dAngle;
    if (joint) {
      const w = localToWorld(el, joint.local, 0);
      el.x += joint.x - w.x;
      el.y += joint.y - w.y;
    }
    game.edited();
  }

  /* ---------------- palette ---------------- */

  const cards = document.getElementById('cards');
  for (const type of PALETTE_ORDER) {
    const def = DEFS[type];
    const card = document.createElement('div');
    card.className = 'card';
    card.title = 'Glissez « ' + def.label + ' » sur le plateau';

    const cv = document.createElement('canvas');
    cv.width = 84;
    cv.height = 58;
    const cctx = cv.getContext('2d');
    cctx.translate(42, 30);
    const sc = def.preview || 0.45;
    cctx.scale(sc, sc);
    def.draw(cctx, { theta: 0.35, ring: 0, flip: false, dir: 1, pairIndex: 0, pairActive: true });

    const label = document.createElement('span');
    label.textContent = def.label;
    const price = document.createElement('em');      // prix (mode incrémental)
    price.className = 'price';
    card.appendChild(cv);
    card.appendChild(label);
    card.appendChild(price);
    card.dataset.type = type;
    cards.appendChild(card);
    cardEls[type] = card;

    card.addEventListener('click', () => {
      if (hooks.onCardClick) hooks.onCardClick(type);
    });

    card.addEventListener('pointerdown', (e) => {
      SFX.ensure();
      if (drag.mode) return;
      if (e.pointerType === 'mouse') {
        e.preventDefault();
        startNewDrag(type, e);           // à la souris : tout de suite
      } else {
        pending = { type, id: e.pointerId, x: e.clientX, y: e.clientY };
      }
    });
  }

  function startNewDrag(type, e) {
    if (hooks.canDrag && !hooks.canDrag(type)) return;
    const el = game.addElement(type, -500, -500);
    game.selected = el;
    drag.mode = 'new';
    drag.pointerId = e.pointerId;
    drag.el = el;
    drag.offX = 0;
    drag.offY = 0;
    moveDraggedElement(e);
  }

  /* pendant qu'une pièce sort de la palette, le navigateur ne doit pas
     se mettre à la faire défiler (sinon pointercancel la poserait trop
     tôt). Écouteur non passif sur #palette : Safari ignore preventDefault
     sur les écouteurs tactiles passifs par défaut de window et document. */
  document.getElementById('palette').addEventListener('touchmove', (e) => {
    if (drag.mode === 'new') e.preventDefault();
  }, { passive: false });

  /* au doigt : un geste horizontal sort la pièce, un geste vertical
     fait défiler la palette (le navigateur s'en charge, puis envoie
     pointercancel, cf. touch-action: pan-y sur .card) */
  window.addEventListener('pointermove', (e) => {
    if (!pending || e.pointerId !== pending.id) return;
    const dx = e.clientX - pending.x, dy = e.clientY - pending.y;
    if (Math.abs(dx) > DRAG_SLOP && Math.abs(dx) > Math.abs(dy)) {
      const type = pending.type;
      pending = null;
      startNewDrag(type, e);
    } else if (Math.abs(dy) > DRAG_SLOP) {
      pending = null;                    // c'est un défilement
    }
  });

  window.addEventListener('pointercancel', (e) => {
    if (pending && e.pointerId === pending.id) pending = null;
    if (drag.mode && e.pointerId === drag.pointerId) endDrag(null);
  });

  /* ---------------- helpers ---------------- */

  function pointerWorld(e) {
    const rect = canvas.getBoundingClientRect();
    return game.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
  }

  function pointerOnBoard(e) {
    const rect = canvas.getBoundingClientRect();
    return e.clientX >= rect.left && e.clientX <= rect.right &&
           e.clientY >= rect.top && e.clientY <= rect.bottom;
  }

  function clampToWorld(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function moveDraggedElement(e) {
    const p = pointerWorld(e);
    drag.onBoard = pointerOnBoard(e);
    drag.el.x = clampToWorld(p.x - drag.offX, 10, game.worldW - 10);
    drag.el.y = clampToWorld(p.y - drag.offY, 10, game.worldH - 10);
    applySnap(drag.el, e.altKey || !drag.onBoard);   // Alt : sans aimant
    checkPlacement(drag.el);
  }

  /* règles de pose du mode (ex. : cloches trop proches) : la pièce
     passe en rouge tant que l'endroit est interdit */
  function checkPlacement(el) {
    el.invalid = !!(hooks.placementOk && !hooks.placementOk(el));
    game.dragZones = hooks.placementZones ? hooks.placementZones(el) : null;
  }

  function placementRefused(el) {
    el.invalid = false;
    SFX.refuse();
    if (hooks.onPlacementRefused) hooks.onPlacementRefused(el);
  }

  /* ---------------- souris sur le plateau ---------------- */

  /* double-tap tactile = lâcher une bille (l'événement dblclick est
     peu fiable sur iOS) */
  const lastTap = { t: 0, x: 0, y: 0 };
  let lastTouchSpawn = 0;

  canvas.addEventListener('pointerdown', (e) => {
    SFX.ensure();
    if (drag.mode) return;
    const p = pointerWorld(e);

    if (e.pointerType === 'touch') {
      const now = performance.now();
      if (now - lastTap.t < 350 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 40 &&
          !game.hitTestElement(p.x, p.y) && !game.hitTestMarble(p.x, p.y)) {
        if (hooks.onDropRequest) hooks.onDropRequest();
        else game.spawnMarble(p.x, p.y);
        lastTouchSpawn = now;
        lastTap.t = 0;
        return;
      }
      lastTap.t = now;
      lastTap.x = p.x;
      lastTap.y = p.y;
    }

    const marble = game.hitTestMarble(p.x, p.y);
    if (marble) {
      drag.mode = 'marble';
      drag.pointerId = e.pointerId;
      drag.marble = marble;
      marble.held = true;
      if (hooks.onGrabMarble) hooks.onGrabMarble(marble);
      marble.vx = 0; marble.vy = 0;
      drag.lastX = p.x; drag.lastY = p.y;
      drag.lastT = performance.now();
      canvas.classList.add('grabbing');
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    const el = game.hitTestElement(p.x, p.y);
    if (el) {
      game.selected = el;
      drag.mode = 'move';
      drag.pointerId = e.pointerId;
      drag.el = el;
      drag.offX = p.x - el.x;
      drag.offY = p.y - el.y;
      drag.startX = el.x;
      drag.startY = el.y;
      drag.startAngle = el.angle;
      drag.onBoard = true;
      canvas.classList.add('grabbing');
      canvas.setPointerCapture(e.pointerId);
    } else {
      game.selected = null;
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!drag.mode || e.pointerId !== drag.pointerId) return;   // autre doigt : ignoré
    if (drag.mode === 'new' || drag.mode === 'move') {
      moveDraggedElement(e);
    } else if (drag.mode === 'marble') {
      const p = pointerWorld(e);
      const now = performance.now();
      const dt = Math.max(8, now - drag.lastT) / 1000;
      drag.marble.vx = (p.x - drag.lastX) / dt * 0.6;
      drag.marble.vy = (p.y - drag.lastY) / dt * 0.6;
      drag.marble.x = p.x;
      drag.marble.y = p.y;
      drag.lastX = p.x; drag.lastY = p.y;
      drag.lastT = now;
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (pending && e.pointerId === pending.id) pending = null;   // simple toucher
    if (!drag.mode || e.pointerId !== drag.pointerId) return;
    endDrag(e);
  });

  function endDrag(e) {
    const onBoard = e ? pointerOnBoard(e) : drag.onBoard;
    if (drag.mode === 'new' && !onBoard) {
      game.removeElement(drag.el);          // lâché hors du plateau : annulé
    } else if (drag.mode === 'new' && drag.el.invalid) {
      placementRefused(drag.el);
      game.removeElement(drag.el);          // endroit interdit
    } else if (drag.mode === 'new' && hooks.onPlaced && !hooks.onPlaced(drag.el)) {
      game.removeElement(drag.el);          // achat refusé
    } else if (drag.mode === 'move' && drag.el.invalid) {
      placementRefused(drag.el);            // retour à l'emplacement d'origine
      drag.el.x = drag.startX;
      drag.el.y = drag.startY;
      drag.el.angle = drag.startAngle;
    } else if (drag.mode === 'new' || drag.mode === 'move') {
      SFX.click();
      game.edited();
    } else if (drag.mode === 'marble') {
      drag.marble.held = false;
    }
    drag.mode = null;
    drag.pointerId = null;
    drag.el = null;
    drag.marble = null;
    game.snapDrag = null;
    game.snapTarget = null;
    game.dragZones = null;
    canvas.classList.remove('grabbing');
  }

  canvas.addEventListener('dblclick', (e) => {
    if (performance.now() - lastTouchSpawn < 600) return;   // déjà géré en tactile
    const p = pointerWorld(e);
    if (!game.hitTestElement(p.x, p.y)) {
      if (hooks.onDropRequest) hooks.onDropRequest();
      else game.spawnMarble(p.x, p.y);
    }
  });

  canvas.addEventListener('wheel', (e) => {
    if (!game.selected) return;
    e.preventDefault();
    rotateElement(game.selected, (e.deltaY > 0 ? 1 : -1) * 0.06);
  }, { passive: false });

  /* ---------------- clavier ---------------- */

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (document.body.classList.contains('m-titre') || modalOpen()) return;
    const el = game.selected;
    const key = e.key.toLowerCase();

    if (el) {
      if (key === 'r') {
        rotateElement(el, (e.shiftKey ? -1 : 1) * Math.PI / 12);
        e.preventDefault();
      } else if (key === 'f') {
        el.flip = !el.flip;
        game.edited();
        e.preventDefault();
      } else if (key === 'delete' || key === 'backspace') {
        deleteElement(el);
        e.preventDefault();
      } else if (key === 'escape') {
        game.selected = null;
      } else if (key.startsWith('arrow')) {
        const d = e.shiftKey ? 10 : 2;
        const x0 = el.x, y0 = el.y;
        if (key === 'arrowleft') el.x -= d;
        if (key === 'arrowright') el.x += d;
        if (key === 'arrowup') el.y -= d;
        if (key === 'arrowdown') el.y += d;
        if (hooks.placementOk && !hooks.placementOk(el)) {
          el.x = x0;
          el.y = y0;
          placementRefused(el);
        }
        game.edited();
        e.preventDefault();
      }
    }
    if (key === ' ') {
      togglePlay();
      e.preventDefault();
    } else if (key === 'm') {
      setSnap(!snapOn);
    }
  });

  /* ---------------- panneau de sélection flottant ---------------- */

  selpanel.addEventListener('pointerdown', (e) => e.stopPropagation());
  selpanel.addEventListener('click', (e) => {
    const act = e.target.dataset && e.target.dataset.act;
    const el = game.selected;
    if (!act || !el) return;
    if (act === 'rotl') rotateElement(el, -Math.PI / 12);
    if (act === 'rotr') rotateElement(el, Math.PI / 12);
    if (act === 'flip') el.flip = !el.flip;
    if (act === 'del') deleteElement(el);
    game.edited();
    SFX.click();
  });

  function updateSelPanel() {
    const el = game.selected;
    if (!el || drag.mode === 'new' || drag.mode === 'move') {
      selpanel.hidden = true;
      return;
    }
    selpanel.hidden = false;
    const r = (DEFS[el.type].selR || 50) + 16;
    const p = game.worldToScreen(el.x, el.y - r);
    selpanel.style.left = p.x + 'px';
    selpanel.style.top = Math.max(40, p.y) + 'px';
  }

  /* ---------------- barre d'outils ---------------- */

  const btnPlay = document.getElementById('btnPlay');
  function setPlaying(on) {
    game.playing = on;
    btnPlay.textContent = game.playing ? '⏸ Pause' : '▶ Reprendre';
    btnPlay.classList.toggle('accent', !game.playing);
  }
  function togglePlay() { setPlaying(!game.playing); }
  btnPlay.addEventListener('click', () => { SFX.ensure(); togglePlay(); });

  document.getElementById('btnDrop').addEventListener('click', () => {
    SFX.ensure();
    game.dropFromLaunchers();
  });

  document.getElementById('chkAuto').addEventListener('change', (e) => {
    SFX.ensure();
    game.autoDrop = e.target.checked;
    game.autoTimer = 2;                    // première bille immédiate
  });

  document.getElementById('btnClearMarbles').addEventListener('click', () => {
    game.clearMarbles();
  });

  document.getElementById('chkTrails').addEventListener('change', (e) => {
    game.showTrails = e.target.checked;
  });

  document.getElementById('btnClearTrails').addEventListener('click', () => {
    game.clearTrails();
  });

  document.getElementById('btnDemo').addEventListener('click', () => {
    game.load(DEMO_COURSE);
    game.score = 0;
    scoreVal.textContent = '0';
    game.edited();
  });

  document.getElementById('btnClearAll').addEventListener('click', () => {
    if (game.elements.length === 0 ||
        confirm('Vider entièrement le plateau ?')) {
      game.clearElements();
      game.clearMarbles();
    }
  });

  const btnMute = document.getElementById('btnMute');
  btnMute.addEventListener('click', () => {
    SFX.muted = !SFX.muted;
    btnMute.textContent = SFX.muted ? '🔇' : '🔊';
  });

  game.onScore = (score) => {
    scoreVal.textContent = String(score);
  };

  /* remet l'interface à zéro lors d'un changement de mode */
  function resetForMode() {
    if (drag.mode) endDrag(null);
    pending = null;
    game.selected = null;
    setPlaying(true);
    const chkAuto = document.getElementById('chkAuto');
    chkAuto.checked = false;
    game.autoDrop = false;
    scoreVal.textContent = String(game.score);
  }

  return { updateSelPanel, hooks, cardEls, resetForMode, setPlaying };
}

/* =====================================================================
 * Fenêtre modale et message éphémère, partagés par tous les modes.
 * ===================================================================== */

function modalOpen() {
  const m = document.getElementById('modal');
  return m && !m.hidden;
}

/* buttons : [{ label, cls, action }] ; action peut renvoyer false pour
   garder la fenêtre ouverte */
function showModal(title, html, buttons) {
  const modal = document.getElementById('modal');
  modal.querySelector('h3').textContent = title;
  modal.querySelector('.modal-body').innerHTML = html;
  const actions = modal.querySelector('.modal-actions');
  actions.innerHTML = '';
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.className = 'btn ' + (b.cls || '');
    btn.textContent = b.label;
    btn.disabled = !!b.disabled;
    btn.addEventListener('click', () => {
      SFX.ensure();
      if (b.action && b.action() === false) return;
      modal.hidden = true;
    });
    actions.appendChild(btn);
  }
  modal.hidden = false;
}

/* important : le message attend son tour au lieu de remplacer le
   message affiché (haut-faits, contenant plein) */
let toastTimer = null, toastBusyUntil = 0;
const toastQueue = [];
function toast(text, important) {
  const now = performance.now();
  if (important && now < toastBusyUntil) { toastQueue.push(text); return; }
  const t = document.getElementById('toast');
  t.textContent = text;
  t.classList.add('show');
  toastBusyUntil = important ? now + 2600 : 0;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.classList.remove('show');
    toastBusyUntil = 0;
    if (toastQueue.length) setTimeout(() => toast(toastQueue.shift(), true), 250);
  }, 2600);
}
