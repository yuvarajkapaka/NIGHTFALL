// Gothic village: a huge blood moon low behind a church clock tower, crooked
// houses, a graveyard, a swinging lantern and bats. By day, an overcast grey
// morning with crows. The church sits at the centre of the viewBox so portrait
// phones (which show roughly x 350–850) always see it.
import { useMemo } from 'react';
import { DriftClouds, Flyers, Fog, seeded, type SceneProps } from './shared';
import { ParticleCanvas } from './ParticleCanvas';

const BASE = 300;

function house(x: number, w: number, wallTop: number, peak: number): string {
  return `M${x} ${BASE}V${wallTop}L${x + w / 2} ${peak}L${x + w} ${wallTop}V${BASE}Z`;
}

function village(): { body: string; windows: [number, number][] } {
  let body = '';
  const windows: [number, number][] = [];
  const houses: [number, number, number, number][] = [
    [40, 90, 240, 200], [150, 80, 230, 186], [250, 100, 246, 196], [372, 74, 236, 190], [452, 78, 248, 208],
    [716, 76, 244, 204], [798, 86, 232, 184], [900, 96, 244, 196], [1010, 80, 236, 190], [1100, 100, 248, 202],
  ];
  for (const [x, w, top, peak] of houses) {
    body += house(x, w, top, peak);
    body += `M${x + w * 0.72} ${top - 6}v-${26 + (x % 3) * 6}h9V${top}Z`; // chimney
    windows.push([x + w * 0.3, top + 16], [x + w * 0.62, top + 30]);
  }
  // church: nave, tower, spire, pinnacles
  body += `M532 ${BASE}V214L566 176H634L668 214V${BASE}Z`;
  body += `M574 ${BASE}V92H626V${BASE}Z`;
  body += 'M570 94L600 8L630 94Z';
  body += 'M568 96v-16l4-8 4 8v16Z M624 96v-16l4-8 4 8v16Z';
  body += 'M598 8v-10h4v10Z M594 -2h12v3h-12Z';
  return { body, windows };
}

function graveyard(seed: number): string {
  const r = seeded(seed);
  let d = '';
  for (const [from, to] of [
    [360, 520],
    [690, 850],
  ]) {
    for (let x = from; x < to; x += 22 + r() * 18) {
      const h = 16 + r() * 18;
      if (r() < 0.45) d += `M${x - 1.5} ${BASE + 4}v-${h}h3v${h}Z M${x - 7} ${BASE + 4 - h * 0.72}h14v3h-14Z`;
      else d += `M${x - 6} ${BASE + 4}v-${h - 6}a6 6 0 0 1 12 0v${h - 6}Z`;
    }
  }
  // iron fence with spear tips
  for (let x = 330; x <= 870; x += 9) d += `M${x} ${BASE + 6}v-24l1.5-4 1.5 4v24Z`;
  d += `M330 ${BASE - 12}h543v2h-543Z`;
  return d;
}

export function GothicScene({ time, reduced }: SceneProps) {
  const night = time !== 'day';
  const v = useMemo(village, []);
  const graves = useMemo(() => graveyard(31), []);
  const fade = { transition: 'fill 2s ease, opacity 2s ease' };

  return (
    <>
      <ParticleCanvas reduced={reduced} starTop={0.42} mix={{ stars: time === 'night' ? 0.8 : 0 }} />

      {/* blood moon (a pale veiled sun by day) */}
      <div className="absolute bottom-[15vh] left-1/2 aspect-square w-[min(74vw,420px)] -translate-x-1/2">
        <div
          className="absolute inset-0 rounded-full transition-opacity duration-[2000ms]"
          style={{
            opacity: night ? 0.82 : 0,
            background: 'radial-gradient(circle at 42% 38%, #f3b07c 0%, #d2683f 38%, #9c3420 70%, #5e1a12 100%)',
            boxShadow: '0 0 80px 20px rgb(200 70 40 / 0.35), 0 0 200px 60px rgb(140 30 30 / 0.25)',
          }}
        />
        <div
          className="absolute inset-[18%] rounded-full transition-opacity duration-[2000ms]"
          style={{ opacity: night ? 0 : 0.55, background: 'radial-gradient(circle, rgb(255 255 255 / 0.9), rgb(255 255 255 / 0) 70%)' }}
        />
      </div>
      <DriftClouds color={night ? 'rgb(12 8 18 / 0.8)' : 'rgb(150 154 166 / 0.55)'} count={4} top={[40, 70]} />
      <DriftClouds color={night ? 'rgb(20 14 30 / 0.7)' : 'rgb(255 255 255 / 0.6)'} count={2} top={[4, 18]} />

      <Flyers kind="bat" count={5} color="#050308" visible={night && !reduced} />
      <Flyers kind="crow" count={4} color="#26272d" visible={!night && !reduced} />

      <svg className="absolute inset-x-0 bottom-0 h-[38vh] min-h-56 w-full" viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" aria-hidden>
        <defs>
          <filter id="gothGlow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* rolling hill behind the village */}
        <path d={`M-20 ${BASE}C200 236 420 262 600 248S1000 226 1220 262V320H-20Z`} fill={night ? '#160f22' : '#9095a2'} style={fade} />
        <path d={`${v.body}M-20 ${BASE}H1220V320H-20Z`} fill={night ? '#07050b' : '#4a4d57'} style={fade} />

        {/* lit windows + church glass */}
        <g style={{ opacity: night ? 1 : 0, ...fade }}>
          {v.windows.map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="7" height="10" rx="1" fill="#f0a24f" opacity={i % 3 ? 0.55 : 0.9} className={i % 5 === 0 ? 'nf-flicker' : undefined} style={{ animationDelay: `${-i}s` }} />
          ))}
          <path d="M556 290v-40a8 8 0 0 1 16 0v40Z M628 290v-40a8 8 0 0 1 16 0v40Z" fill="#c2412f" opacity="0.75" />
          <circle cx="600" cy="196" r="9" fill="#e0a040" opacity="0.8" />
        </g>

        {/* clock face */}
        <g style={fade}>
          <circle cx="600" cy="128" r="15" fill={night ? '#e8d7a8' : '#d9dbe0'} opacity={night ? 0.9 : 0.7} filter={night ? 'url(#gothGlow)' : undefined} />
          <path d="M600 128v-10M600 128l7 4" stroke="#07050b" strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* swinging lantern on the house right of the church */}
        <path d="M716 238h14v2h-12v6h-2z" fill={night ? '#07050b' : '#4a4d57'} style={fade} />
        <g className="nf-sway">
          <line x1="728" y1="240" x2="728" y2="252" stroke={night ? '#07050b' : '#4a4d57'} strokeWidth="1.5" />
          <path d="M722 252h12l-2 14h-8z" fill={night ? '#07050b' : '#4a4d57'} />
          <rect x="724.5" y="255" width="7" height="8" fill="#ffc16b" opacity={night ? 1 : 0.15} filter={night ? 'url(#gothGlow)' : undefined} className={night ? 'nf-flicker' : undefined} style={{ animationDuration: '5s' }} />
        </g>

        {/* graveyard + fence in the foreground */}
        <path d={graves} fill={night ? '#030206' : '#33353c'} style={fade} />
      </svg>

      <Fog density={night ? 0.8 : 0.6} tint={night ? 'rgb(140 110 170 / 0.3)' : 'rgb(236 238 242 / 0.65)'} />
    </>
  );
}
