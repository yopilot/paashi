// Pookie: a little heart who keeps your reminders, flirts when you poke her and sulks when you poke too much.
const M = Modifier, P = ColorProvider, middle = Alignment.CenterVertically;
const NAME = "Pookie", YOU = "babe", MIN = 60000, HOUR = 3600000, FRESH = 3 * MIN, MAD = 2 * MIN;
const O = { shell: P("#E9DFFB", "#261D40"), ink: P("#33204F", "#F4EEFF"), key: P("#7A3FC4", "#D7C4FF"), onKey: P("#FFFFFF", "#261D40") };
const SOFT = P("#5F4E7C", "#C6BAE4"), CARD = P("#FFFFFF", "#382C58"), LATE = P("#B0124F", "#FF9DBB"), SOFTKEY = P("#D6C7F7", "#433669");
const PINK = { shell: P("#FF7AA2", "#A8385F"), ink: P("#3A1630", "#FFFFFF"), key: P("#3A1630", "#FFFFFF"), onKey: P("#FFFFFF", "#A8385F") };
const PSOFT = P("#5A2240", "#FFE1EA"), PCARD = P("#FFE3EC", "#7E2A4B"), PLATE = P("#B0124F", "#FFC4D6"), PKEY2 = P("#FFC4D6", "#7E2A4B");
const HEART = "#FF7AA2", RIM = "#E0457A", BOW = "#9B7BE0", KNOT = "#7A5CC0", DARK = "#3A1630", CHEEK = "#FFC4D6";

// What she says through the day: [hour, mood, hero, line]. Lines wrap into 2 short lines on the smallest widget.
const SLOTS = [[6, "happy", "Morning!", "Eat your breakfast"], [11, "happy", "Water!", "One glass, for me"], [13, "wow", "Lunch!", "Eat real food"], [15, "calm", "Stretch!", "Stand up a bit"],
  [18, "happy", "Miss you", "Come talk to me"], [20.5, "happy", "Dinner!", "Real food, not snacks"], [23, "sleep", "Sleep!", "Phone down, " + YOU]];
const FLIRT = [["joy", "Hehe!", "That tickles"], ["happy", "Hi cutie", "You're my favorite"], ["wow", "Boop!", "Right on my nose"], ["joy", "Psst", "I like you. A lot"], ["happy", "Hey you", "Had water today?"], ["joy", "Mwah!", "Kiss stolen"]];
const HUGS = [["joy", "Hug!", "Don't let go yet"], ["joy", "Aww", "Best hugs ever"], ["happy", "Mwah!", "Missed you, " + YOU]];

// DATES, from start.js
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));

