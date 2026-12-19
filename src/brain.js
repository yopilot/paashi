// Understanding what you type: reminder times, notes, and moods.
window.BRAIN = (() => {
  const WORDNUM = {
    a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty-five': 45, fortyfive: 45, sixty: 60, couple: 2, few: 3,
  };

  const UNIT = (u) => {
    u = u.toLowerCase();
    if (u.startsWith('s')) return 1000;
    if (u.startsWith('h')) return 3600 * 1000;
    if (u.startsWith('d')) return 24 * 3600 * 1000;
    return 60 * 1000;
  };

  const num = (s) => {
    s = String(s).toLowerCase();
    if (s in WORDNUM) return WORDNUM[s];
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : null;
  };

  function atTime(base, h, m, ampm, forceDay) {
    const d = new Date(base);
    d.setSeconds(0, 0);
    let hour = h;
    if (ampm) {
      ampm = ampm.toLowerCase();
      if (ampm.startsWith('p') && hour < 12) hour += 12;
      if (ampm.startsWith('a') && hour === 12) hour = 0;
    }
    d.setHours(hour, m || 0);
    if (forceDay === 'tomorrow') {
      d.setDate(d.getDate() + 1);
      return d;
    }
    if (d <= base && !ampm && hour < 12) {
      d.setHours(hour + 12);
      if (d > base) return d;
      d.setHours(hour);
    }
    if (d <= base) d.setDate(d.getDate() + 1);
    return d;
  }

  // Finds a time phrase in text. Returns { due: Date|null, rest: text without the phrase }.
  function parseWhen(text, now = new Date()) {
    let t = ' ' + text + ' ';
    let due = null;
    const cut = (m) => { t = t.replace(m[0], ' '); };
    let m;

    if ((m = t.match(/\b(?:in|after)\s+half\s+an?\s+hour\b/i))) {
      due = new Date(+now + 30 * 60000); cut(m);
    } else if ((m = t.match(/\b(?:in|after)\s+(\d+(?:\.\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|sixty|couple|few)\s*(?:of\s+)?(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d)\b(?:\s*(?:and\s*)?(\d+)\s*(minutes?|mins?|m)\b)?/i))) {
      const n = num(m[1]);
      if (n != null) {
        let ms = n * UNIT(m[2]);
        if (m[3]) ms += Number(m[3]) * 60000;
        due = new Date(+now + ms); cut(m);
      }
    } else if ((m = t.match(/\b(\d+)\s*(minutes?|mins?|hours?|hrs?)\s+(?:se|baad|later|from now)\b/i))) {
      due = new Date(+now + Number(m[1]) * UNIT(m[2])); cut(m);
    }

    if (!due) {
      let day = null;
      const tm = t.match(/\btomorrow\b|\bkal\b/i);
      if (tm) { day = 'tomorrow'; t = t.replace(tm[0], ' '); }

      if ((m = t.match(/\b(?:at|by|@)\s*(\d{1,2})(?::|\.)?(\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?\b/i)) ||
          (m = t.match(/\b(\d{1,2})(?::|\.)(\d{2})\s*(am|pm)?\b/i)) ||
          (m = t.match(/\b(\d{1,2})\s*(am|pm)\b/i))) {
        let h, mm, ap;
        if (m.length === 3) { h = +m[1]; mm = 0; ap = m[2]; } else { h = +m[1]; mm = m[2] ? +m[2] : 0; ap = m[3]; }
        if (h <= 23 && mm <= 59) { due = atTime(now, h, mm, ap, day); cut(m); }
      } else if ((m = t.match(/\b(tonight|this evening|in the evening|evening|this afternoon|afternoon|in the morning|morning|noon|midnight|raat ko|shaam ko)\b/i))) {
        const w = m[1].toLowerCase();
        const H = /night|raat/.test(w) ? 21 : /evening|shaam/.test(w) ? 18 : /afternoon/.test(w) ? 15 : /noon/.test(w) ? 12 : /midnight/.test(w) ? 0 : 9;
        due = atTime(now, H, 0, null, day);
        if (!day && H < 12 && /morning/.test(w)) due = atTime(now, H, 0, 'am', null);
        cut(m);
      } else if (day) {
        due = atTime(now, 9, 0, 'am', 'tomorrow');
      }
    }

    const rest = t.replace(/\s+/g, ' ')
      .replace(/^\s*(to|that|about)\s+/i, '')
      .replace(/\s+(to|at|on|by|in)\s*$/i, '')
      .trim();
    return { due, rest };
  }

  function fmtTime(d) {
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  // Human phrase for a due time: "in 20 minutes", "at 5:30 PM", "tomorrow at 9:00 AM".
  function whenLabel(due, now = new Date()) {
    if (!due) return '';
    const diff = +due - +now;
    if (diff < 60 * 60000 && diff > 0) {
      const mins = Math.max(1, Math.round(diff / 60000));
      return `in ${mins} minute${mins === 1 ? '' : 's'}`;
    }
    const sameDay = due.toDateString() === now.toDateString();
    const tmr = new Date(now); tmr.setDate(tmr.getDate() + 1);
    if (sameDay) return `at ${fmtTime(due)}`;
    if (due.toDateString() === tmr.toDateString()) return `tomorrow at ${fmtTime(due)}`;
    return `on ${due.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} at ${fmtTime(due)}`;
  }

  // Short chip text for a task's due time.
  function dueChip(dueMs, now = Date.now()) {
    if (!dueMs) return '';
    const diff = dueMs - now;
    const d = new Date(dueMs);
    if (diff < 0) {
      const mins = Math.round(-diff / 60000);
      if (mins < 60) return mins <= 0 ? 'now' : `${mins}m late`;
      if (mins < 24 * 60) return `${Math.round(mins / 60)}h late`;
      return 'overdue';
    }
    if (diff < 60 * 60000) return `in ${Math.max(1, Math.round(diff / 60000))}m`;
    const today = new Date(now).toDateString() === d.toDateString();
    if (today) return fmtTime(d);
    const tmr = new Date(now); tmr.setDate(tmr.getDate() + 1);
    if (tmr.toDateString() === d.toDateString()) return 'tmrw ' + fmtTime(d);
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' ' + fmtTime(d);
  }

  const INTENTS = [
    ['sorry', /\b(sorry|sowwy|sorryy+|maaf|my bad|forgive me|apologi[sz]e)\b/i],
    ['tease', /\b(you('?re| are)?\s+(so\s+|such\s+an?\s+|an?\s+)?(ugly|stupid|dumb|annoying|boring|fat|idiot|pagal|weird))\b|\b(hate you|shut up|pagal|idiot)\b/i],
    ['love', /(i\s*(really\s*)?(love|luv)\s*(you|u)|love\s*(you|u)|\bily\b|pyaar|i\s*adore\s*you)/i],
    ['miss', /\b(miss(ed)?\s*(you|u)|yaad)/i],
    ['kiss', /\b(kiss|mwah|chumma|smooch)\b|😘|😚/i],
    ['hug', /\b(hug|cuddle|jhappi)\b|🤗/i],
    ['compliment', /\b(cute|beautiful|pretty|gorgeous|hot|lovely|sundar|adorable|sexy|stunning|qt)\b/i],
    ['goodnight', /\b(good\s*night|gn|going to (sleep|bed)|sleep now|so\s*(raha|rahi|jata))\b/i],
    ['morning', /\b(good\s*morning|gm)\b/i],
    ['how', /\b(how are (you|u)|how r u|kaise ho|kaisi ho|how('?s| is) it going|wyd|what are you doing|kya kar rahi)\b/i],
    ['hungry', /\b(hungry|bhook|bhukh|starving)\b/i],
    ['tired', /\b(tired|exhausted|sleepy|thak)/i],
    ['sad', /\b(sad|upset|depressed|crying|bad day|stressed|anxious|lonely|dukhi)\b/i],
    ['bored', /\b(bored|bore ho)/i],
    ['joke', /\b(joke|make me laugh|funny)\b/i],
    ['thanks', /\b(thank|thanks|thx|ty|shukriya|dhanyavad)\b/i],
    ['name', /\b(your name|who are you|tera naam|tumhara naam)\b/i],
    ['dance', /\b(dance|naach)/i],
    ['outfit', /\b(outfit|clothes|dress|kapde)\b/i],
    ['rps', /\b(rock|paper|scissors|rps|game|play)\b/i],
    ['chocolate', /\b(chocolate|gift|present)\b|🍫/i],
    ['time', /\b(what time|time is it|kitne baje)\b/i],
    ['tasks', /\b(my tasks|to-?do|task list|what'?s (due|pending)|anything (due|pending)|reminders)\b/i],
    ['hi', /^\s*(hi+|hey+|hello+|yo|oye|hola|sup)\b/i],
  ];

  function understand(raw) {
    const text = raw.trim();
    let m;
    if ((m = text.match(/\b(?:remind\s+me|set\s+(?:a\s+)?reminder|reminder|remind)\b[\s:,-]*(?:for\s+)?(.*)$/i))) {
      const { due, rest } = parseWhen(m[1]);
      return { intent: 'remind', text: tidy(rest), due };
    }
    if ((m = text.match(/^(?:add\s+(?:a\s+)?task|todo|to-do|task)\b[\s:,-]*(.+)$/i))) {
      const { due, rest } = parseWhen(m[1]);
      return { intent: 'remind', text: tidy(rest), due };
    }
    if ((m = text.match(/^(?:note|save\s+(?:a\s+)?note|write\s+(?:this\s+)?down|remember(?:\s+that)?)\b[\s:,-]*(.+)$/i))) {
      return { intent: 'note', text: m[1].trim() };
    }
    for (const [intent, re] of INTENTS) if (re.test(text)) return { intent, text };
    return { intent: 'unknown', text };
  }

  function tidy(s) {
    s = s.replace(/^\s*(to|that|about)\s+/i, '').trim();
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  return { parseWhen, whenLabel, dueChip, understand, fmtTime };
})();
