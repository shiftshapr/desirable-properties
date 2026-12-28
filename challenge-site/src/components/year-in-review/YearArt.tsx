import { Frame } from '@/components/start-here/StepArt';
import { F1 } from '@/components/start-here/food1';

/** Pictures for the four things on /2026, in the same style as the three steps on Start here (food-1, dark tokens). */
const B = { fontFamily: 'inherit', fontWeight: 800 } as const;
const GROW = 'transition-transform duration-300 group-hover:-translate-y-1.5';

function Person({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g>
      <circle cx={x} cy={y - 7} r={7.5} fill={fill} />
      <path d={`M ${x - 12} ${y + 13} Q ${x} ${y - 5} ${x + 12} ${y + 13} Z`} fill={fill} />
    </g>
  );
}

function Lines({ x, y, widths, fill, gap = 12 }: { x: number; y: number; widths: number[]; fill: string; gap?: number }) {
  return (
    <>
      {widths.map((w, i) => (
        <rect key={i} x={x} y={y + i * gap} width={w} height={5} rx={2.5} fill={fill} opacity={0.65} />
      ))}
    </>
  );
}

/** 1. The book: open, with its count and three of its subjects. */
export function BookArt() {
  const tags = [
    { x: 24, y: 24, w: 74, label: 'privacy', color: F1.sky, soft: F1.skySoft },
    { x: 220, y: 18, w: 86, label: 'AI and you', color: F1.tomato, soft: F1.surface },
    { x: 226, y: 104, w: 80, label: 'fair rules', color: F1.leaf, soft: F1.leafSoft },
  ];
  return (
    <Frame label="An open book of 24 answers, on subjects like privacy, AI and fair rules">
      <path d="M 160 48 Q 128 32 92 42 L 92 118 Q 128 108 160 124 Z" fill={F1.seedSoft} stroke={F1.seed} strokeWidth={2} strokeLinejoin="round" />
      <path d="M 160 48 Q 192 32 228 42 L 228 118 Q 192 108 160 124 Z" fill={F1.seedSoft} stroke={F1.seed} strokeWidth={2} strokeLinejoin="round" />
      <text x={126} y={90} textAnchor="middle" fontSize={32} fill={F1.seed} style={B}>
        24
      </text>
      <Lines x={174} y={64} widths={[38, 42, 30, 40]} fill={F1.seed} />
      <g className={GROW}>
        {tags.map((t) => (
          <g key={t.label}>
            <rect x={t.x} y={t.y} width={t.w} height={24} rx={12} fill={t.soft} stroke={t.color} strokeWidth={1.5} />
            <text x={t.x + t.w / 2} y={t.y + 16.5} textAnchor="middle" fontSize={12} fill={t.color} style={B}>
              {t.label}
            </text>
          </g>
        ))}
      </g>
    </Frame>
  );
}

/** 2. Canopi: a web page with the conversation about it alongside. */
export function BesideArt() {
  return (
    <Frame label="A web page with a conversation about it open beside it">
      <rect x={36} y={24} width={138} height={102} rx={8} fill={F1.band} stroke={F1.line} strokeWidth={2} />
      <circle cx={48} cy={35} r={3} fill={F1.line} />
      <circle cx={58} cy={35} r={3} fill={F1.line} />
      <Lines x={50} y={52} widths={[104, 88]} fill={F1.muted} />
      <rect x={46} y={74} width={112} height={14} rx={4} fill={F1.seedSoft} stroke={F1.seed} />
      <Lines x={50} y={78.5} widths={[96]} fill={F1.seed} />
      <Lines x={50} y={100} widths={[100, 62]} fill={F1.muted} />
      <path d="M 160 81 H 192" stroke={F1.seed} strokeWidth={2} strokeDasharray="3 5" strokeLinecap="round" />
      <g className={GROW}>
        <path d="M 200 28 h 76 a 8 8 0 0 1 8 8 v 22 a 8 8 0 0 1 -8 8 h -66 l -12 10 v -10 a 8 8 0 0 1 -6 -8 v -22 a 8 8 0 0 1 8 -8 z" fill={F1.skySoft} stroke={F1.sky} strokeWidth={2} />
        <Lines x={204} y={39} widths={[66, 44]} fill={F1.sky} />
        <path d="M 212 84 h 68 a 8 8 0 0 1 8 8 v 18 a 8 8 0 0 1 -6 8 v 10 l -12 -10 h -58 a 8 8 0 0 1 -8 -8 v -18 a 8 8 0 0 1 8 -8 z" fill={F1.leafSoft} stroke={F1.leaf} strokeWidth={2} />
        <Lines x={216} y={95} widths={[58, 40]} fill={F1.leaf} />
      </g>
    </Frame>
  );
}