// PARTS, from start.js
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const big = (text, most, color, m = M) => Text(String(text), m, { color, fontWeight: FontWeight.Black, letterSpacing: 0, maxLines: 1, autoSize: TextAutoSize.StepBased({ minFontSize: 18, maxFontSize: most }) });
const pill = (text, onClick, fill, ink, m = M, high = 40, icon, enabled = true) => Button(m.height(high), { onClick, enabled, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: fill, contentColor: ink }), contentPadding: PaddingValues({ start: icon ? 12 : 14, end: icon ? 16 : 14 }) }, icon ? [Icon(icon, M.size(20), { bold: true }), Spacer(M.width(6))] : null, say(text, 15, FontWeight.SemiBold));
const disc = (icon, says, onClick, fill, ink, m = M, size = 40) => FilledIconButton(m.size(size), { onClick, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const paint = (d, parts) => parts.flat(20).forEach(part => part && part(d));
const oval = (x, y, w, h, color, more) => d => d.drawOval({ color, topLeft: Offset(x, y), size: Size(w, h), ...more });
const rect = (x, y, w, h, color, r = 0, more) => d => d.drawRoundRect({ color, topLeft: Offset(x, y), size: Size(w, h), cornerRadius: CornerRadius(Math.min(r, w / 2, h / 2)), ...more });
const form = (svg, color) => d => d.drawPath({ path: Path(svg), color });
const shell = (O, ...kids) => MaterialTheme({ colorScheme: { primary: O.key, onPrimary: O.onKey } }, Surface({ color: O.shell, contentColor: O.ink }, Column(M.fillMaxSize(), ...kids)));
const band = (m, ...parts) => Canvas(m.clip(RectangleShape), { autoMirror: true }, d => paint(d, parts));
const fit = (m, w, h, says, ...parts) => Canvas(m, { viewport: [w, h], contentDescription: says }, d => paint(d, parts));
const stand = (m, w, h, says, ...parts) => Box(m.clip(RectangleShape), { contentAlignment: Alignment.BottomCenter }, fit(M.aspectRatio(w / h).clip(RectangleShape), w, h, says, parts));
const faceOf = (x, y, w, mood, ink, cheek) => { const p = s => s.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => (x + a * w / 100).toFixed(1) + " " + (y + b * w / 100).toFixed(1)), o = (a, b, c, e, color) => oval(x + a * w / 100, y + b * w / 100, c * w / 100, e * w / 100, color), both = f => [-1, 1].map(f);
  const bow = (c, top, r, bend) => form(p("M" + (c - r) + " " + top + "Q" + c + " " + (top + bend * 1.5) + " " + (c + r) + " " + top + "Q" + c + " " + (top + bend * 0.62) + " " + (c - r) + " " + top + "z"), ink), s = mood === "wow" ? 1.2 : 1;
  const eyes = { joy: k => bow(k * 25, -2, 10, -13), sleep: k => bow(k * 25, -9, 10, 11) }[mood] ?? (k => [o(k * 25 - 7 * s, -7 - 9 * s, 14 * s, 18 * s, ink), o(k * 25 - 1, -7 - 6 * s, 5.5, 5.5, "#FFFFFF")]);
  const brow = { cross: 1, sad: -1 }[mood], mouth = { joy: [form(p("M-13 6L13 6Q13 27 0 27Q-13 27 -13 6z"), ink), o(-7, 17, 14, 9, "#FF7B7B")], wow: o(-6, 9, 12, 15, ink), sad: bow(0, 20, 10, -10), cross: bow(0, 18, 9, -6), calm: bow(0, 11, 8, 8), sleep: o(-4, 12, 8, 6, ink) }[mood] ?? bow(0, 8, 13, 14);
  return [both(k => o(k * 42 - 8, 5, 16, 11, cheek)), both(eyes), brow && both(k => form(p("M" + k * 36 + " " + (-24 - 3 * brow) + "L" + k * 16 + " " + (-24 + 3 * brow) + "L" + k * 16 + " " + (-19 + 3 * brow) + "L" + k * 36 + " " + (-19 - 3 * brow) + "z"), ink)), mouth]; };
const arms = (x0, x1, y, long, turn, color, t = 7) => [[x0, 1], [x1, -1]].map(([x, k]) => d => d.rotate(k * turn, Offset(x, y), () => paint(d, [rect(x - t / 2, y - t / 2, t, long, color, 99), oval(x - t * 0.8, y + long - t * 1.3, t * 1.6, t * 1.6, color)])));
const paws = (x0, x1, y, color, w = 16) => [x0, x1].map(x => rect(x - w / 2, y - w * 0.6, w, w, color, w / 2));
const shine = (x, y, w, h) => rect(x, y, w, h, "#FFFFFF", 99, { alpha: 0.35 });

// HER: a plump heart with a lavender bow, in 120 x 88, paws on the rim of what is below her
const BODY = "M60 106C22 82 8 62 10 42C12 22 38 12 60 32C82 12 108 22 110 42C112 62 98 82 60 106Z";
const SIDE = "M60 112C22 88 8 68 10 48C12 28 38 18 60 38C82 18 108 28 110 48C112 68 98 88 60 112Z";
const her = mood => [arms(18, 102, 56, 24, mood === "joy" ? 140 : 25, RIM), form(SIDE, RIM), form(BODY, HEART), shine(24, 30, 18, 7),
  oval(40, 16, 21, 17, BOW), oval(59, 16, 21, 17, BOW), oval(54, 19, 12, 12, KNOT), faceOf(60, 64, 50, mood, DARK, CHEEK), paws(34, 86, 88, RIM)];
// Her bow, along the whole top edge
const ribbon = W => band(M.fillMaxWidth().height(14), rect(0, 0, W, 7, BOW), oval(W / 2 - 18, 0, 19, 14, BOW), oval(W / 2 - 1, 0, 19, 14, BOW), oval(W / 2 - 5, 0, 10, 11, KNOT));

// TIME, in the phone's own zone
const wall = (ctx, ms) => { const p = {}; for (const { type, value } of formatOf("en-US", { timeZone: ctx.timeZone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }).formatToParts(new Date(ms))) p[type] = +value; return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); };
const hourOf = ctx => (wall(ctx, ctx.now) % DAY) / HOUR;
const clock = (ctx, ms) => { const min = Math.floor((wall(ctx, ms) % HOUR) / MIN), h12 = ctx.units.hours === 12; return formatOf(ctx.locale, { hour: "numeric", ...(min || !h12 ? { minute: "2-digit" } : {}), hour12: h12, timeZone: ctx.timeZone }).format(new Date(ms)); };
const whenOf = (ctx, at, short) => { const n = dayOf(at, ctx.timeZone) - dayOf(ctx.now, ctx.timeZone); return n === 0 ? (short ? "" : "at ") + clock(ctx, at) : n === 1 ? (short ? "Tmrw " : "tmrw ") + clock(ctx, at) : sayDay(dayOf(at, ctx.timeZone), ctx.locale, { weekday: "short" }) + " " + clock(ctx, at); };
const parse = (text, ctx) => {   // "call mom at 6pm", "water in 20 min", "pay rent tomorrow"
  const now = ctx.now, w0 = wall(ctx, now), off = w0 - now, base = Math.floor(w0 / DAY) * DAY;
  let t = " " + text + " ", at = null, m;
  if ((m = t.match(/\b(?:in|after)\s+(\d+|an?|half an?)\s*(minutes?|mins?|m|hours?|hrs?|h)\b/i))) {
    const n = /half/i.test(m[1]) ? 0.5 : /^an?$/i.test(m[1]) ? 1 : +m[1];
    at = now + n * (/^h/i.test(m[2]) ? HOUR : MIN); t = t.replace(m[0], " ");
  } else if ((m = t.match(/\b(?:at|by)\s+(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/i) || t.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i))) {
    let h = +m[1]; const mm = +(m[2] || 0), ap = (m[3] || "").toLowerCase();
    if (ap === "pm" && h < 12) h += 12; if (ap === "am" && h === 12) h = 0;
    if (h < 24 && mm < 60) {
      let w = base + h * HOUR + mm * MIN;
      if (/\btomorrow\b/i.test(t)) w += DAY;
      else { if (w <= w0 && !ap && h < 12) w += 12 * HOUR; if (w <= w0) w += DAY; }
      at = w - off; t = t.replace(m[0], " ").replace(/\btomorrow\b/i, " ");
    }
  } else if ((m = t.match(/\b(tonight|tomorrow)\b/i))) {
    const tmr = /tomorrow/i.test(m[1]); let w = base + (tmr ? 9 : 21) * HOUR;
    if (tmr || w <= w0) w += DAY;
    at = w - off; t = t.replace(m[0], " ");
  }
  t = t.replace(/\s+/g, " ").trim().replace(/^(please\s+)?(remind me\s+)?(to|about)?\s*/i, "").trim();
  return { t: t ? t[0].toUpperCase() + t.slice(1) : text.trim(), at };
};
const isFull = s => s.items.length >= 100 || unescape(encodeURIComponent(JSON.stringify(s))).length > 60000;
const talk = (ctx, [mood, hero, line]) => { ctx.state.line = [mood, hero, line]; ctx.state.lineAt = ctx.now; };
const logDay = (ctx, k) => { const today = dayOf(ctx.now, ctx.timeZone), days = ctx.state.days; days[today] = days[today] || { p: 0, h: 0, d: 0 }; days[today][k]++; for (const key of Object.keys(days)) if (+key < today - 30) delete days[key]; };
const order = items => [...items].sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity) || a.id - b.id);

