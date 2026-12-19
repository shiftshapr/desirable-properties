import localFont from 'next/font/local';
import { F1 } from './food1';

const display = localFont({ src: '../../fonts/bricolage-grotesque-latin-wght-normal.woff2', weight: '200 800', display: 'swap' });
const T = { fontFamily: 'inherit', fontWeight: 800 } as const;

function Human({ x, y }: { x: number; y: number }) {
  return (
    <g>
      {/* presence: a soft ring that breathes while the person is here */}
      <circle cx={x} cy={y - 6} r={27} fill="none" stroke={F1.tomato} strokeWidth={2} className="motion-safe:animate-pulse" opacity={0.7} />
      <circle cx={x} cy={y - 16} r={10} fill={F1.seed} />
      <path d={`M ${x - 17} ${y + 12} Q ${x} ${y - 12} ${x + 17} ${y + 12} Z`} fill={F1.seed} />
      {/* verified unique human */}
      <circle cx={x + 15} cy={y - 24} r={8} fill={F1.leaf} stroke={F1.surface} strokeWidth={2} />
      <path d={`M ${x + 11} ${y - 24} l 3 3 l 5 -6`} fill="none" stroke={F1.dark} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function Agent({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <line x1={x} y1={y - 30} x2={x} y2={y - 22} stroke={F1.sky} strokeWidth={2} />
      <circle cx={x} cy={y - 32} r={3} fill={F1.sky} />
      <rect x={x - 16} y={y - 22} width={32} height={26} rx={7} fill={F1.sky} />
      <rect x={x - 9} y={y - 14} width={5} height={7} rx={1.5} fill={F1.dark} />
      <rect x={x + 4} y={y - 14} width={5} height={7} rx={1.5} fill={F1.dark} />
      {/* disclosed: an agent always carries its tag */}
      <rect x={x - 14} y={y + 8} width={28} height={13} rx={6.5} fill={F1.skySoft} stroke={F1.sky} />
      <text x={x} y={y + 18} textAnchor="middle" fontSize={9} fill={F1.sky} style={T}>
        AI
      </text>
    </g>
  );
}

/**
 * Start here hero art: a trustworthy layer floating above any web page. On the layer: trust signals (a checked
 * shield), presence (people shown as here now), and verified unique humans kept distinct from disclosed AI agents.
 * Native SVG in the food-1 lexicon, so it stays sharp, editable and readable by screen readers.
 */
export default function TrustLayerVisual({ className = '' }: { className?: string }) {
  return (
    <figure className={`${display.className} ${className}`}>
      <svg
        viewBox="0 0 480 420"
        role="img"
        aria-labelledby="trust-layer-title trust-layer-desc"
        className="block h-auto w-full"
      >
        <title id="trust-layer-title">A trustworthy layer above the web</title>
        <desc id="trust-layer-desc">
          A layer floats above an ordinary web page. On it, a checked shield stands for trust signals; people glow to show
          they are present; verified unique humans carry a green check, and AI agents are shown as robots with an AI tag,
          so you can always tell them apart. Dashed lines anchor each of them to a spot on the page below.
        </desc>
        <rect x={0} y={0} width={480} height={420} rx={18} fill={F1.surface} stroke={F1.line} />

        {/* legend */}
        {[
          { x: 24, w: 118, c: F1.leaf, label: 'Trust signals' },
          { x: 152, w: 96, c: F1.tomato, label: 'Presence' },
          { x: 258, w: 198, c: F1.seed, label: 'Humans apart from agents' },
        ].map((chip) => (
          <g key={chip.label}>
            <rect x={chip.x} y={20} width={chip.w} height={28} rx={14} fill={F1.band} stroke={F1.line} />
            <circle cx={chip.x + 16} cy={34} r={5} fill={chip.c} />
            <text x={chip.x + 28} y={39} fontSize={13} fill={F1.ink} style={T}>
              {chip.label}
            </text>
          </g>
        ))}

        {/* the web page underneath */}
        <g>
          <rect x={64} y={300} width={352} height={100} rx={10} fill={F1.band} stroke={F1.line} />
          <line x1={64} y1={320} x2={416} y2={320} stroke={F1.line} />
          {[80, 92, 104].map((cx) => (
            <circle key={cx} cx={cx} cy={310} r={3.5} fill={F1.line} />
          ))}
          {[
            [84, 336, 220],
            [84, 352, 290],
            [84, 368, 250],
            [84, 384, 180],
          ].map(([x, y, w]) => (
            <rect key={y} x={x} y={y - 4} width={w} height={6} rx={3} fill={F1.line} />
          ))}
          {/* highlighted passages the layer is anchored to */}
          <rect x={120} y={348} width={70} height={8} rx={3} fill={F1.seedSoft} stroke={F1.seed} />
          <rect x={232} y={332} width={56} height={8} rx={3} fill={F1.leafSoft} stroke={F1.leaf} />
          <rect x={300} y={364} width={60} height={8} rx={3} fill={F1.skySoft} stroke={F1.sky} />
          <text x={404} y={392} textAnchor="end" fontSize={11} fill={F1.muted} style={T}>
            any web page
          </text>
        </g>

        {/* anchors from the layer down to the page */}
        <g stroke={F1.muted} strokeWidth={1.5} strokeDasharray="4 5" fill="none" opacity={0.8}>
          <path d="M 128 232 L 150 348" />
          <path d="M 256 178 L 260 332" />
          <path d="M 330 232 L 330 364" />
        </g>

        {/* the layer */}
        <path d="M 96 82 L 452 82 L 404 262 L 28 262 Z" fill={F1.leafSoft} stroke={F1.leaf} strokeWidth={2} opacity={0.95} />
        <text x={110} y={104} fontSize={13} fill={F1.leaf} style={T}>
          The meta-layer
        </text>

        {/* trust signals */}
        <g>
          <path d="M 256 112 L 282 122 L 282 142 Q 282 162 256 174 Q 230 162 230 142 L 230 122 Z" fill={F1.surface} stroke={F1.leaf} strokeWidth={2.5} />
          <path d="M 245 142 l 8 8 l 14 -16" fill="none" stroke={F1.leaf} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
          {[0, 1, 2].map((i) => (
            <rect key={i} x={296 + i * 9} y={150 - i * 8} width={6} height={12 + i * 8} rx={2} fill={F1.leaf} />
          ))}
        </g>

        {/* verified unique humans */}
        <Human x={98} y={214} />
        <Human x={164} y={200} />
        <text x={130} y={252} textAnchor="middle" fontSize={12} fill={F1.seed} style={T}>
          verified unique humans
        </text>

        {/* disclosed AI agents */}
        <Agent x={330} y={210} />
        <Agent x={384} y={182} />
        <text x={326} y={252} textAnchor="middle" fontSize={12} fill={F1.sky} style={T}>
          disclosed AI agents
        </text>

        {/* a live presence count */}
        <g>
          <circle cx={352} cy={110} r={5} fill={F1.tomato} className="motion-safe:animate-pulse" />
          <text x={364} y={115} fontSize={12} fill={F1.ink} style={T}>
            here now
          </text>
        </g>
      </svg>
    </figure>
  );
}
