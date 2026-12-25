# A birthday cake for Nashai 🎂

A self-contained, hand-painted birthday website inspired by
[open-when-ready.pages.dev/#demo](https://open-when-ready.pages.dev/#demo).
No build step, no dependencies, no API keys, no server — just static HTML/CSS/JS.

Personalised for **Nashai**, turning **21** — edit `js/config.js` if you ever want to change the name, age, note, or colours.

## What happens when she opens it

1. A swinging paper gift tag with Nashai's name — she taps to come in.
2. Fairy lights chase on and the cake rises out of the dark.
3. She strikes a match from the matchbox and drags it over the candle wicks to light each candle (planted upright in the icing).
4. "Close your eyes. Make a wish." → "Wish made".
5. **She actually blows out the candles into her microphone** (real breath detection: noise-floor calibration, flatness/low-frequency scoring, 0.7s sustain). Press-and-hold or tap the **"tap to blow"** button always works as a fallback, and the mic is never recorded or uploaded.
6. Curtains of confetti, party cannons, a flickering neon sign with her name, and a synthesized jazzy *Happy Birthday* with word-by-word karaoke lyrics.
7. A foil "21" balloon delivers an envelope; popping it reveals a handwritten, typed-out note.
8. Free play: pop balloons, open presents, sparkle confetti, or light the candles again.

## Customising

Everything personal lives at the top of **`js/config.js`**:

```js
window.CAKE_CONFIG = {
  name: 'Nashai',
  age: 21,                 // 0 or null hides the age everywhere
  candles: 0,              // 0 = auto (age if <= 12, otherwise 7), or 1..16
  from: 'me',
  note: 'your message here',
  date: '',                // 'YYYY-MM-DD' seals the cake with a countdown until midnight
};
```

Colours, cake flavours and balloons can all be changed in `window.CAKE_PALETTE` in the same file.

## Hosting / sharing

Upload the whole folder to any static host (Cloudflare Pages, Netlify, GitHub Pages, Vercel, etc.) and open `index.html`.

- **Microphone access requires HTTPS or `localhost`.** On `file://` or plain `http://` the mic won't work, but tapping/holding the blow button still does.
- Inside Instagram / TikTok / Facebook / WhatsApp in-app browsers the mic is usually blocked, so the page shows a small heads-up with a "copy link" button so she can open it in Safari or Chrome.
- To test locally: `python -m http.server 8000` in this folder, then visit `http://localhost:8000/`.

### Handy URL options

- `index.html?auto` — skip the gift tag automatically (handy for testing).
- `index.html?iab` — force the in-app-browser notice for testing.
- `index.html#c=<base64url JSON>` — optional shareable personalisation in the URL (kept in the fragment, never sent to a server).

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The page and all UI layers |
| `css/style.css` | Styling, handwritten typography, animations |
| `js/config.js` | Nashai's details, colour palette, link encode/decode |
| `js/paint.js` | Seeded RNG, colour and painterly canvas helpers |
| `js/art.js` | Procedurally painted room, cake, candles, balloons, gifts, matchbox, confetti |
| `js/audio.js` | All sound synthesized with Web Audio (including the birthday song + lyric timings) |
| `js/mic.js` | Breath/blow detection |
| `js/app.js` | Layout, story state machine, physics, particles and input |

Fonts (Caveat, Caveat Brush, Bowlby One SC) load from Google Fonts; everything falls back gracefully to system handwriting fonts offline.