// What she shows now: a fresh reply to a tap, her mood, a reminder that's due, or the line of the hour.
const view = ctx => {
  const s = ctx.state, t = ctx.now, due = s.items.filter(i => !i.done && i.at && i.at <= t && t - i.at < 12 * HOUR).sort((a, b) => b.at - a.at)[0];
  const h = hourOf(ctx), slot = [...SLOTS].reverse().find(x => h >= x[0]) ?? SLOTS[SLOTS.length - 1];
  if (s.line && t - s.lineAt < FRESH) return { mood: s.line[0], hero: s.line[1], line: s.line[2] };
  if (s.madUntil > t) return { mood: "cross", hero: "Hmph!", line: "Still mad. Hug me?" };
  if (due) return t - due.at > 10 * MIN ? { mood: "cross", hero: "Late!", line: due.t } : { mood: "wow", hero: "Time!", line: due.t };
  return { mood: slot[1], hero: slot[2], line: slot[3] };
};

widget = {
  initialState: { items: [], next: 1, line: null, lineAt: 0, pokes: [], madUntil: 0, k: 0, days: {} },
  refreshMinutes: 60,
  leftOut: { small: ["tick", "clear"] },
  timeline(ctx) {
    const s = ctx.state, h0 = hourOf(ctx), out = SLOTS.map(([h]) => ctx.now + (((h - h0 + 24) % 24) || 24) * HOUR + 30000);
    for (const i of s.items) if (!i.done && i.at) out.push(i.at + 1000, i.at + 10 * MIN + 1000);
    out.push(s.lineAt + FRESH + 1000, s.madUntil + 1000);
    return [...new Set(out)].filter(at => at > ctx.now).sort((a, b) => a - b).slice(0, 4).map(at => ({ at, state: {} }));
  },
  actions: {
    add(ctx, a) {
      const s = ctx.state;
      if (isFull(s)) throw new Error("Full");
      const { t, at } = parse(a.text, ctx);
      s.items.push({ id: s.next++, t, at, done: false });
      talk(ctx, at ? ["joy", "Got it!", "Ping " + whenOf(ctx, at)] : ["happy", "Noted!", "On your list"]);
    },
    tick(ctx, a) {
      const i = ctx.state.items.find(x => x.id === a.id);
      if (!i) return;
      i.done = !i.done;
      if (i.done) { logDay(ctx, "d"); talk(ctx, ["joy", "Yay!", "Proud of you, " + YOU]); }
    },
    clear(ctx) { ctx.state.items = ctx.state.items.filter(i => !i.done); },
    poke(ctx) {
      const s = ctx.state;
      logDay(ctx, "p");
      s.pokes = [...s.pokes.filter(p => ctx.now - p < MIN), ctx.now];
      if (s.madUntil > ctx.now) { s.madUntil = ctx.now + MAD; return talk(ctx, ["cross", "Hmph!", "Still mad. Hug me?"]); }
      const n = s.pokes.length;
      if (n >= 5) { s.madUntil = ctx.now + MAD; s.pokes = []; return talk(ctx, ["cross", "Grr!", "Mad now. Hug me?"]); }
      if (n === 4) return talk(ctx, ["cross", "Stop it!", "One more and I'm mad"]);
      if (n === 3) return talk(ctx, ["wow", "Hey!", "Why so many pokes?"]);
      talk(ctx, FLIRT[s.k++ % FLIRT.length]);
    },
    hug(ctx) {
      const s = ctx.state;
      logDay(ctx, "h");
      if (s.madUntil > ctx.now) { s.madUntil = 0; s.pokes = []; return talk(ctx, ["joy", "Okay!", "Forgiven. This time"]); }
      talk(ctx, HUGS[s.k++ % HUGS.length]);
    },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, s = ctx.state, E = edge(ctx), v = view(ctx), rest = M.weight(1).fillMaxSize(), says = NAME + ", " + v.hero;
    const all = order(s.items), done = all.filter(i => i.done).length, full = isFull(s), mad = s.madUntil > ctx.now;
    const face = m => fit(m, 110, 56, says, faceOf(55, 28, 100, v.mood, DARK, CHEEK));
    const label = (ink, m = M, mini) => Row(m, { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(6) }, mini ? fit(M.size(34, 20), 110, 56, null, faceOf(55, 28, 100, v.mood, DARK, CHEEK)) : Icon("heart", M.size(20), { tint: ink }), say(NAME, 15, FontWeight.SemiBold, ink, M.weight(1, false)));
    const head = (K, soft, m) => Column(m, { verticalArrangement: Arrangement.spacedBy(2) }, big(v.hero, 34, K.ink), say(v.line, 15, FontWeight.Normal, soft, M, { maxLines: 2 }));
    const add = (K, m, words = true) => words ? pill(full ? "Full" : "Add", action("add"), K.key, K.onKey, m, 40, "add", !full)
      : Button(m.height(40), { onClick: action("add"), enabled: !full, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: K.key, contentColor: K.onKey }), contentPadding: PaddingValues({ horizontal: 8 }) }, Icon("add", M.size(20), { bold: true, contentDescription: full ? "Full" : "Add" }));
    const hug = (fill, ink) => disc("handHeart", "Hug " + NAME, action("hug"), fill, ink);
    const poke = (fill, ink, solo) => (solo && mad ? hug(fill, ink) : disc("heart", "Poke " + NAME, action("poke"), fill, ink));   // alone, the heart turns into a hug while she sulks
    const keys = (K, fill, m, words, withHug) => Row(m, { horizontalArrangement: Arrangement.spacedBy(8), verticalAlignment: middle }, add(K, M.weight(1), words), withHug && hug(fill, K.ink), poke(fill, K.ink, !withHug));
    const list = (m, K, soft, late, card, room, two) => {   // two: the time under the name. No card: the rows stand on the ground
      const k = fits(room - 4, two ? 64 : 48, ctx), pitch = M.fillMaxWidth().fillParentMaxHeight(1 / k), box = card ? m.background(card, RoundedCornerShape(16)) : m;
      if (!all.length) return Column(box.padding(12), { verticalArrangement: Arrangement.Center, horizontalAlignment: Alignment.CenterHorizontally },
        room >= 110 ? Icon("checkCircleFilled", M.weight(1).fillMaxWidth(), { tint: K.key }) : null, say("All clear", 15, FontWeight.Normal, soft));
      const row = (n, i) => { const lateNow = !i.done && i.at && i.at <= ctx.now, when = i.at ? (lateNow ? "Late" : whenOf(ctx, i.at, true)) : null;
        const name = Text(i.t, two ? M : M.weight(1), { ...(i.done ? { color: soft } : { fontWeight: FontWeight.SemiBold }), maxLines: 2, overflow: TextOverflow.Ellipsis, lineHeight: 19.5 });
        const time = when && Text(when, lateNow ? { fontWeight: FontWeight.Bold, color: late, maxLines: 1 } : { color: soft, maxLines: 1 });
        return Row(pitch.toggleable(i.done, action("tick", { id: i.id }), { role: Role.Checkbox }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(card ? 8 : 6) },
          Icon(i.done ? "checkCircleFilled" : "circle", M.size(card ? 22 : 20), i.done ? { tint: K.key, contentDescription: "Done, " + (n + 1) + " of " + all.length } : { contentDescription: "Not done, " + (n + 1) + " of " + all.length }),
          two ? Column(M.weight(1), name, time) : [name, time]); };
      return Box(box.padding({ horizontal: card ? 8 : 0, vertical: 2 }), ProvideTextStyle(TextStyle({ fontSize: 15, letterSpacing: 0 }),
        LazyColumn(M.fillMaxSize(), itemsIndexed(all, { key: (n, i) => i.id }, row), done ? item({ key: "clear" }, Row(pitch, { verticalAlignment: middle },
          OutlinedButton(M.height(32), { onClick: action("clear"), shape: CircleShape, border: BorderStroke(1, soft), colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink }), contentPadding: PaddingValues({ horizontal: 12 }) }, say("Clear done", 15, FontWeight.Medium)))) : null)));
    };

    // SMALL: so close that her body is the ground: her bow on top, her face under the words.
    if (W < 250 && H < 280) {
      const tight = H < 185, words = W - E - 12 - 48 >= 85, room = H - 14 - 6 - (tight ? 0 : 22) - 82 - 8 - 40 - 12;
      return shell(PINK, ribbon(W), Column(rest.padding({ start: E, end: 12, top: 6, bottom: 12 }),
        tight ? null : label(PINK.ink, M.padding({ bottom: 2 }), room < 40), head(PINK, PSOFT, M),
        room >= 40 ? face(rest.padding({ vertical: 4 })) : Spacer(M.weight(1)),
        keys(PINK, PKEY2, M.padding({ top: 8 }), words, false)));
    }
    // WIDE, LOW: one row.
    if (H < 160) return shell(PINK, Row(rest.padding({ horizontal: E, vertical: 8 }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) },
      Column(M.weight(1), label(PINK.ink, M, true), big(v.hero, 28, PINK.ink)), add(PINK, M), poke(PKEY2, PINK.ink, true)));
    // WIDE: what she says beside the card of reminders, the keys along the foot.
    if (H < 280) {
      const foot = keys(PINK, PKEY2, M.fillMaxWidth().padding({ start: E, end: 16, top: 4, bottom: 8 }), true, true), top = H - 14 - 6 - 52;
      if (W < 300) return shell(PINK, ribbon(W), Column(rest.padding({ start: E, end: 16, top: 6 }),
        Row({ verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, big(v.hero, 28, PINK.ink, M.width(96)), say(v.line, 15, FontWeight.Normal, PSOFT, M.weight(1), { maxLines: 2 })),
        list(M.weight(1).fillMaxWidth().padding({ top: 4 }), PINK, PSOFT, PLATE, PCARD, top - 43, false)), foot);
      const roomFace = top - 22 - 82;
      return shell(PINK, ribbon(W), Row(rest.padding({ start: E, end: 16, top: 6 }), { horizontalArrangement: Arrangement.spacedBy(12) },
        Column(M.weight(1).fillMaxHeight(), top >= 104 ? label(PINK.ink, M.padding({ bottom: 2 }), roomFace < 44) : null, head(PINK, PSOFT, M), roomFace >= 44 ? face(rest.padding({ vertical: 4 })) : null),
        list(M.width(Math.round(W * 0.5)).fillMaxHeight(), PINK, PSOFT, PLATE, PCARD, top, true)), foot);
    }
    // TALL AND LARGE: what she says, her looking over the card (or beside her words), a week of cuddles, the reminders, the keys.
    const two = W < 250, bare = W < 160, headH = 102 * ctx.fontScale, keysH = 12 + 40 + E, pitch = two ? 64 : 48, n = two ? 2 : 3;
    const week = two ? H >= 480 : H >= 360, weekH = week ? 64 : 0, free = H - 14 - 8 - headH - keysH - weekH - 8;
    const herH = free - n * pitch >= 56 ? Math.min(two ? 96 : 140, free - n * pitch) : 0, beside = !two && !herH && W >= 330;
    const today = dayOf(ctx.now, ctx.timeZone), days = Array.from({ length: 7 }, (_, i) => today - 6 + i), counts = days.map(d => (s.days[d]?.p ?? 0) + (s.days[d]?.h ?? 0)), most = Math.max(1, ...counts);
    const strip = week ? Column(M.fillMaxWidth().padding({ horizontal: E, top: 8 }), { verticalArrangement: Arrangement.spacedBy(6) }, say((bare ? "Cuddles: " : "Cuddles this week: ") + counts.reduce((a, b) => a + b, 0), 15, FontWeight.Normal, SOFT),
      Row(M.fillMaxWidth().height(28), { verticalAlignment: Alignment.Bottom, horizontalArrangement: Arrangement.SpaceBetween }, days.map((d, i) => Box(M.size(12, Math.max(12, counts[i] / most * 28)).background(counts[i] > 0 || d === today ? O.key : SOFTKEY, CircleShape).semantics({ contentDescription: sayDay(d, ctx.locale, { weekday: "long" }) + ", " + counts[i] }))))) : null;
    const top = Row(M.fillMaxWidth().padding({ start: E, end: 16, top: 8 }), { verticalAlignment: Alignment.Bottom, horizontalArrangement: Arrangement.spacedBy(12) },
      Column(M.weight(1), label(O.ink), head(O, SOFT, M)), beside ? stand(M.size(132, 96), 120, 88, says, her(v.mood)) : null);
    return shell(O, ribbon(W), top, strip,
      herH ? stand(M.fillMaxWidth().height(herH).padding({ top: 4, horizontal: E }), 120, 88, says, her(v.mood)) : Spacer(M.height(8)),
      list(M.weight(1).fillMaxWidth().padding(bare ? { start: E, end: 8 } : { horizontal: 16 }), O, SOFT, LATE, bare ? null : CARD, free - herH, two),
      keys(O, SOFTKEY, M.fillMaxWidth().padding({ horizontal: 16, top: 12, bottom: E }), !two || W - 32 - 48 >= 85, !two));
  },
};