/** 3. The vote: a ticked ballot going into the box. */
export function BallotArt() {
  return (
    <Frame label="A ticked ballot going into a ballot box, with people around it">
      <Person x={62} y={106} fill={F1.sky} />
      <Person x={92} y={114} fill={F1.seed} />
      <Person x={228} y={114} fill={F1.leaf} />
      <Person x={258} y={106} fill={F1.tomato} />
      <g className={GROW}>
        <rect x={136} y={16} width={48} height={60} rx={6} fill={F1.leafSoft} stroke={F1.leaf} strokeWidth={2} />
        <path d="M 147 42 l 9 9 l 17 -20" fill="none" stroke={F1.leaf} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <rect x={116} y={74} width={88} height={56} rx={8} fill={F1.band} stroke={F1.ink} strokeOpacity={0.55} strokeWidth={2} />
      <rect x={130} y={70} width={60} height={8} rx={4} fill={F1.ink} />
      <text x={160} y={108} textAnchor="middle" fontSize={14} fill={F1.ink} style={B}>
        weekly
      </text>
    </Frame>
  );
}

/** 4. Learning together: a small group and the certificate. */
export function LearnArt() {
  return (
    <Frame label="A small group learning together, and the certificate they earn">
      <path d="M 40 112 Q 88 132 136 112" fill="none" stroke={F1.line} strokeWidth={2} strokeDasharray="3 6" />
      <Person x={52} y={92} fill={F1.leaf} />
      <Person x={88} y={102} fill={F1.sky} />
      <Person x={124} y={92} fill={F1.tomato} />
      <rect x={58} y={24} width={60} height={34} rx={6} fill={F1.skySoft} stroke={F1.sky} strokeWidth={2} />
      <Lines x={68} y={35} widths={[40, 28]} fill={F1.sky} />
      <path d="M 150 82 h 22 m -7 -7 l 7 7 l -7 7" fill="none" stroke={F1.muted} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      <g className={GROW}>
        <rect x={188} y={36} width={98} height={70} rx={6} fill={F1.seedSoft} stroke={F1.seed} strokeWidth={2} />
        <text x={237} y={60} textAnchor="middle" fontSize={14} fill={F1.seed} style={B}>
          Level 1
        </text>
        <Lines x={206} y={70} widths={[62, 40]} fill={F1.seed} />
        <path d="M 262 104 l -7 24 l 11 -7 l 11 7 l -5 -24 z" fill={F1.tomato} />
        <circle cx={266} cy={100} r={12} fill={F1.seed} />
        <circle cx={266} cy={100} r={6} fill={F1.seedSoft} />
      </g>
    </Frame>
  );
}

/** The hero: twelve months around one page, with people joining along the way. */
export function YearRing({ className }: { className?: string }) {
  const months = 'JFMAMJJASOND'.split('').map((m, i) => {
    const a = (Math.PI * 2 * i) / 12 - Math.PI / 2;
    return { m, i, x: 200 + Math.cos(a) * 150, y: 200 + Math.sin(a) * 150 };
  });
  const colors = [F1.sky, F1.leaf, F1.seed, F1.tomato];
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label="Twelve months in a ring around a web page, with more people beside the page as the year goes on" className={className}>
      <circle cx={200} cy={200} r={150} fill="none" stroke={F1.line} strokeWidth={2} />
      {months.map(({ m, i, x, y }) => (
        <g key={i}>
          <circle cx={x} cy={y} r={20} fill={F1.surface} stroke={colors[Math.floor(i / 3)]} strokeWidth={2.5} />
          <text x={x} y={y + 5.5} textAnchor="middle" fontSize={16} fontWeight={700} fill={colors[Math.floor(i / 3)]}>
            {m}
          </text>
        </g>
      ))}
      <rect x={118} y={128} width={164} height={112} rx={10} fill={F1.band} stroke={F1.line} strokeWidth={2} />
      <Lines x={134} y={176} widths={[132, 108, 120, 70]} gap={14} fill={F1.muted} />
      <text x={134} y={162} fontSize={24} fontWeight={800} fill={F1.ink}>
        2026
      </text>
      <path d="M 218 112 h 62 a 8 8 0 0 1 8 8 v 26 a 8 8 0 0 1 -8 8 h -42 l -14 13 v -13 h -6 a 8 8 0 0 1 -8 -8 v -26 a 8 8 0 0 1 8 -8 z" fill={F1.leafSoft} stroke={F1.leaf} strokeWidth={2} />
      <Lines x={224} y={125} widths={[50, 34]} fill={F1.leaf} />
      {[
        [132, F1.sky],
        [166, F1.seed],
        [200, F1.leaf],
        [234, F1.tomato],
        [268, F1.sky],
      ].map(([x, fill]) => (
        <Person key={x} x={Number(x)} y={268} fill={String(fill)} />
      ))}
    </svg>
  );
}
