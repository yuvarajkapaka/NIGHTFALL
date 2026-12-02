// The original look: starry sky, drifting moon, fog and village rooftops.
import { Fog, Moon, Sun, type SceneProps } from './shared';
import { ParticleCanvas } from './ParticleCanvas';

const WINDOWS = [
  [178, 98],
  [258, 74],
  [452, 100],
  [622, 86],
  [790, 70],
  [905, 98],
  [1050, 102],
];

export function VillageScene({ time, reduced }: SceneProps) {
  const night = time === 'night';
  return (
    <>
      <ParticleCanvas reduced={reduced} mix={{ stars: night ? 1 : 0, dust: time === 'day' ? 1 : time === 'end' ? 0.5 : 0 }} />
      <Moon visible={night} reduced={reduced} />
      <Sun visible={time === 'day'} reduced={reduced} />
      <svg className="absolute inset-x-0 bottom-0 h-[16vh] min-h-24 w-full" viewBox="0 0 1200 160" preserveAspectRatio="xMidYMax slice" aria-hidden>
        <path
          style={{ transition: 'fill 2s ease' }}
          fill={time === 'day' ? '#5a2a2a' : '#03030a'}
          d="M0 160V112l40-24 40 24v-16h30V70l38-30 38 30v42h24V88l52-36 52 36v24h20V60h14V40h10v20h14v52h36V92l46-34 46 34v20h28V76l34-26 34 26v36h22V98l40-28 40 28v14h30V58l50-34 50 34v54h24V84l36-26 36 26v28h40V96l44-32 44 32v16h40V80l30-22 30 22v80z"
        />
        {WINDOWS.map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="8" height="10" rx="1" fill="#F4A261" style={{ opacity: night ? (i % 3 === 0 ? 0.9 : 0.55) : 0.2, transition: 'opacity 2s ease' }} />
        ))}
      </svg>
      <Fog density={night ? 1 : time === 'day' ? 0.35 : 0.5} tint={time === 'day' ? 'rgb(255 236 210 / 0.7)' : 'rgb(150 150 200 / 0.35)'} />
    </>
  );
}
