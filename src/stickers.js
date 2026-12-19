// Which expressions exist in which outfit, and what to fall back to when one is missing.
window.STICKERS = (() => {
  const OUTFITS = {
    casual: ['sulk', 'surprised', 'think', 'kiss', 'sleepy', 'shy', 'angry', 'wave', 'content', 'happy', 'point', 'cry'],
    cozy: ['wave', 'sulk', 'cry', 'angry', 'think', 'surprised', 'happy', 'kiss', 'sleepy', 'point'],
    festive: ['wave', 'think', 'kiss', 'love', 'angry', 'sleep', 'content', 'point', 'laugh'],
  };

  const OUTFIT_NAMES = {
    casual: 'Lavender jacket',
    cozy: 'Cozy sweater',
    festive: 'Festive',
  };

  // Closest look-alike inside the same outfit first; only cross outfits when nothing fits.
  const CHAIN = {
    wave: ['wave', 'happy'],
    happy: ['happy', 'laugh', 'content'],
    laugh: ['laugh', 'happy'],
    kiss: ['kiss', 'love'],
    love: ['love', 'shy', 'kiss'],
    shy: ['shy', 'love', 'surprised'],
    think: ['think'],
    surprised: ['surprised', 'shy', 'love'],
    sulk: ['sulk', 'angry'],
    angry: ['angry', 'sulk'],
    cry: ['cry'],
    sleepy: ['sleepy', 'sleep'],
    sleep: ['sleep', 'sleepy'],
    content: ['content', 'happy'],
    point: ['point', 'wave'],
  };

  function src(outfit, expr) {
    const chain = CHAIN[expr] || [expr, 'happy'];
    for (const e of chain) if (OUTFITS[outfit]?.includes(e)) return `../assets/stickers/${outfit}_${e}.webp`;
    for (const o of Object.keys(OUTFITS)) {
      for (const e of chain) if (OUTFITS[o].includes(e)) return `../assets/stickers/${o}_${e}.webp`;
    }
    return `../assets/stickers/casual_happy.webp`;
  }

  function preload() {
    for (const [o, list] of Object.entries(OUTFITS)) {
      for (const e of list) {
        const img = new Image();
        img.src = `../assets/stickers/${o}_${e}.webp`;
      }
    }
  }

  return { OUTFITS, OUTFIT_NAMES, src, preload, list: Object.keys(OUTFITS) };
})();
