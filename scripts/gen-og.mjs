// Renders the link-preview card (client/public/og.jpg, 1200×630) with headless
// Chrome. Run after changing the design:  node scripts/gen-og.mjs
// Set CHROME=/path/to/chrome if it isn't found automatically.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const font = (w) => pathToFileURL(join(root, `node_modules/@fontsource/cinzel/files/cinzel-latin-${w}-normal.woff2`)).href;
const out = join(root, 'client/public/og.jpg'); // JPEG keeps it well under WhatsApp's ~300 KB preview limit

const chrome =
  process.env.CHROME ??
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].find(existsSync);
if (!chrome) throw new Error('Chrome not found; set CHROME=/path/to/chrome');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Cinzel; font-weight: 800; src: url(${font(800)}); }
@font-face { font-family: Cinzel; font-weight: 600; src: url(${font(600)}); }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; overflow: hidden; position: relative; font-family: Cinzel, serif;
  background: radial-gradient(60% 50% at 80% 8%, rgb(233 216 166 / .18), transparent 70%),
              linear-gradient(180deg, #04070c 0%, #0a1420 45%, #12202e 72%, #06080c 100%); }
svg.city { position: absolute; inset: auto 0 0 0; width: 1200px; height: 330px; }
.title { position: absolute; top: 120px; width: 100%; text-align: center; color: #f4f1ea; font-weight: 800;
  font-size: 150px; letter-spacing: .08em; text-shadow: 0 0 40px rgb(233 216 166 / .35), 0 8px 40px rgb(0 0 0 / .9); }
.tag { position: absolute; top: 300px; width: 100%; text-align: center; color: #e9d8a6; font-weight: 600;
  font-size: 28px; letter-spacing: .32em; text-shadow: 0 2px 12px #000; }
.sub { position: absolute; top: 352px; width: 100%; text-align: center; color: rgb(241 241 241 / .78);
  font: 500 24px/1 system-ui, 'Segoe UI', sans-serif; letter-spacing: .04em; text-shadow: 0 2px 10px #000; }
.dots { position: absolute; top: 400px; width: 100%; display: flex; justify-content: center; gap: 16px; }
.dots i { width: 14px; height: 14px; border-radius: 50%; box-shadow: 0 0 14px currentColor; }
.vignette { position: absolute; inset: 0; background: radial-gradient(120% 90% at 50% 40%, transparent 55%, rgb(0 0 0 / .6) 100%); }
</style></head><body>
<svg class="city" viewBox="0 0 1200 330" id="city"></svg>
<div class="vignette"></div>
<div class="title">NIGHTFALL</div>
<div class="tag">THE VILLAGE SLEEPS · THE MAFIA HUNTS</div>
<div class="sub">A real-time Mafia party game for 5–12 friends, on your phones</div>
<div class="dots"><i style="color:#D62839;background:#D62839"></i><i style="color:#2EC4B6;background:#2EC4B6"></i><i style="color:#4CC9F0;background:#4CC9F0"></i><i style="color:#E9D8A6;background:#E9D8A6"></i><i style="color:#9D4EDD;background:#9D4EDD"></i></div>
<script>
  let a = 7; const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  const G = 300, svg = document.getElementById('city'); let s = '';
  const row = (minW, maxW, minH, maxH, fill, lit, op) => {
    let d = '', w = '';
    for (let x = -10; x < 1210;) {
      const bw = minW + r() * (maxW - minW), top = G - (minH + r() * (maxH - minH));
      d += 'M' + x + ' ' + G + 'V' + top + 'H' + (x + bw) + 'V' + G + 'Z';
      for (let wx = x + 8; wx < x + bw - 10; wx += 14) for (let wy = top + 14; wy < G - 14; wy += 20)
        if (r() < lit) w += '<rect x="' + wx + '" y="' + wy + '" width="6" height="9" fill="' + (r() < .12 ? '#86b6ff' : '#f6b866') + '"/>';
      x += bw + 2;
    }
    return '<path d="' + d + '" fill="' + fill + '"/><g opacity="' + op + '">' + w + '</g>';
  };
  s += row(60, 130, 110, 230, '#0d1722', .07, .5);
  s += row(90, 160, 60, 150, '#04060a', .13, .9);
  // street, lamp and cone, neon sign, rain
  s += '<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".45"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></linearGradient>' +
       '<filter id="g"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
  s += '<rect x="0" y="' + G + '" width="1200" height="30" fill="#05080c"/>';
  s += '<rect x="168" y="150" width="5" height="150" fill="#020304"/><path d="M170 154q0-12 24-12h6v6h-6q-18 0-18 6z" fill="#020304"/><path d="M192 146h18l-4 10h-10z" fill="#020304"/>';
  s += '<path d="M196 158h10l60 142h-130z" fill="url(#c)"/><circle cx="201" cy="158" r="14" fill="#ffd894" opacity=".5" filter="url(#g)"/>';
  s += '<g filter="url(#g)"><rect x="1010" y="120" width="34" height="120" rx="3" fill="#0a0507" stroke="#ff3355" stroke-width="2"/>';
  'HOTEL'.split('').forEach((ch, i) => { s += '<text x="1027" y="' + (146 + i * 22) + '" text-anchor="middle" font-size="18" font-weight="800" font-family="Cinzel" fill="#ff4d6a">' + ch + '</text>'; });
  s += '</g><rect x="1012" y="' + (G + 3) + '" width="30" height="24" fill="#ff3355" opacity=".45" filter="url(#g)"/><rect x="186" y="' + (G + 3) + '" width="30" height="24" fill="#ffcf7a" opacity=".45" filter="url(#g)"/>';
  svg.innerHTML = s;
  // rain over the whole card
  const rain = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  rain.setAttribute('style', 'position:absolute;inset:0;width:1200px;height:630px'); let lines = '';
  for (let i = 0; i < 170; i++) { const x = r() * 1260, y = r() * 630, l = 12 + r() * 16; lines += '<line x1="' + x + '" y1="' + y + '" x2="' + (x + l * .18) + '" y2="' + (y - l) + '" stroke="rgb(200 215 235 / .28)" stroke-width="1"/>'; }
  rain.innerHTML = lines; document.body.insertBefore(rain, document.querySelector('.vignette'));
</script></body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'nightfall-og-'));
const page = join(dir, 'card.html');
writeFileSync(page, html);
execFileSync(chrome, [
  '--headless=new',
  '--disable-gpu',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
  '--window-size=1200,630',
  '--virtual-time-budget=3000',
  '--allow-file-access-from-files',
  `--user-data-dir=${join(dir, 'profile')}`,
  `--screenshot=${out}`,
  pathToFileURL(page).href,
]);
console.log('wrote', out);
