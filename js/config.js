/* ------------------------------------------------------------------
   PERSONALIZE YOUR CAKE HERE
   ------------------------------------------------------------------
   Change the values below to personalise Nashai's cake.
   ------------------------------------------------------------------ */
window.CAKE_CONFIG = {
  name: 'Nashai',        // her name (shown on the tag, cake, song and note)
  age: 21,               // her age, or 0 / null to hide it everywhere
  candles: 0,            // 0 = automatic (age if <= 12, otherwise 7), or 1..16
  from: 'me',            // your name / signature on the note
  note: "I wish I could be there to watch you blow these out. Light them up, make a wish, and know that I'm cheering for you from wherever I am. Happy birthday, my love. Here's to every single moment still ahead of us. ♥",
  date: '',              // optional 'YYYY-MM-DD' — seals the cake with a countdown until midnight
};

/* Everything visual lives in this palette. Tweak freely. */
window.CAKE_PALETTE = {
  wall: '#5a2633', wallLight: '#74394a', wallDark: '#3d1720',
  wainscot: '#431a24', trim: '#d4a64a',
  ink: '#24110f', cream: '#fbeee4', night: '#0d0607', smoke: '#e6dad6',
  paper: '#fbefe6', paperInk: '#3a1a1e',
  accent: '#e8728a', accent2: '#f0b45c', accent3: '#b5304f',
  table: '#e9d3c3', tableLight: '#f8ece2', tableDark: '#c4a691',
  balloons: ['#f2b5b9', '#b5304f', '#f0c86a', '#fbeee4', '#e8728a', '#8fae93'],
  bunting: ['#f2b5b9', '#b5304f', '#fbeee4', '#f0c86a', '#e8728a', '#8fae93'],
  confetti: ['#f2b5b9', '#e8728a', '#f0c86a', '#fbeee4', '#b5304f', '#8fae93'],
  cake: {
    body: '#f0a3b2', bodyLight: '#fbd0d8', bodyShade: '#b9617a',
    top: '#d2354f', topLight: '#f2707f',
    drip: '#d2354f', dripLight: '#ff8f98', dripShade: '#8a1a30',
    cream: '#fff6ef', creamShade: '#e2bfb6', cherry: '#a8142c',
    writing: '#b8284c',
    sprinkles: ['#f0c86a', '#fff6ef', '#8fae93', '#ffd0d6', '#f4a782'],
    stand: '#f3e2d3', standLight: '#fff8f0', standShade: '#bfa08e',
  },
  candles: [
    { body: '#fbeee4', stripe: '#e8728a' },
    { body: '#f2b5b9', stripe: '#fff6ef' },
    { body: '#f0c86a', stripe: '#fbeee4' },
    { body: '#8fae93', stripe: '#fbeee4' },
  ],
  gifts: [
    { box: '#f2b5b9', ribbon: '#b5304f' },
    { box: '#f0c86a', ribbon: '#fbeee4' },
    { box: '#8fae93', ribbon: '#e8728a' },
  ],
  neon: '#ff6f96',
  neonGlow: '#ffbfd0',
  bulbGlow: '#ffc8a0',
  matchbox: '#b5304f',
  foil: '#e0ad5a',
  balloonHi: '#fff7f2',
};

/* ------------------------------------------------------------------
   Link encoding: #c=<base64url JSON> keeps all personal details in the
   URL fragment, which browsers never send to a server.
   ------------------------------------------------------------------ */
window.CAKE_LINK = {
  encode(o) {
    const bytes = new TextEncoder().encode(JSON.stringify(o));
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  decode(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    const bin = atob(s);
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  },
  read() {
    const h = location.hash.slice(1);
    if (!h) return {};
    if (h === 'demo') return {};
    const m = h.match(/(?:^|&)c=([^&]+)/);
    if (!m) return {};
    try { return window.CAKE_LINK.decode(m[1]); } catch (e) { return {}; }
  },
};
