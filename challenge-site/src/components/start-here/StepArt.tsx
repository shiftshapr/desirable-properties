import localFont from 'next/font/local';
import { F1 } from './food1';

const display = localFont({ src: '../../fonts/bricolage-grotesque-latin-wght-normal.woff2', weight: '200 800', display: 'swap' });
const T = { fontFamily: 'inherit', fontWeight: 800 } as const;

export function Frame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 320 150" role="img" aria-label={label} className={`${display.className} block h-auto w-full`}>
      <rect x={0} y={0} width={320} height={150} rx={12} fill={F1.surface} />
      {children}
    </svg>
  );
}

/** Step 1, get the idea: a layer lifts off a web page, with a play button for the 57-second launch. */
export function IdeaArt() {
  return (
    <Frame label="A layer lifting off a web page, with a play button: watch the 57-second launch">
      <rect x={70} y={92} width={180} height={44} rx={8} fill={F1.band} stroke={F1.line} />
      {[104, 116, 126].map((y, i) => (
        <rect key={y} x={84} y={y - 3} width={[120, 150, 90][i]} height={5} rx={2.5} fill={F1.line} />
      ))}
      <path d="M 96 40 L 262 40 L 240 92 L 58 92 Z" fill={F1.leafSoft} stroke={F1.leaf} strokeWidth={2} />
      <g className="transition-transform duration-300 group-hover:scale-110" style={{ transformOrigin: '160px 64px', transformBox: 'view-box' }}>
        <circle cx={160} cy={64} r={22} fill={F1.tomato} />
        <path d="M 153 52 L 172 64 L 153 76 Z" fill={F1.surface} />
      </g>
      <rect x={232} y={14} width={74} height={24} rx={12} fill={F1.seedSoft} stroke={F1.seed} />
      <text x={269} y={31} textAnchor="middle" fontSize={13} fill={F1.seed} style={T}>
        57 sec
      </text>
    </Frame>
  );
}

/** Step 2, come on Monday: a circle of people around the Monday call, one newcomer just arriving. */
export function MondayArt() {
  const seats = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    return { x: 160 + Math.cos(a) * 58, y: 76 + Math.sin(a) * 50 };
  });
  return (
    <Frame label="A circle of people around the Monday call, with a newcomer arriving to listen">
      <ellipse cx={160} cy={76} rx={58} ry={50} fill="none" stroke={F1.line} strokeWidth={2} strokeDasharray="3 6" />
      {seats.map((s, i) => (
        <g key={i}>
          <circle cx={s.x} cy={s.y - 6} r={7} fill={i % 2 ? F1.leaf : F1.seed} />
          <path d={`M ${s.x - 11} ${s.y + 11} Q ${s.x} ${s.y - 6} ${s.x + 11} ${s.y + 11} Z`} fill={i % 2 ? F1.leaf : F1.seed} />
        </g>
      ))}
      <rect x={136} y={56} width={48} height={42} rx={8} fill={F1.band} stroke={F1.sky} strokeWidth={2} />
      <rect x={136} y={56} width={48} height={14} rx={7} fill={F1.sky} />
      <text x={160} y={67} textAnchor="middle" fontSize={10} fill={F1.dark} style={T}>
        MON
      </text>
      <path d="M 150 84 q 10 -10 20 0" fill="none" stroke={F1.sky} strokeWidth={2.5} strokeLinecap="round" />
      {/* the newcomer, welcome to just listen */}
      <g className="transition-transform duration-300 group-hover:-translate-x-3">
        <circle cx={268} cy={68} r={7} fill={F1.tomato} />
        <path d="M 257 85 Q 268 68 279 85 Z" fill={F1.tomato} />
        <path d="M 252 76 l -14 0 m 5 -5 l -5 5 l 5 5" fill="none" stroke={F1.tomato} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        <text x={268} y={104} textAnchor="middle" fontSize={12} fill={F1.tomato} style={T}>
          you
        </text>
      </g>
    </Frame>
  );
}

/** Step 3, say one small yes: a note, a ballot tick and a comment, each a few minutes. */
export function YesArt() {
  return (
    <Frame label="Three small ways to say yes: a note to the meeting, a tick on the ballot, a comment on the book">
      <g transform="rotate(-6 92 78)">
        <rect x={56} y={40} width={72} height={78} rx={6} fill={F1.seedSoft} stroke={F1.seed} strokeWidth={2} />
        {[58, 72, 86].map((y) => (
          <rect key={y} x={66} y={y} width={52} height={5} rx={2.5} fill={F1.seed} opacity={0.6} />
        ))}
        <text x={92} y={108} textAnchor="middle" fontSize={11} fill={F1.seed} style={T}>
          note
        </text>
      </g>
      <g className="transition-transform duration-300 group-hover:-translate-y-1.5">
        <rect x={130} y={30} width={60} height={84} rx={8} fill={F1.leafSoft} stroke={F1.leaf} strokeWidth={2} />
        <rect x={142} y={46} width={36} height={36} rx={6} fill={F1.surface} stroke={F1.leaf} strokeWidth={2} />
        <path d="M 148 64 l 8 8 l 16 -18" fill="none" stroke={F1.leaf} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        <text x={160} y={104} textAnchor="middle" fontSize={11} fill={F1.leaf} style={T}>
          vote
        </text>
      </g>
      <g transform="rotate(6 228 78)">
        <path d="M 196 44 h 66 a 8 8 0 0 1 8 8 v 40 a 8 8 0 0 1 -8 8 h -38 l -14 14 v -14 h -14 a 8 8 0 0 1 -8 -8 v -40 a 8 8 0 0 1 8 -8 z" fill={F1.skySoft} stroke={F1.sky} strokeWidth={2} />
        {[60, 74].map((y) => (
          <rect key={y} x={204} y={y} width={52} height={5} rx={2.5} fill={F1.sky} opacity={0.6} />
        ))}
        <text x={230} y={94} textAnchor="middle" fontSize={11} fill={F1.sky} style={T}>
          comment
        </text>
      </g>
    </Frame>
  );
}
