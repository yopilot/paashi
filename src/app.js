// Pookie — everything she does.
(() => {
  'use strict';

  const api = window.pookie;
  const L = window.LINES;
  const B = window.BRAIN;
  const ST = window.STICKERS;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rand = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const now = () => Date.now();
  const uid = () => Math.random().toString(36).slice(2, 9) + now().toString(36);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const MIN = 60000;
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const girl = $('#girl');
  const dragEl = $('#drag');
  const bodyEl = $('#body');
  const sprite = $('#sprite');
  const hit = $('#hit');
  const shadow = $('#shadow');
  const bubble = $('#bubble');
  const bubbleText = $('#bubble-text');
  const bubbleActions = $('#bubble-actions');
  const menu = $('#menu');
  const panel = $('#panel');
  const fxLayer = $('#fx');

  // ===================================================== data

  const DEFAULTS = {
    version: 2,
    settings: {
      herName: 'Pookie',
      petNames: 'babe, baby, cutie, handsome',
      outfit: 'mix',
      flavour: 'english',
      size: 230,
      flirt: 70,
      temper: 40,
      chatty: '2',
      breaks: { on: true, every: 50 },
      water: { on: true, every: 90 },
      bedtime: { on: true, time: '23:30' },
      meals: {
        breakfast: { on: true, time: '08:30' },
        lunch: { on: true, time: '13:00' },
        snack: { on: false, time: '17:00' },
        dinner: { on: true, time: '20:30' },
      },
      peek: false,
      hotCorner: true,
      autoTuck: 25,
      quiet: { on: false, from: '00:30', to: '08:00' },
      sound: true,
      blips: true,
      volume: 60,
      hotkey: 'Control+Alt+G',
      customLines: '',
    },
    tasks: [],
    notes: [],
    stats: {
      affection: 60, pokes: 0, hugs: 0, kisses: 0, pats: 0, tasksDone: 0, hides: 0,
      rpsYou: 0, rpsHer: 0, firstRun: 0, lastInteract: 0,
    },
    daily: { date: '', meals: {} },
  };

  function merge(def, val) {
    if (Array.isArray(def)) return Array.isArray(val) ? val : def.slice();
    if (def && typeof def === 'object') {
      const out = {};
      for (const k of Object.keys(def)) out[k] = merge(def[k], val ? val[k] : undefined);
      if (val && typeof val === 'object') for (const k of Object.keys(val)) if (!(k in def)) out[k] = val[k];
      return out;
    }
    return val === undefined || val === null || typeof val !== typeof def ? def : val;
  }

  let D = merge(DEFAULTS, null);
  const S = () => D.settings;
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => api.save(D), 300);
  }

  // ===================================================== runtime state

  const R = {
    pos: 'peek',
    outfit: 'casual',
    expr: 'content',
    src: '',
    panel: null,
    annoy: 0,
    angryUntil: 0,
    fakeSulkUntil: 0,
    sorryTries: 0,
    chocolateAt: 0,
    lastPoke: 0,
    pokeStreak: 0,
    lastClickAt: 0,
    clickTimer: null,
    lastInteract: now(),
    overHer: false,
    overMenu: false,
    dragging: false,
    drag: null,
    sticky: false,
    stickySince: 0,
    nudges: 0,
    onIgnore: null,
    speakUntil: 0,
    actUntil: 0,
    nextIdleAct: 0,
    queue: [],
    dnd: 0,
    hiddenByUser: false,
    lastOutfitChange: 0,
    lastPatAt: 0,
    pat: null,
    lastPeekFx: 0,
    prevIdle: 0,
    lastReturn: 0,
    awayAt: 0,
    work: { start: null, lastPrompt: 0, snoozeMin: 10 },
    breakAsked: false,
    breakSnoozes: 0,
    lastWater: now(),
    bedAsked: 0,
    bedSnoozeUntil: 0,
    lastSpontaneous: now(),
    lastFakeAngry: 0,
    noteColor: 0,
  };

  // ===================================================== time helpers

  const toMin = (hhmm) => {
    const [h, m] = String(hhmm || '0:0').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const nowMin = () => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  };
  const inWindow = (from, to, n = nowMin()) => (from <= to ? n >= from && n < to : n >= from || n < to);
  const isQuiet = () => S().quiet.on && inWindow(toMin(S().quiet.from), toMin(S().quiet.to));
  const isLate = () => S().bedtime.on && inWindow(toMin(S().bedtime.time), 5 * 60);
  const isDnd = () => now() < R.dnd;
  const isAngry = () => now() < R.angryUntil;
  const isSulky = () => R.fakeSulkUntil > now() || R.annoy >= 35;

  function ago(ts) {
    const s = (now() - ts) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return new Date(ts).toLocaleDateString([], { month: 'short', day: 'numeric' });
  }

  // ===================================================== words

  function you() {
    const list = String(S().petNames || '').split(',').map((s) => s.trim()).filter(Boolean);
    return list.length ? rand(list) : 'babe';
  }

  function fill(t, vars = {}) {
    return String(t).replace(/\{(\w+)\}/g, (_, k) => {
      if (k === 'you') return you();
      if (k === 'me') return S().herName || 'Pookie';
      return vars[k] ?? '';
    });
  }

  const lastLine = {};
  function pick(cat) {
    let p = (L.en[cat] || []).slice();
    if (S().flavour === 'hinglish' && L.hi[cat]) p = p.concat(L.hi[cat], L.hi[cat]);
    if (!p.length) return '';
    let line = rand(p);
    for (let i = 0; i < 6 && p.length > 1 && line === lastLine[cat]; i++) line = rand(p);
    lastLine[cat] = line;
    return line;
  }

  const customLines = () => String(S().customLines || '').split('\n').map((s) => s.trim()).filter(Boolean);

  function weighted(opts) {
    const total = opts.reduce((a, [, w]) => a + Math.max(0, w), 0);
    let r = Math.random() * total;
    for (const [k, w] of opts) {
      r -= Math.max(0, w);
      if (r <= 0) return k;
    }
    return opts[0][0];
  }

  // ===================================================== sound (tiny synth, no files)

  const SFX = (() => {
    let ctx = null;
    const ac = () => ctx || (ctx = new AudioContext());
    function tone(f1, f2, dur, type = 'sine', vol = 0.15, delay = 0) {
      if (!S().sound || S().volume <= 0) return;
      try {
        const c = ac();
        const t = c.currentTime + delay;
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f1, t);
        o.frequency.exponentialRampToValueAtTime(f2, t + dur);
        const v = Math.max(0.0002, vol * (S().volume / 100));
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(v, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(c.destination);
        o.start(t);
        o.stop(t + dur + 0.03);
      } catch { /* audio not ready */ }
    }
    return {
      pop: () => tone(520, 900, 0.09, 'sine', 0.2),
      boop: () => { tone(900, 1500, 0.07, 'sine', 0.16); tone(1200, 1700, 0.06, 'sine', 0.1, 0.08); },
      chime: () => { tone(1319, 1319, 0.4, 'triangle', 0.2); tone(1976, 1976, 0.55, 'triangle', 0.15, 0.15); },
      kiss: () => { tone(1600, 700, 0.12, 'sine', 0.18); tone(1400, 650, 0.1, 'sine', 0.12, 0.14); },
      hmph: () => { tone(260, 150, 0.2, 'square', 0.05); tone(200, 120, 0.22, 'square', 0.04, 0.16); },
      slide: () => tone(300, 760, 0.2, 'triangle', 0.1),
      tuck: () => tone(700, 280, 0.2, 'triangle', 0.08),
      boing: () => { tone(160, 520, 0.12, 'sine', 0.22); tone(520, 240, 0.2, 'sine', 0.12, 0.1); },
      blip: (i) => { if (S().blips) tone(640 + (i % 5) * 55, 700 + (i % 5) * 55, 0.035, 'square', 0.022); },
      tune: () => [659, 784, 880, 1047, 880, 784, 988, 1047].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.12, i * 0.2)),
    };
  })();

  // ===================================================== looks

  const EXPR_FX = {
    love: 'hearts', kiss: 'hearts', angry: 'anger', laugh: 'sparkle', sleepy: 'zzz', sleep: 'zzz',
    surprised: 'sweat', cry: 'tears', shy: 'blush', sulk: 'steam',
  };

  function baseExpr() {
    if (isAngry()) return 'angry';
    if (isSulky()) return 'sulk';
    if (isLate()) return 'sleepy';
    return D.stats.affection >= 80 ? 'happy' : 'content';
  }

  function setExpr(expr, hold = 0) {
    clearTimeout(R.exprTimer);
    if (expr) {
      const src = ST.src(R.outfit, expr);
      if (src !== R.src) {
        R.src = src;
        sprite.src = src;
        sprite.classList.remove('swap');
        void sprite.offsetWidth;
        sprite.classList.add('swap');
      }
      R.expr = expr;
    }
    if (hold) R.exprTimer = setTimeout(() => setExpr(baseExpr()), hold);
  }

  function updateMood() {
    const m = [];
    if (isAngry()) m.push('angry', 'turned');
    else if (isSulky()) m.push('sulky');
    else if (isLate()) m.push('sleepy');
    else if (D.stats.affection >= 75) m.push('happy');
    if (!isAngry() && R.fakeSulkUntil > now()) m.push('turned');
    const v = m.join(' ');
    if (girl.dataset.mood !== v) girl.dataset.mood = v;
  }

  const ACT_MS = {
    squish: 420, hop: 560, bounce: 860, shake: 480, stomp: 560, wiggle: 640, tremble: 700, nod: 640,
    sway: 1400, lean: 1000, hug: 1000, nuzzle: 760, spin: 1100, twirl: 760, dance: 4000, lookL: 1400,
    lookR: 1400, stretch: 1300, walk: 700, peekpop: 600, dizzy: 1600,
  };

  function act(name) {
    if (!name || !ACT_MS[name] || R.dragging) return;
    clearTimeout(R.actTimer);
    bodyEl.className = '';
    void bodyEl.offsetWidth;
    bodyEl.className = 'act-' + name;
    R.actUntil = now() + ACT_MS[name];
    R.actTimer = setTimeout(() => { bodyEl.className = ''; }, ACT_MS[name] + 30);
  }

  const FX = {
    hearts: ['💕', '💗', '💖', '💞', '❤️'],
    anger: ['💢'],
    sparkle: ['✨', '⭐', '✨'],
    zzz: ['z', 'Z', 'z', '💤'],
    music: ['♪', '♫', '🎵', '🎶'],
    sweat: ['💦'],
    tears: ['💧'],
    stars: ['⭐', '💫', '✨'],
    steam: ['💨'],
    food: ['🍫', '🍬', '🍫'],
    blush: ['🌸', '💗'],
    eyes: ['👀'],
  };

  function headPoint() {
    const r = hit.getBoundingClientRect();
    return { x: r.left + r.width * 0.55, y: r.top + r.height * 0.14 };
  }

  function fx(kind, n = 6, opts = {}) {
    const glyphs = FX[kind];
    if (!glyphs || R.pos === 'hidden') return;
    const { x, y } = headPoint();
    const count = reduceMotion() ? Math.min(n, 2) : n;
    for (let i = 0; i < count; i++) {
      const s = document.createElement('span');
      s.className = 'p';
      s.textContent = rand(glyphs);
      let dx = (Math.random() - 0.35) * (opts.spread ?? 100);
      let dy = -(50 + Math.random() * 90);
      if (kind === 'anger') { dx = 25 + Math.random() * 35; dy = -15 - Math.random() * 25; }
      if (kind === 'sweat' || kind === 'tears') { dx = (Math.random() - 0.5) * 70; dy = 25 + Math.random() * 35; }
      if (kind === 'steam') { dx = (Math.random() < 0.5 ? -1 : 1) * (45 + Math.random() * 30); dy = -15 - Math.random() * 25; }
      if (kind === 'zzz') { dx = 30 + Math.random() * 40; dy = -60 - Math.random() * 50; }
      s.style.left = x + (Math.random() - 0.5) * 50 + 'px';
      s.style.top = y + (Math.random() - 0.5) * 30 + 'px';
      s.style.setProperty('--dx', dx + 'px');
      s.style.setProperty('--dy', dy + 'px');
      s.style.setProperty('--r', (Math.random() - 0.5) * 70 + 'deg');
      s.style.setProperty('--fs', (opts.size || 15 + Math.random() * 13) + 'px');
      s.style.setProperty('--dur', 1200 + Math.random() * 900 + 'ms');
      s.style.animationDelay = i * (opts.stagger ?? 75) + 'ms';
      s.addEventListener('animationend', () => s.remove());
      fxLayer.appendChild(s);
    }
  }

  // ===================================================== where she is

  function setPos(p) {
    R.pos = p;
    girl.dataset.pos = p;
    girl.classList.remove('peek-more');
    document.body.classList.toggle('is-out', p === 'out');
    if (p !== 'out') hideMenu(true);
  }

  function comeOut() {
    if (R.hiddenByUser) return false;
    if (R.pos === 'out') return true;
    if (S().outfit === 'mix' && now() - R.lastOutfitChange > 10 * MIN) {
      R.outfit = rand(ST.list.filter((o) => o !== R.outfit));
      R.lastOutfitChange = now();
    }
    setPos('out');
    setExpr(baseExpr());
    SFX.slide();
    R.lastInteract = now();
    R.nextIdleAct = now() + 4000;
    updateMood();
    return true;
  }

  function tuck() {
    if (R.dragging) return;
    dropBubbles();
    closePanel();
    hideMenu(true);
    setPos(S().peek ? 'peek' : 'hidden');
    R.tuckedAt = now();
    SFX.tuck();
    setTimeout(() => setExpr(baseExpr()), 300);
  }

  // Mouse touched the bottom-left corner of the screen.
  function wakeFromCorner() {
    if (R.pos === 'out') {
      if (now() > R.actUntil) act('wiggle');
      return;
    }
    const slept = now() - (R.tuckedAt || 0) > 15 * MIN;
    if (!comeOut()) return;
    speak(slept && !isAngry() ? 'wake.up' : isAngry() ? 'angry.refuse' : 'corner');
    setTimeout(showMenu, 650);
  }

  // The Hide button: say bye (with a hint about the corner the first few times), then slip away.
  function hideNow() {
    hideMenu(true);
    D.stats.hides = (D.stats.hides || 0) + 1;
    save();
    if (D.stats.hides <= 3 && S().hotCorner) {
      say('Hiding now! When you miss me, just move your mouse into this corner 🫣', { expr: 'shy', act: 'wiggle', ms: 3200 });
      setTimeout(tuck, 3200);
    } else {
      speak('tuck', {}, { ms: 1500 });
      setTimeout(tuck, 1500);
    }
  }

  // Static geometry (ignores in-flight animations) so bubbles and menus land in the right spot.
  function home() {
    const size = S().size;
    const left = 14;
    const top = innerHeight - 8 - size;
    return { left, top, size, cx: left + size * 0.5, headTop: top + size * 0.06 };
  }

  // ===================================================== speech bubble

  const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

  function placeBubble() {
    let x;
    let top;
    if (R.dragging || R.returning) {
      const h = dragEl.getBoundingClientRect();
      x = h.left + h.width * 0.5;
      top = h.top + h.height * 0.06;
    } else {
      const h = home();
      x = h.cx;
      top = h.headTop;
    }
    const panelOpen = !!R.panel;
    const panelLeft = home().left + S().size + 18;
    bubble.style.maxWidth = panelOpen ? Math.max(170, panelLeft - 16) + 'px' : '';
    const bw = bubble.offsetWidth;
    const bh = bubble.offsetHeight;
    let left = panelOpen ? 8 : x - 34;
    left = clamp(left, 8, innerWidth - bw - 8);
    const bottom = clamp(innerHeight - top + 14, 8, innerHeight - bh - 8);
    bubble.style.left = left + 'px';
    bubble.style.bottom = bottom + 'px';
    bubble.style.setProperty('--tail', clamp(x - left - 12, 12, bw - 34) + 'px');
  }

  function typeText(text) {
    clearInterval(R.typeTimer);
    const parts = [...seg.segment(text)].map((s) => s.segment);
    if (reduceMotion() || parts.length > 160) {
      bubbleText.textContent = text;
      return;
    }
    let i = 0;
    bubbleText.textContent = '';
    R.typeTimer = setInterval(() => {
      i++;
      bubbleText.textContent = parts.slice(0, i).join('');
      if (i % 2 === 0 && /\S/.test(parts[i - 1])) SFX.blip(i);
      if (i >= parts.length) clearInterval(R.typeTimer);
    }, 22);
  }

  function say(text, o = {}) {
    if (!text) return '';
    if (R.hiddenByUser) return text;
    // A quick reply shouldn't wipe out a reminder that's waiting for an answer: park it and bring it back after.
    if (!o.restoring) {
      if (o.sticky) {
        // a new question replaces an older one; the older one gets snoozed rather than lost
        const old = [R.sticky && R.current ? R.current.o.onIgnore : null, R.stash?.o.onIgnore].filter(Boolean);
        R.stash = null;
        old.forEach((f) => f());
      } else if (R.sticky && R.current) {
        R.stash = R.current;
      }
    }
    R.current = o.sticky ? { text, o } : null;
    comeOut();
    if (o.expr) setExpr(o.expr, o.sticky ? 0 : (o.hold || 4200));
    if (o.act) act(o.act);
    if (o.fx !== false) {
      const k = o.fx || EXPR_FX[o.expr];
      if (k) fx(k, o.fxN || (['sweat', 'tears', 'anger', 'steam'].includes(k) ? 3 : 6));
    }
    bubble.classList.toggle('angry', !!o.angry || o.expr === 'angry');
    bubbleActions.innerHTML = '';
    for (const b of o.buttons || []) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = b.label;
      if (b.cls) el.className = b.cls;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        R.lastInteract = now();
        hideBubble(true);
        if (b.fn) b.fn();
      });
      bubbleActions.appendChild(el);
    }
    // measure the full text first so the bubble doesn't jump while typing
    bubble.style.width = '';
    bubbleText.textContent = text;
    placeBubble();
    bubble.style.width = bubble.offsetWidth + 6 + 'px';
    placeBubble();
    bubble.classList.add('show');
    if (o.restoring) {
      clearInterval(R.typeTimer);
      bubbleText.textContent = text;
    } else {
      typeText(text);
    }

    R.sticky = !!o.sticky;
    clearTimeout(R.bubbleTimer);
    const ms = o.ms || 2600 + [...seg.segment(text)].length * 55;
    R.speakUntil = now() + (o.sticky ? 0 : ms);
    if (o.sticky) {
      if (!o.restoring) {
        R.stickySince = now();
        R.nudges = 0;
      }
      R.onIgnore = o.onIgnore || null;
    } else {
      R.bubbleTimer = setTimeout(() => hideBubble(), ms);
    }
    return text;
  }

  function hideBubble(force) {
    if (R.sticky && !force) return;
    clearTimeout(R.bubbleTimer);
    clearInterval(R.typeTimer);
    const wasSticky = R.sticky;
    R.sticky = false;
    R.onIgnore = null;
    R.current = null;
    R.speakUntil = 0;
    if (!wasSticky && R.stash) {
      const s = R.stash;
      R.stash = null;
      setTimeout(() => {
        if (!R.sticky) say(s.text, { ...s.o, act: null, fx: false, restoring: true });
      }, 250);
      return;
    }
    bubble.classList.remove('show');
    setTimeout(runQueue, 400);
  }

  // Dismiss whatever she's holding up; reminders that were never answered get snoozed instead of lost.
  function dropBubbles() {
    const pending = [R.sticky ? R.onIgnore : null, R.stash?.o.onIgnore].filter(Boolean);
    R.stash = null;
    hideBubble(true);
    bubble.classList.remove('show');
    pending.forEach((f) => f());
  }

  function speak(cat, vars = {}, o = {}) {
    const meta = L.META[cat] || {};
    return say(fill(pick(cat), vars), { expr: meta.expr, act: meta.act, ...o });
  }

  function alertWhenFree(fn) {
    if (R.sticky || R.stash || R.dragging) R.queue.push(fn);
    else fn();
  }

  function runQueue() {
    if (R.sticky || R.stash || R.dragging || !R.queue.length) return;
    R.queue.shift()();
  }

  function undoable(label, restore) {
    say(label, { expr: 'think', fx: false, ms: 5000, buttons: [{ label: 'Undo', cls: 'primary', fn: restore }] });
  }

  // ===================================================== mood engine

  const temperMul = () => 0.35 + (S().temper / 100) * 1.3;

  function love(n) {
    D.stats.affection = clamp(D.stats.affection + n, 0, 100);
    D.stats.lastInteract = now();
    save();
    if (R.panel === 'play') renderPlay();
    updateMood();
  }

  function getAngry() {
    R.angryUntil = now() + 40000 + S().temper * 800;
    R.sorryTries = 0;
    R.fakeSulkUntil = 0;
    love(-4);
    updateMood();
    setExpr('angry');
    SFX.hmph();
    fx('anger', 3);
  }

  function addAnnoy(n) {
    if (isAngry()) {
      R.angryUntil += n * 300;
      return false;
    }
    R.annoy = clamp(R.annoy + n * temperMul(), 0, 100);
    if (R.annoy >= 70) {
      getAngry();
      return true;
    }
    updateMood();
    return false;
  }

  function calmDown() {
    R.angryUntil = 0;
    R.annoy = 0;
    R.fakeSulkUntil = 0;
    updateMood();
  }

  // Ends a sulk (not real anger). Returns true if she was sulking.
  function soothe(silent) {
    if (!isAngry() && isSulky()) {
      R.fakeSulkUntil = 0;
      R.annoy = 0;
      updateMood();
      if (!silent) speak('sorry.accept');
      return true;
    }
    return false;
  }

  function moodLabel() {
    if (isAngry()) return 'Angry at you 💢';
    if (isSulky()) return 'Grumpy 😒';
    if (isLate()) return 'Sleepy 😴';
    const a = D.stats.affection;
    if (a >= 90) return 'Head over heels 😍';
    if (a >= 70) return 'Happy 😊';
    if (a >= 45) return 'Okay-ish 🙂';
    if (a >= 25) return 'Feeling ignored 🥺';
    return 'Lonely 😢';
  }

  // ===================================================== playing with her

  function poke(zone) {
    D.stats.pokes++;
    save();
    if (isAngry()) {
      addAnnoy(4);
      speak('angry.refuse');
      return;
    }
    const quick = now() - R.lastPoke < 2500;
    R.lastPoke = now();
    R.pokeStreak = quick ? R.pokeStreak + 1 : 1;
    if (addAnnoy(quick ? 7 : 2)) {
      speak('poke.angry');
      return;
    }
    if (R.pokeStreak === 8) {
      act('spin');
      setTimeout(() => act('dizzy'), 1100);
      speak('dizzy', {}, { act: null, fx: 'stars' });
      return;
    }
    if (R.annoy >= 45) speak('poke.annoyed');
    else if (R.annoy >= 22 || R.pokeStreak >= 4) speak('poke.more');
    else if (zone === 'head') speak('boop', {}, { fx: 'blush' });
    else speak(Math.random() < 0.5 ? 'tickle' : 'poke.light');
  }

  function doHug() {
    D.stats.hugs++;
    R.lastInteract = now();
    if (isAngry()) {
      if (R.annoy < 80 && Math.random() < 0.45) {
        calmDown();
        love(2);
        return speak('sorry.accept', {}, { fx: 'hearts', fxN: 8 });
      }
      return speak('angry.refuse');
    }
    soothe(true);
    love(3);
    SFX.boop();
    return speak('hug', {}, { fx: 'hearts', fxN: 9 });
  }

  function doKiss() {
    D.stats.kisses++;
    if (isAngry()) return speak('angry.refuse');
    soothe(true);
    love(2);
    SFX.kiss();
    return speak('kiss', {}, { fxN: 8 });
  }

  function doCompliment() {
    if (isAngry()) {
      R.angryUntil -= 10000;
      return speak('pat.angry');
    }
    soothe(true);
    love(2);
    return speak('compliment', {}, { fx: 'blush' });
  }

  function doTease() {
    love(-3);
    if (addAnnoy(38) || isAngry()) return speak('poke.angry');
    return speak('tease');
  }

  function doChocolate() {
    R.chocolateAt = now();
    love(4);
    if (isAngry()) {
      R.angryUntil -= 20000;
      return say('...is that chocolate? 🍫 Hmph. Fine. Now say sorry.', { expr: 'sulk', act: 'nuzzle', fx: 'food' });
    }
    soothe(true);
    return speak('chocolate', {}, { fx: 'food', fxN: 5 });
  }

  function doSorry() {
    if (isAngry()) {
      const chance = 0.3 + (now() - R.chocolateAt < 10 * MIN ? 0.45 : 0) + (D.stats.affection / 100) * 0.25 + R.sorryTries * 0.2;
      if (Math.random() < chance) {
        R.sorryTries = 0;
        calmDown();
        love(2);
        return speak('sorry.accept', {}, { fx: 'hearts', fxN: 8 });
      }
      R.sorryTries++;
      return speak('sorry.reject');
    }
    if (soothe(true)) return speak('sorry.accept');
    return speak('sorry.none');
  }

  function doDance() {
    if (isAngry()) return speak('angry.refuse');
    const text = speak('dance', {}, { ms: 4200, fx: 'music' });
    SFX.tune();
    const seq = ['happy', 'laugh', 'wave', 'kiss', 'happy', 'point'];
    let i = 0;
    const iv = setInterval(() => {
      setExpr(seq[i++ % seq.length]);
      fx('music', 2);
      if (i >= 6) {
        clearInterval(iv);
        setExpr(baseExpr());
      }
    }, 650);
    love(1);
    return text;
  }

  function changeOutfit() {
    const list = ST.list;
    const next = list[(list.indexOf(R.outfit) + 1) % list.length];
    comeOut();
    act('twirl');
    setTimeout(() => {
      R.outfit = next;
      R.lastOutfitChange = now();
      setExpr('wave', 4000);
      fx('sparkle', 6);
    }, 380);
    if (S().outfit !== 'mix') {
      S().outfit = next;
      save();
      syncSettingsUI();
    }
    return speak('outfit', {}, { act: null, expr: null, fx: false });
  }

  function startRps() {
    if (isAngry()) return speak('angry.refuse');
    const choose = (yours) => {
      const hers = rand(['✊', '✋', '✌️']);
      const beats = { '✊': '✌️', '✋': '✊', '✌️': '✋' };
      let cat = 'rps.draw';
      if (beats[hers] === yours) { cat = 'rps.win'; D.stats.rpsHer++; }
      else if (hers !== yours) { cat = 'rps.lose'; D.stats.rpsYou++; addAnnoy(4); }
      save();
      const meta = L.META[cat];
      say(`${yours}  vs  ${hers}\n${fill(pick(cat))}`, {
        expr: meta.expr, act: meta.act, ms: 6000, fx: cat === 'rps.win' ? 'sparkle' : undefined,
        buttons: [{ label: 'Again!', cls: 'primary', fn: startRps }],
      });
      if (R.panel === 'play') renderPlay();
    };
    const meta = L.META['rps.start'];
    return say(fill(pick('rps.start')), {
      expr: meta.expr, act: meta.act, sticky: true,
      buttons: ['✊', '✋', '✌️'].map((s) => ({ label: s, cls: 'big', fn: () => choose(s) })).concat([{ label: 'Stop', fn: () => {} }]),
    });
  }

  function surprise() {
    const f = rand([doDance, startRps, changeOutfit, () => speak('idle.flirt'), () => speak('chat.joke'), () => speak('surprise')]);
    return f();
  }

  // ---------- pointer: poke, pat, hug, drag

  let down = null;

  function onClick(e) {
    const t = now();
    if (t - R.lastClickAt < 320) {
      R.lastClickAt = 0;
      clearTimeout(R.clickTimer);
      act('hug');
      doHug();
      return;
    }
    R.lastClickAt = t;
    act('squish');
    SFX.pop();
    const r = hit.getBoundingClientRect();
    const zone = (e.clientY - r.top) / r.height < 0.4 ? 'head' : 'body';
    R.clickTimer = setTimeout(() => poke(zone), 260);
  }

  function detectPat(e) {
    if (R.pos !== 'out' || R.dragging) return;
    const r = hit.getBoundingClientRect();
    if ((e.clientY - r.top) / r.height > 0.42) {
      R.pat = null;
      return;
    }
    const p = R.pat || (R.pat = { x: e.clientX, dir: 0, flips: 0, t0: now() });
    if (now() - p.t0 > 1600) {
      p.t0 = now();
      p.flips = 0;
    }
    const dx = e.clientX - p.x;
    if (Math.abs(dx) < 6) return;
    const dir = Math.sign(dx);
    if (p.dir && dir !== p.dir) p.flips++;
    p.dir = dir;
    p.x = e.clientX;
    if (p.flips >= 4 && now() - R.lastPatAt > 1800) {
      R.lastPatAt = now();
      p.flips = 0;
      p.t0 = now();
      onPat();
    }
  }

  function onPat() {
    D.stats.pats++;
    R.lastInteract = now();
    if (isAngry()) {
      R.angryUntil -= 12000;
      R.annoy = Math.max(0, R.annoy - 10);
      speak('pat.angry', {}, { fx: 'blush', fxN: 2 });
      return;
    }
    if (soothe(true)) {
      speak('sorry.accept');
      return;
    }
    R.annoy = Math.max(0, R.annoy - 15);
    love(1);
    SFX.boop();
    speak('pat', {}, { fx: 'hearts', fxN: 4 });
  }

  const animate = (el, frames, opts) => el.animate(frames, opts).finished.catch(() => {});

  function startDrag(e) {
    dragEl.getAnimations().forEach((a) => a.cancel());
    R.returning = false;
    R.dragging = true;
    clearTimeout(R.clickTimer);
    clearTimeout(R.actTimer);
    bodyEl.className = '';
    girl.classList.add('dragging');
    hideMenu(true);
    R.drag = { x0: down.x, y0: down.y, dx: 0, dy: 0, vx: 0, angle: 0, lastX: e.clientX, lastT: now() };
    setExpr('surprised');
    if (isAngry()) {
      addAnnoy(5);
      speak('angry.refuse', {}, { act: null, hold: 60000, fx: false });
    } else {
      speak('drag.start', {}, { act: null, ms: 1800, hold: 60000, fx: false });
    }
    const loop = () => {
      const d = R.drag;
      if (!R.dragging || !d) return;
      d.vx *= 0.86;
      const target = clamp(-d.vx * 2.4, -40, 40);
      d.angle += (target - d.angle) * 0.18;
      dragEl.style.transform = `translate(${d.dx}px, ${d.dy}px) rotate(${d.angle}deg)`;
      shadow.style.transform = `translateX(${d.dx}px) scale(${1 - Math.min(0.65, -d.dy / 380)})`;
      if (bubble.classList.contains('show')) placeBubble();
      R.dragRaf = requestAnimationFrame(loop);
    };
    R.dragRaf = requestAnimationFrame(loop);
  }

  function moveDrag(e) {
    const d = R.drag;
    const h = home();
    d.dx = clamp(e.clientX - d.x0, -h.left - h.size * 0.3, innerWidth - h.left - h.size * 0.7);
    d.dy = clamp(e.clientY - d.y0, -h.top - h.size * 0.1, 0);
    const dt = Math.max(1, now() - d.lastT);
    const v = ((e.clientX - d.lastX) / dt) * 16;
    d.vx = d.vx * 0.6 + v * 0.4;
    d.lastX = e.clientX;
    d.lastT = now();
  }

  async function endDrag() {
    const d = R.drag;
    cancelAnimationFrame(R.dragRaf);
    R.dragging = false;
    R.returning = true;
    girl.classList.remove('dragging');
    const follow = () => {
      if (!R.returning) return;
      if (bubble.classList.contains('show')) placeBubble();
      R.followRaf = requestAnimationFrame(follow);
    };
    R.followRaf = requestAnimationFrame(follow);
    const fallH = -d.dy;
    const thrown = Math.abs(d.vx) > 20;
    const from = `translate(${d.dx}px, ${d.dy}px) rotate(${d.angle}deg)`;
    const ground = `translate(${d.dx}px, 0px) rotate(0deg)`;
    const dur = fallH > 4 ? Math.min(650, 140 + Math.sqrt(fallH) * 26) : 120;
    shadow.style.transition = `transform ${dur}ms ease-in`;
    shadow.style.transform = `translateX(${d.dx}px) scale(1)`;
    await animate(dragEl, [{ transform: from }, { transform: ground }], { duration: dur, easing: 'cubic-bezier(.5,0,1,.6)', fill: 'forwards' });
    if (R.dragging) return;
    dragEl.style.transform = ground;
    dragEl.getAnimations().forEach((a) => a.cancel());
    SFX.boing();
    if (thrown) {
      act('spin');
      addAnnoy(8);
      speak('dizzy', {}, { act: null, fx: 'stars' });
      await wait(1150);
      act('dizzy');
      await wait(600);
    } else {
      act('squish');
      if (isAngry()) speak('angry.refuse', {}, { act: null });
      else if (fallH > 140) { addAnnoy(5); speak('drag.drop', {}, { act: null, fx: 'sweat' }); }
      else speak('drag.fun', {}, { act: null });
      await wait(500);
    }
    // walk back home
    if (Math.abs(d.dx) > 3 && !R.dragging) {
      const ms = clamp(Math.abs(d.dx) * 3.2, 420, 1400);
      const steps = setInterval(() => act('walk'), 700);
      act('walk');
      shadow.style.transition = `transform ${ms}ms ease-in-out`;
      shadow.style.transform = '';
      await animate(dragEl, [{ transform: ground }, { transform: 'translate(0px, 0px) rotate(0deg)' }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
      clearInterval(steps);
    }
    if (!R.dragging) {
      dragEl.style.transform = '';
      dragEl.getAnimations().forEach((a) => a.cancel());
      shadow.style.transition = '';
      shadow.style.transform = '';
      R.drag = null;
      R.returning = false;
      cancelAnimationFrame(R.followRaf);
      if (bubble.classList.contains('show')) placeBubble();
      runQueue();
    }
  }

  hit.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    R.lastInteract = now();
    if (R.pos !== 'out') {
      comeOut();
      speak('summon');
      setTimeout(showMenu, 650);
      return;
    }
    down = { x: e.clientX, y: e.clientY };
    hit.setPointerCapture(e.pointerId);
  });

  hit.addEventListener('pointermove', (e) => {
    R.lastInteract = now();
    if (down) {
      if (!R.dragging && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) startDrag(e);
      if (R.dragging) moveDrag(e);
      return;
    }
    detectPat(e);
  });

  const release = (e, cancelled) => {
    if (!down) return;
    try { hit.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    if (R.dragging) endDrag();
    else if (!cancelled) onClick(e);
    down = null;
  };
  hit.addEventListener('pointerup', (e) => release(e, false));
  hit.addEventListener('pointercancel', (e) => release(e, true));

  hit.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (R.pos !== 'out') return;
    if (menu.classList.contains('open')) hideMenu(true);
    else showMenu();
  });

  hit.addEventListener('pointerenter', () => {
    R.overHer = true;
    if (R.pos === 'out') showMenu();
    else if (R.pos === 'peek') {
      girl.classList.add('peek-more');
      if (now() - R.lastPeekFx > 8000) {
        R.lastPeekFx = now();
        setTimeout(() => fx(rand(['eyes', 'blush', 'hearts']), 2), 200);
      }
    }
  });

  hit.addEventListener('pointerleave', () => {
    R.overHer = false;
    R.pat = null;
    girl.classList.remove('peek-more');
    scheduleHideMenu();
  });

  // ===================================================== arc menu

  // A little arched row of sticker buttons at her side, clear of the speech bubble above her head.
  function layoutMenu() {
    const h = home();
    const items = $$('.arc', menu);
    const n = items.length;
    const x0 = h.left + h.size * 0.86;
    const y0 = h.top + h.size * 0.5;
    items.forEach((el, i) => {
      const t = i / (n - 1);
      const x = x0 + i * 56;
      const y = y0 - Math.sin(t * Math.PI) * 24 + t * 10;
      el.style.left = clamp(x - 23, 4, innerWidth - 50) + 'px';
      el.style.top = clamp(y - 23, 4, innerHeight - 74) + 'px';
      el.style.setProperty('--i', i);
    });
  }

  function showMenu() {
    if (R.pos !== 'out' || R.panel || R.dragging) return;
    clearTimeout(R.menuTimer);
    layoutMenu();
    menu.classList.add('open');
  }

  function hideMenu(immediate) {
    clearTimeout(R.menuTimer);
    if (immediate) menu.classList.remove('open');
    else scheduleHideMenu();
  }

  function scheduleHideMenu() {
    clearTimeout(R.menuTimer);
    R.menuTimer = setTimeout(() => {
      if (!R.overHer && !R.overMenu) menu.classList.remove('open');
    }, 1400);
  }

  $$('.arc', menu).forEach((b) => {
    b.addEventListener('pointerenter', () => { R.overMenu = true; clearTimeout(R.menuTimer); });
    b.addEventListener('pointerleave', () => { R.overMenu = false; scheduleHideMenu(); });
    b.addEventListener('click', () => {
      R.lastInteract = now();
      if (b.dataset.open) openPanel(b.dataset.open);
      else if (b.dataset.action === 'tuck') hideNow();
    });
  });

  // ===================================================== panel

  const RENDER = {
    talk: () => setTimeout(() => $('#chat-input').focus(), 60),
    tasks: () => { renderTasks(); setTimeout(() => $('#task-text').focus(), 60); },
    notes: renderNotes,
    play: renderPlay,
    settings: syncSettingsUI,
  };

  function openPanel(view) {
    if (R.hiddenByUser) return;
    comeOut();
    const wasOpen = !!R.panel;
    R.panel = view;
    panel.hidden = false;
    panel.dataset.view = view;
    $$('[role="tab"]', panel).forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === view)));
    hideMenu(true);
    if (!wasOpen) api.focus();
    RENDER[view]?.();
    if (bubble.classList.contains('show')) placeBubble();
  }

  function closePanel() {
    if (!R.panel) return;
    R.panel = null;
    panel.hidden = true;
    const before = D.notes.length;
    D.notes = D.notes.filter((n) => n.text.trim());
    if (D.notes.length !== before) save();
    R.lastInteract = now();
    if (bubble.classList.contains('show')) placeBubble();
  }

  $$('[role="tab"]', panel).forEach((t) => t.addEventListener('click', () => openPanel(t.dataset.tab)));
  panel.addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]');
    if (!a) return;
    if (a.dataset.action === 'close') closePanel();
    if (a.dataset.action === 'data') api.openDataFolder();
    if (a.dataset.action === 'quit') api.quit();
  });
  panel.addEventListener('input', () => { R.lastInteract = now(); });

  // ---------- talk

  function logChat(who, text) {
    const log = $('#chat-log');
    const li = document.createElement('li');
    li.className = who;
    li.textContent = text;
    log.appendChild(li);
    while (log.children.length > 40) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  function tasksSummary() {
    const pending = D.tasks.filter((t) => !t.done).sort((a, b) => (a.due || Infinity) - (b.due || Infinity));
    if (!pending.length) return speak('chat.tasks.none');
    const next = pending[0];
    const n = pending.length;
    return say(`You have ${n} thing${n > 1 ? 's' : ''} on your list.\nNext: ${next.text}${next.due ? ` (${B.dueChip(next.due)})` : ''}`, {
      expr: 'point', act: 'nod', ms: 7000,
      buttons: [{ label: 'Open tasks', cls: 'primary', fn: () => openPanel('tasks') }],
    });
  }

  function handleChat(text) {
    logChat('me', text);
    R.lastInteract = now();
    const r = B.understand(text);
    const allowedWhenAngry = ['sorry', 'chocolate', 'hug', 'kiss', 'love', 'compliment', 'remind', 'note', 'tasks', 'time'];
    let reply = '';
    if (isAngry() && !allowedWhenAngry.includes(r.intent)) {
      reply = speak('angry.refuse');
    } else {
      switch (r.intent) {
        case 'remind':
          if (!r.text) {
            reply = say('Remind you about what? 🤔 Try “remind me to stretch in 20 min”.', { expr: 'think', act: 'squish' });
          } else {
            addTask(r.text, r.due);
            reply = speak(r.due ? 'task.added' : 'task.added.notime', { when: B.whenLabel(r.due) });
          }
          break;
        case 'note':
          addNote(r.text);
          reply = speak('note.saved');
          break;
        case 'sorry': reply = doSorry(); break;
        case 'tease': reply = doTease(); break;
        case 'love':
          if (isAngry()) {
            R.angryUntil -= 15000;
            reply = speak('pat.angry');
          } else {
            soothe(true);
            love(2);
            reply = speak('chat.love', {}, { fxN: 9 });
          }
          break;
        case 'kiss': reply = doKiss(); break;
        case 'hug': act('hug'); reply = doHug(); break;
        case 'compliment': reply = doCompliment(); break;
        case 'dance': reply = doDance(); break;
        case 'outfit': reply = changeOutfit(); break;
        case 'rps': reply = startRps(); break;
        case 'chocolate': reply = doChocolate(); break;
        case 'time':
          reply = say(`It's ${B.fmtTime(new Date())}. ${isLate() ? 'Way past bedtime 😤' : 'Time flies when you\'re with me 😌'}`, { expr: isLate() ? 'sulk' : 'content', act: 'nod' });
          break;
        case 'tasks': reply = tasksSummary(); break;
        case 'unknown': reply = speak('chat.unknown'); break;
        default: reply = speak('chat.' + r.intent);
      }
    }
    if (reply) logChat('her', reply);
  }

  $('#chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#chat-input');
    const v = input.value.trim();
    if (!v) return;
    input.value = '';
    handleChat(v);
  });

  $$('#chat-chips button').forEach((b) => b.addEventListener('click', () => {
    const s = b.dataset.say;
    if (/^remind me/i.test(s)) {
      const input = $('#chat-input');
      input.value = s;
      input.focus();
      input.setSelectionRange(13, 13 + 'drink water'.length);
      return;
    }
    handleChat(s);
  }));

  // ---------- tasks

  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

  function addTask(text, due) {
    D.tasks.push({ id: uid(), text: cap(text), due: due ? +due : null, done: false, created: now(), snoozes: 0, fired: false });
    save();
    if (R.panel === 'tasks') renderTasks();
  }

  function findTask(id) { return D.tasks.find((t) => t.id === id); }

  function completeTask(id) {
    const t = findTask(id);
    if (!t || t.done) return;
    t.done = true;
    t.doneAt = now();
    D.stats.tasksDone++;
    love(3);
    save();
    if (R.panel === 'tasks') renderTasks();
    if (R.sticky) hideBubble(true);
    speak('task.done', {}, { fxN: 8 });
  }

  function snoozeTask(t, mins, silent) {
    t.due = now() + mins * MIN;
    t.fired = false;
    t.snoozes = (t.snoozes || 0) + 1;
    save();
    if (R.panel === 'tasks') renderTasks();
    if (silent) return;
    if (t.snoozes >= 3) {
      addAnnoy(25);
      speak('task.snooze.angry', { n: t.snoozes });
    } else {
      speak('task.snooze', { mins });
    }
  }

  function deleteTask(id) {
    const i = D.tasks.findIndex((t) => t.id === id);
    if (i < 0) return;
    const [t] = D.tasks.splice(i, 1);
    save();
    renderTasks();
    undoable('Task deleted.', () => {
      D.tasks.splice(i, 0, t);
      save();
      renderTasks();
    });
  }

  function fireTask(t) {
    t.fired = true;
    t.firedAt = now();
    save();
    if (R.hiddenByUser || isDnd()) {
      api.notify(`${S().herName || 'Pookie'} ⏰`, t.text);
      return;
    }
    alertWhenFree(() => {
      if (t.done || !D.tasks.includes(t)) return runQueue();
      SFX.chime();
      speak('task.due', { task: t.text }, {
        sticky: true,
        buttons: [
          { label: 'Done ✓', cls: 'primary', fn: () => completeTask(t.id) },
          { label: '10 min', fn: () => snoozeTask(t, 10) },
          { label: '30 min', fn: () => snoozeTask(t, 30) },
        ],
        onIgnore: () => { addAnnoy(15); snoozeTask(t, 15, true); },
      });
    });
  }

  function checkTasks() {
    const t = now();
    const due = D.tasks.filter((x) => !x.done && x.due && !x.fired && x.due <= t);
    if (!due.length) return;
    if (due.length > 2) {
      due.forEach((x) => { x.fired = true; });
      save();
      if (R.hiddenByUser || isDnd()) {
        api.notify(`${S().herName || 'Pookie'} ⏰`, `${due.length} reminders are due`);
        return;
      }
      alertWhenFree(() => {
        SFX.chime();
        say(`You have ${due.length} reminders due! 😤\n${due.slice(0, 3).map((x) => '• ' + x.text).join('\n')}`, {
          expr: 'point', act: 'stomp', sticky: true,
          buttons: [{ label: 'Open tasks', cls: 'primary', fn: () => openPanel('tasks') }, { label: 'Okay', fn: () => {} }],
        });
      });
      return;
    }
    due.forEach(fireTask);
  }

  function taskItem(t, isDone) {
    const li = document.createElement('li');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = isDone;
    cb.setAttribute('aria-label', isDone ? 'Mark not done' : 'Mark done');
    cb.addEventListener('change', () => {
      if (isDone) {
        t.done = false;
        t.fired = t.due ? t.due <= now() : false;
        save();
        renderTasks();
      } else {
        completeTask(t.id);
      }
    });
    const tx = document.createElement('span');
    tx.className = 'text';
    tx.textContent = t.text;
    const chip = document.createElement('span');
    chip.className = 'chip' + (!isDone && t.due && t.due < now() ? ' late' : '');
    chip.textContent = isDone ? '' : B.dueChip(t.due);
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'x';
    x.textContent = '✕';
    x.setAttribute('aria-label', 'Delete task');
    x.addEventListener('click', () => deleteTask(t.id));
    li.append(cb, tx, chip, x);
    return li;
  }

  function renderTasks() {
    const list = $('#task-list');
    const doneList = $('#done-list');
    const pending = D.tasks.filter((t) => !t.done).sort((a, b) => (a.due || Infinity) - (b.due || Infinity) || a.created - b.created);
    const done = D.tasks.filter((t) => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    list.innerHTML = '';
    if (!pending.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.innerHTML = '<p class="empty">Nothing on your list. Type something above and pick a time, and I’ll come remind you.</p>';
      list.appendChild(li);
    }
    pending.forEach((t) => list.appendChild(taskItem(t, false)));
    doneList.innerHTML = '';
    done.forEach((t) => doneList.appendChild(taskItem(t, true)));
    $('#done-count').textContent = done.length ? `(${done.length})` : '';
    $('#done-wrap').classList.toggle('none', !done.length);
  }

  const pad = (n) => String(n).padStart(2, '0');
  const localInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

  $('#task-when').addEventListener('change', (e) => {
    const at = $('#task-at');
    at.hidden = e.target.value !== 'pick';
    if (!at.hidden && !at.value) at.value = localInput(new Date(now() + 60 * MIN));
  });

  $('#task-form').addEventListener('submit', (e) => {
    e.preventDefault();
    let text = $('#task-text').value.trim();
    if (!text) return;
    const w = $('#task-when').value;
    let due = null;
    if (w === 'none') {
      const p = B.parseWhen(text);
      if (p.due && p.rest) { due = p.due; text = p.rest; }
    } else if (w === 'pick') {
      const v = $('#task-at').value;
      if (v) due = new Date(v);
    } else if (w === 'tonight') {
      due = new Date();
      due.setHours(21, 0, 0, 0);
      if (due < new Date()) due.setDate(due.getDate() + 1);
    } else if (w === 'tomorrow') {
      due = new Date();
      due.setDate(due.getDate() + 1);
      due.setHours(9, 0, 0, 0);
    } else {
      due = new Date(now() + Number(w) * MIN);
    }
    addTask(text, due);
    $('#task-text').value = '';
    $('#task-when').value = 'none';
    $('#task-at').hidden = true;
    speak(due ? 'task.added' : 'task.added.notime', { when: B.whenLabel(due) });
  });

  $('#clear-done').addEventListener('click', () => {
    const removed = D.tasks.filter((t) => t.done);
    D.tasks = D.tasks.filter((t) => !t.done);
    save();
    renderTasks();
    undoable(`Cleared ${removed.length} done task${removed.length === 1 ? '' : 's'}.`, () => {
      D.tasks.push(...removed);
      save();
      renderTasks();
    });
  });

  // ---------- notes

  function addNote(text = '') {
    R.noteColor = (R.noteColor + 1) % 4;
    const n = { id: uid(), text, color: R.noteColor, updated: now() };
    D.notes.unshift(n);
    save();
    if (R.panel === 'notes') renderNotes();
    return n;
  }

  function renderNotes() {
    const box = $('#note-list');
    box.innerHTML = '';
    if (!D.notes.length) {
      box.innerHTML = '<p class="empty">No notes yet. Write one and I’ll keep it safe. You can also tell me “note: …” in Talk.</p>';
      return;
    }
    for (const n of D.notes) {
      const art = document.createElement('article');
      art.className = 'note c' + ((n.color ?? 0) % 4);
      const ta = document.createElement('textarea');
      ta.value = n.text;
      ta.placeholder = 'Write something…';
      ta.setAttribute('aria-label', 'Note');
      const foot = document.createElement('footer');
      const time = document.createElement('time');
      time.textContent = ago(n.updated);
      const del = document.createElement('button');
      del.type = 'button';
      del.textContent = 'Delete';
      const fit = () => {
        ta.style.height = 'auto';
        ta.style.height = ta.scrollHeight + 'px';
      };
      ta.addEventListener('input', () => {
        n.text = ta.value;
        n.updated = now();
        time.textContent = 'just now';
        fit();
        save();
      });
      del.addEventListener('click', () => {
        const i = D.notes.indexOf(n);
        if (i < 0) return;
        D.notes.splice(i, 1);
        save();
        renderNotes();
        if (n.text.trim()) {
          undoable('Note deleted.', () => {
            D.notes.splice(i, 0, n);
            save();
            if (R.panel === 'notes') renderNotes();
          });
        }
      });
      foot.append(time, del);
      art.append(ta, foot);
      box.appendChild(art);
      requestAnimationFrame(fit);
    }
  }

  $('#note-new').addEventListener('click', () => {
    addNote('');
    renderNotes();
    const first = $('#note-list textarea');
    if (first) first.focus();
  });

  // ---------- play

  function renderPlay() {
    const a = Math.round(D.stats.affection);
    $('#mood-text').textContent = moodLabel();
    $('#love-num').textContent = `${a}% in love`;
    $('#love-bar').style.width = a + '%';
    $('.bar', panel).setAttribute('aria-valuenow', String(a));
    const st = D.stats;
    const items = [
      ['Pokes', st.pokes], ['Pats', st.pats], ['Hugs', st.hugs], ['Kisses', st.kisses],
      ['Tasks done', st.tasksDone], ['Rock paper scissors', `you ${st.rpsYou}, her ${st.rpsHer}`],
    ];
    $('#stats').innerHTML = '';
    for (const [k, v] of items) {
      const li = document.createElement('li');
      li.innerHTML = `${k} <b></b>`;
      li.querySelector('b').textContent = v;
      $('#stats').appendChild(li);
    }
  }

  const PLAY = {
    hug: () => { act('hug'); doHug(); },
    kiss: doKiss,
    compliment: doCompliment,
    chocolate: doChocolate,
    tease: doTease,
    sorry: doSorry,
    rps: startRps,
    dance: doDance,
    outfit: changeOutfit,
    surprise,
  };

  $$('[data-play]').forEach((b) => b.addEventListener('click', () => {
    R.lastInteract = now();
    PLAY[b.dataset.play]?.();
    renderPlay();
  }));

  // ---------- settings

  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const setPath = (o, p, v) => {
    const ks = p.split('.');
    const last = ks.pop();
    ks.reduce((a, k) => a[k], o)[last] = v;
  };

  function labelFor(k) {
    const v = S()[k];
    if (k === 'size') return v + ' px';
    if (k === 'volume') return v + '%';
    if (k === 'flirt') return v >= 80 ? 'shameless' : v >= 50 ? 'very' : v >= 20 ? 'a little' : 'shy';
    if (k === 'temper') return v >= 80 ? 'fiery' : v >= 50 ? 'spicy' : v >= 20 ? 'chill-ish' : 'angel';
    return String(v);
  }

  function syncSettingsUI() {
    $$('[data-setting]').forEach((el) => {
      const v = getPath(S(), el.dataset.setting);
      if (el.type === 'checkbox') el.checked = !!v;
      else el.value = v ?? '';
    });
    $$('output[data-out]').forEach((o) => { o.textContent = labelFor(o.dataset.out); });
  }

  function applySize() {
    const size = S().size;
    document.documentElement.style.setProperty('--size', size + 'px');
    api.layout(14 + size + 18 + 372 + 18, Math.max(600, size + 390));
  }

  function applySetting(p) {
    if (p === 'size') applySize();
    if (p === 'outfit' && S().outfit !== 'mix') {
      R.outfit = S().outfit;
      setExpr(R.expr);
      if (R.pos === 'out') act('twirl');
    }
    if (p === 'peek' && R.pos !== 'out') setPos(S().peek ? 'peek' : 'hidden');
    if (p === 'hotCorner') api.setHotCorner(S().hotCorner);
    if (p === 'hotkey') {
      api.setHotkey(S().hotkey).then((ok) => {
        $('#hotkey-status').textContent = ok
          ? 'Works from anywhere in Windows.'
          : 'That shortcut didn’t work. It may be taken; try Control+Alt+G.';
      });
    }
    if (p === 'herName') {
      document.title = S().herName || 'Pookie';
    }
  }

  $$('[data-setting]').forEach((el) => {
    const live = el.type === 'range' || (el.type === 'text' && el.dataset.setting !== 'hotkey') || el.tagName === 'TEXTAREA';
    el.addEventListener(live ? 'input' : 'change', () => {
      const p = el.dataset.setting;
      let v;
      if (el.type === 'checkbox') v = el.checked;
      else if (el.type === 'number' || el.type === 'range') {
        v = Number(el.value);
        if (!Number.isFinite(v)) return;
        v = clamp(v, Number(el.min) || 0, Number(el.max) || 99999);
      } else v = el.value;
      if (el.type === 'time' && !v) return;
      setPath(S(), p, v);
      save();
      applySetting(p);
      $$('output[data-out]').forEach((o) => { o.textContent = labelFor(o.dataset.out); });
    });
  });

  $('#autostart').addEventListener('change', (e) => api.setAutostart(e.target.checked));

  // ===================================================== looking after you

  function breakReminder(mins) {
    const W = R.work;
    W.lastPrompt = now();
    W.snoozeMin = 10;
    R.breakAsked = true;
    alertWhenFree(() => speak('break', { mins }, {
      sticky: true,
      buttons: [
        {
          label: 'Taking one 🙆', cls: 'primary',
          fn: () => {
            W.snoozeMin = 15;
            W.lastPrompt = now();
            R.breakSnoozes = 0;
            say(fill(rand(['Yay! Go stretch, I\'ll wait right here 💕', 'Good! Stand up, shake it out, drink some water!'])), { expr: 'happy', act: 'bounce', fx: 'hearts' });
          },
        },
        {
          label: '5 more min',
          fn: () => {
            W.snoozeMin = 5;
            W.lastPrompt = now();
            R.breakSnoozes++;
            if (R.breakSnoozes >= 2) addAnnoy(15);
            say('Five minutes. I\'m counting. 😒', { expr: 'sulk', act: 'sway' });
          },
        },
      ],
    }));
  }

  function breakNag() {
    const W = R.work;
    W.lastPrompt = now();
    W.snoozeMin = 10;
    addAnnoy(12);
    alertWhenFree(() => speak('break.nag', {}, { angry: true, ms: 6500 }));
  }

  function waterReminder() {
    alertWhenFree(() => speak('water', {}, {
      sticky: true, fx: 'sweat',
      buttons: [
        { label: 'Drank it 💧', cls: 'primary', fn: () => { love(1); say(fill('Good {you}! 💕'), { expr: 'happy', act: 'nod', fx: 'hearts', fxN: 3 }); } },
        { label: 'Later', fn: () => { R.lastWater = now() - (S().water.every - 15) * MIN; say('15 minutes, then water. 😒', { expr: 'sulk', act: 'sway' }); } },
      ],
      onIgnore: () => { R.lastWater = now() - (S().water.every - 20) * MIN; },
    }));
  }

  const MEALS = ['breakfast', 'lunch', 'snack', 'dinner'];

  function mealCheck() {
    const n = nowMin();
    for (const k of MEALS) {
      const m = S().meals[k];
      if (!m || !m.on) continue;
      const start = toMin(m.time);
      if (n < start || n > start + 120) continue;
      const st = D.daily.meals[k];
      if (st === 'done' || st === 'asked') continue;
      if (st && st.later && now() < st.later) continue;
      D.daily.meals[k] = 'asked';
      save();
      alertWhenFree(() => speak('meal.' + k, {}, {
        sticky: true, fx: 'food', fxN: 3,
        buttons: [
          { label: 'Eating now 😋', cls: 'primary', fn: () => { D.daily.meals[k] = 'done'; love(2); save(); speak('meal.ack'); } },
          { label: 'In 20 min', fn: () => { D.daily.meals[k] = { later: now() + 20 * MIN }; save(); speak('meal.later'); } },
        ],
        onIgnore: () => { D.daily.meals[k] = { later: now() + 20 * MIN }; save(); },
      }));
      break;
    }
  }

  function bedCheck() {
    if (!isLate()) {
      R.bedAsked = 0;
      return;
    }
    if (R.bedSnoozeUntil > now()) return;
    if (!R.bedAsked) {
      R.bedAsked = now();
      alertWhenFree(() => speak('bedtime', { time: B.fmtTime(new Date()) }, {
        sticky: true,
        buttons: [
          {
            label: 'Going to sleep 😴', cls: 'primary',
            fn: () => {
              R.bedSnoozeUntil = now() + 3 * 60 * MIN;
              love(2);
              speak('chat.goodnight', {}, { fx: 'hearts' });
              setTimeout(tuck, 4500);
            },
          },
          {
            label: '15 more min',
            fn: () => {
              R.bedSnoozeUntil = now() + 15 * MIN;
              R.bedAsked = now() - 30 * MIN;
              addAnnoy(8);
              say('Fifteen minutes. Not one more. 😤', { expr: 'sulk', act: 'stomp' });
            },
          },
        ],
      }));
    } else if (now() - R.bedAsked > 30 * MIN) {
      R.bedAsked = now();
      addAnnoy(10);
      alertWhenFree(() => speak('late.night', {}, { angry: true, ms: 6500 }));
    }
  }

  function spontaneous() {
    const lvl = Number(S().chatty);
    if (!lvl) return;
    if (R.panel || R.sticky || R.dragging) return;
    if (R.pos === 'out' && now() - R.lastInteract < 60000) return;
    if (now() - R.lastSpontaneous < 5 * MIN) return;
    const avg = [0, 75, 35, 15][lvl] * MIN;
    if (Math.random() > 15000 / avg) return;
    R.lastSpontaneous = now();
    const f = S().flirt / 100;
    const tmp = S().temper / 100;
    const opts = [['idle.flirt', 0.3 + f * 3], ['idle.miss', 0.8], ['idle.random', 1], ['idle.proud', 0.7]];
    if (customLines().length) opts.push(['custom', 1.6]);
    if (now() - R.lastFakeAngry > 3 * 60 * MIN) opts.push(['fake.angry', tmp * 0.9]);
    const cat = weighted(opts);
    if (cat === 'custom') {
      say(fill(rand(customLines())), { expr: rand(['kiss', 'love', 'happy', 'shy']), act: 'wiggle', fx: 'hearts' });
      return;
    }
    if (cat === 'fake.angry') {
      R.lastFakeAngry = now();
      R.fakeSulkUntil = now() + 45000;
      R.annoy = Math.max(R.annoy, 38);
      updateMood();
      speak('fake.angry', {}, { ms: 7000 });
      return;
    }
    speak(cat);
  }

  function onReturn(awaySec) {
    if (now() - R.lastReturn < 60000) return;
    R.lastReturn = now();
    if (R.breakAsked) {
      R.breakAsked = false;
      love(3);
      alertWhenFree(() => speak('break.done', {}, { fxN: 7 }));
      return;
    }
    if (awaySec >= 600 && !isQuiet() && !isDnd()) alertWhenFree(() => speak('welcome'));
  }

  async function careTick() {
    let idle = 0;
    try { idle = await api.idleSeconds(); } catch { idle = 0; }
    const t = now();

    const today = new Date().toDateString();
    if (D.daily.date !== today) {
      D.daily = { date: today, meals: {} };
      save();
    }

    if (R.prevIdle >= 300 && idle < 30) onReturn(R.prevIdle);
    R.prevIdle = idle;

    const W = R.work;
    if (idle >= 300) {
      W.start = null;
    } else if (!W.start) {
      W.start = t - idle * 1000;
      W.lastPrompt = 0;
    }

    if (isQuiet() || isDnd() || R.hiddenByUser || idle >= 60) return;

    if (S().breaks.on && W.start) {
      const worked = (t - W.start) / MIN;
      if (!W.lastPrompt && worked >= S().breaks.every) breakReminder(Math.round(worked));
      else if (W.lastPrompt && !R.sticky && t - W.lastPrompt >= W.snoozeMin * MIN) breakNag();
    }
    if (S().water.on && t - R.lastWater >= S().water.every * MIN) {
      R.lastWater = t;
      waterReminder();
    }
    mealCheck();
    bedCheck();
    spontaneous();
  }

  // ===================================================== heartbeat

  function tick() {
    const t = now();
    checkTasks();

    if (R.angryUntil && t >= R.angryUntil) {
      R.angryUntil = 0;
      R.annoy = 25;
      updateMood();
      if (R.pos === 'out' && !R.sticky) speak('angry.calm');
      else setExpr(baseExpr());
    }
    if (!isAngry()) R.annoy = Math.max(0, R.annoy - 0.5);
    if (R.fakeSulkUntil && t >= R.fakeSulkUntil) {
      R.fakeSulkUntil = 0;
      if (R.annoy < 35 && R.expr === 'sulk' && R.pos === 'out') setExpr(baseExpr());
    }
    updateMood();

    // ignored a reminder bubble?
    if (R.sticky && R.stickySince) {
      const age = t - R.stickySince;
      if (age > (R.nudges + 1) * 60000 && R.nudges < 3) {
        R.nudges++;
        act('hop');
        SFX.chime();
        fx('sweat', 2);
      }
      if (age > 4 * MIN) {
        const f = R.onIgnore;
        hideBubble(true);
        if (f) f();
        speak('idle.miss', {}, { expr: 'sulk' });
      }
    }

    // little life while she's out
    if (R.pos === 'out' && !R.dragging && !R.sticky && t > R.actUntil && t - R.lastInteract > 3500 && t > R.nextIdleAct) {
      R.nextIdleAct = t + 4500 + Math.random() * 5000;
      if (isAngry()) {
        act(rand(['stomp', 'shake']));
        fx(rand(['anger', 'steam']), 2);
      } else if (R.fakeSulkUntil > t) {
        fx('steam', 2);
      } else {
        act(rand(['sway', 'lookL', 'lookR', 'stretch', 'nod', 'hop', 'wiggle']));
        if (Math.random() < 0.25) fx(rand(['music', 'sparkle']), 3);
        if (Math.random() < 0.2 && t > R.speakUntil) setExpr(rand(['think', 'content', 'happy', 'point', 'shy']), 2600);
        if (isLate() && Math.random() < 0.4) fx('zzz', 3);
      }
    }

    // go back to the corner when nobody's playing
    if (R.pos === 'out' && !R.panel && !R.sticky && !R.dragging && !R.overHer && !R.overMenu &&
        t > R.speakUntil && t - R.lastInteract > S().autoTuck * 1000) {
      tuck();
    }

    // slow affection decay when ignored for hours
    if (t - R.lastInteract < 5000) D.stats.lastInteract = R.lastInteract;
    if (t - (D.stats.lastInteract || t) > 3 * 60 * MIN && t - (R.lastDecay || 0) > 60 * MIN) {
      R.lastDecay = t;
      D.stats.affection = clamp(D.stats.affection - 2, 0, 100);
      save();
    }
  }

  // ===================================================== click-through: only her and her stuff catch the mouse

  let ignoring = true;
  function setIgnore(v) {
    if (v === ignoring) return;
    ignoring = v;
    api.setIgnoreMouse(v);
  }
  document.addEventListener('mousemove', (e) => {
    if (R.dragging || down) return setIgnore(false);
    const el = document.elementFromPoint(e.clientX, e.clientY);
    setIgnore(!(el && el.closest('[data-hit]')));
  });
  document.addEventListener('mouseleave', () => { if (!R.dragging && !down) setIgnore(true); });

  document.addEventListener('keydown', (e) => {
    R.lastInteract = now();
    if (e.key === 'Escape') {
      if (R.panel) closePanel();
      else tuck();
    }
  });

  // ===================================================== from the tray / system

  api.on('cmd', onCmd);

  function onCmd(c) {
    if (c === 'corner') {
      wakeFromCorner();
    } else if (c === 'summon') {
      if (comeOut()) {
        speak('summon');
        setTimeout(showMenu, 650);
      }
    } else if (c === 'toggle') {
      if (R.pos === 'out') tuck();
      else if (comeOut()) {
        speak('summon');
        setTimeout(showMenu, 650);
      }
    } else if (c === 'tuck') {
      tuck();
    } else if (c.startsWith('panel:')) {
      openPanel(c.slice(6));
      api.focus();
    }
  }

  api.on('hidden', (h) => {
    R.hiddenByUser = h;
    if (h) tuck();
  });
  api.on('dnd', (until) => { R.dnd = until; });
  api.on('autostart', (on) => { $('#autostart').checked = on; });
  api.on('sys', (ev) => {
    if (ev === 'lock' || ev === 'suspend') R.awayAt = now();
    if ((ev === 'unlock' || ev === 'resume') && R.awayAt) {
      const away = (now() - R.awayAt) / 1000;
      R.awayAt = 0;
      setTimeout(() => onReturn(away), 1500);
    }
  });

  // ===================================================== start

  function greet() {
    if (!D.stats.firstRun) {
      D.stats.firstRun = now();
      save();
      say(`Hi! I'm ${S().herName} 💕 I live in this corner now.\nPoke me, rub my head, drag me around… just don't make me mad 😤`, {
        expr: 'wave', act: 'hop', sticky: true, fx: 'hearts',
        buttons: [
          { label: 'Hi cutie!', cls: 'primary', fn: () => speak('kiss', {}, { fxN: 8 }) },
          { label: 'Show me around', fn: () => openPanel('play') },
        ],
      });
      return;
    }
    if (isQuiet() || isDnd()) return;
    const h = new Date().getHours();
    const cat = h >= 5 && h < 12 ? 'greet.morning' : h < 17 && h >= 12 ? 'greet.afternoon' : h >= 17 && h < 22 ? 'greet.evening' : 'greet.night';
    speak(cat);
  }

  async function init() {
    try {
      D = merge(DEFAULTS, await api.load());
    } catch {
      D = merge(DEFAULTS, null);
    }
    // v2: hiding means fully off-screen; the corner wakes her instead of a peeking head
    if ((D.version || 1) < 2) {
      D.settings.peek = false;
      D.settings.hotCorner = true;
      D.version = 2;
      save();
    }
    api.setHotCorner(S().hotCorner);
    ST.preload();
    R.outfit = S().outfit === 'mix' ? rand(ST.list) : S().outfit;
    R.lastOutfitChange = now();
    R.noteColor = D.notes.length % 4;
    document.title = S().herName || 'Pookie';
    applySize();
    syncSettingsUI();
    setPos(S().peek ? 'peek' : 'hidden');
    setExpr(baseExpr());
    updateMood();
    try { R.dnd = await api.getDnd(); } catch { /* fine */ }
    try { $('#autostart').checked = await api.getAutostart(); } catch { /* fine */ }
    api.setHotkey(S().hotkey).then((ok) => {
      $('#hotkey-status').textContent = ok ? 'Works from anywhere in Windows.' : 'That shortcut didn’t work. It may be taken; try Control+Alt+G.';
    });

    // reminders that came due while the app was closed shouldn't all pop at once
    const overdue = D.tasks.filter((t) => !t.done && t.due && !t.fired && t.due < now() - 5 * MIN);
    if (overdue.length) {
      overdue.forEach((t) => { t.fired = true; });
      save();
      setTimeout(() => alertWhenFree(() => say(`While I was asleep you missed ${overdue.length} reminder${overdue.length > 1 ? 's' : ''} 😤`, {
        expr: 'sulk', act: 'stomp', sticky: true,
        buttons: [{ label: 'Show me', cls: 'primary', fn: () => openPanel('tasks') }, { label: 'Okay', fn: () => {} }],
      })), 6000);
    }

    setInterval(tick, 1000);
    setInterval(careTick, 15000);
    setTimeout(careTick, 4000);
    setInterval(() => { if (R.panel === 'tasks') renderTasks(); if (R.panel === 'play') renderPlay(); }, 30000);
    setTimeout(greet, 1400);
  }

  // hooks for the screenshot harness
  window.__dbg = {
    say, speak, openPanel, closePanel, comeOut, tuck, act, fx, setExpr, poke, doHug, doDance, startRps,
    angry: () => { addAnnoy(200); speak('poke.angry'); },
    dragDemo: (dx, dy) => {
      down = { x: 120, y: 450 };
      startDrag({ clientX: 120, clientY: 450 });
      moveDrag({ clientX: 120 + dx / 2, clientY: 450 + dy / 2 });
      setTimeout(() => moveDrag({ clientX: 120 + dx, clientY: 450 + dy }), 120);
    },
    dropDemo: () => { endDrag(); down = null; },
    chat: (t) => { openPanel('talk'); handleChat(t); },
    cmd: (c) => onCmd(c),
    hideNow: () => hideNow(),
    addTask, addNote, R, get D() { return D; },
  };

  init();
})();
