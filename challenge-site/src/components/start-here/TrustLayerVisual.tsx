import localFont from 'next/font/local';
import { F1 } from './food1';

const display = localFont({ src: '../../fonts/bricolage-grotesque-latin-wght-normal.woff2', weight: '200 800', display: 'swap' });
const B = { fontFamily: 'inherit', fontWeight: 800 } as const;

/** A round "ways in" icon: a coloured disc with a simple glyph. */
function Disc({ x, y, color, children }: { x: number; y: number; color: string; children: React.ReactNode }) {
  return (
    <g>
      <circle cx={x} cy={y} r={20} fill={color} />
      {children}
    </g>
  );
}

function Person({ x, y, fill }: { x: number; y: number; fill: string }) {
  return (
    <g>
      <circle cx={x} cy={y - 5} r={5.5} fill={fill} />
      <path d={`M ${x - 9} ${y + 10} Q ${x} ${y - 2} ${x + 9} ${y + 10} Z`} fill={fill} />
    </g>
  );
}

/**
 * Start here hero figure, drawn with the meta-layer-visuals skill (style 1, food-1, dark tokens).
 * The idea, in Daveed's words (19 Dec 2026): a trustworthy layer that carries trust signals and presence, and tells
 * agents apart from first-class humans by proof of unique humanity. Form: a layer band above the web band, its three
 * parts as "ways in" discs (leaf = trust, sky = groups/presence, seed = the human, sky outline = agent), a dashed
 * divider setting humans and agents apart, muted round-cap anchors down to the web. Labels come only from his brief.
 */
export default function TrustLayerVisual({ className = '' }: { className?: string }) {
  return (
    <figure className={`${display.className} ${className}`}>
      <svg viewBox="0 0 480 440" role="img" aria-labelledby="trust-layer-title trust-layer-desc" className="block h-auto w-full">
        <title id="trust-layer-title">A trustworthy layer above the web</title>
        <desc id="trust-layer-desc">
          Two bands. Below is the web. Above it is the meta-layer, anchored to the web, and it carries three things: trust
          signals, presence, and proof of unique humanity, which keeps first-class humans set apart from agents.
        </desc>
        <defs>
          <marker id="tl-arrow" viewBox="0 0 10 10" refX={8} refY={5} markerWidth={6} markerHeight={6} orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill={F1.muted} />
          </marker>
        </defs>
        <rect x={0.5} y={0.5} width={479} height={439} rx={14} fill={F1.surface} stroke={F1.line} />

        {/* eyebrow + heading */}
        <text x={28} y={40} fontSize={13} letterSpacing={1.5} fill={F1.seed} style={B}>
          THE META-LAYER
        </text>
        <text x={28} y={72} fontSize={25} fill={F1.ink} style={B}>
          A trustworthy layer
        </text>
        <text x={28} y={100} fontSize={25} fill={F1.ink} style={B}>
          above the web
        </text>

        {/* the layer */}
        <rect x={24} y={120} width={432} height={200} rx={14} fill={F1.leafSoft} stroke={F1.leaf} strokeWidth={2} />

        {/* trust signals */}
        <Disc x={60} y={158} color={F1.leaf}>
          <path d="M 51 158 l 6 6 l 12 -13" fill="none" stroke={F1.dark} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
        </Disc>
        <text x={92} y={164} fontSize={18} fill={F1.ink} style={B}>
          Trust signals
        </text>

        {/* presence */}
        <Disc x={276} y={158} color={F1.sky}>
          <circle cx={268} cy={158} r={4} fill={F1.dark} />
          <circle cx={276} cy={152} r={4} fill={F1.dark} />
          <circle cx={284} cy={158} r={4} fill={F1.dark} />
          <circle cx={276} cy={164} r={4} fill={F1.dark} />
        </Disc>
        <text x={308} y={164} fontSize={18} fill={F1.ink} style={B}>
          Presence
        </text>

        {/* proof of unique humanity: humans set apart from agents */}
        <text x={44} y={216} fontSize={12} letterSpacing={1.2} fill={F1.seed} style={B}>
          PROOF OF UNIQUE HUMANITY
        </text>
        <Disc x={60} y={258} color={F1.seed}>
          <Person x={60} y={258} fill={F1.dark} />
        </Disc>
        <text x={92} y={254} fontSize={18} fill={F1.ink} style={B}>
          First-class
        </text>
        <text x={92} y={276} fontSize={18} fill={F1.ink} style={B}>
          humans
        </text>
        <line x1={240} y1={232} x2={240} y2={296} stroke={F1.muted} strokeWidth={2} strokeDasharray="5 6" strokeLinecap="round" />
        <g>
          <circle cx={276} cy={258} r={19} fill={F1.surface} stroke={F1.sky} strokeWidth={2.5} />
          <line x1={276} y1={244} x2={276} y2={249} stroke={F1.sky} strokeWidth={2} strokeLinecap="round" />
          <rect x={265} y={249} width={22} height={17} rx={5} fill={F1.sky} />
          <rect x={270} y={254} width={4} height={5} rx={1} fill={F1.surface} />
          <rect x={278} y={254} width={4} height={5} rx={1} fill={F1.surface} />
        </g>
        <text x={308} y={264} fontSize={18} fill={F1.ink} style={B}>
          Agents
        </text>

        {/* anchored to the web */}
        <g stroke={F1.muted} strokeWidth={2.5} strokeLinecap="round" markerEnd="url(#tl-arrow)">
          <line x1={120} y1={322} x2={120} y2={350} />
          <line x1={240} y1={322} x2={240} y2={350} />
          <line x1={360} y1={322} x2={360} y2={350} />
        </g>

        {/* the web */}
        <rect x={24} y={358} width={432} height={58} rx={12} fill={F1.band} stroke={F1.line} />
        <text x={44} y={393} fontSize={18} fill={F1.muted} style={B}>
          The web
        </text>
        {[170, 260, 350].map((x) => (
          <g key={x}>
            <rect x={x} y={370} width={76} height={34} rx={6} fill={F1.surface} stroke={F1.line} />
            <rect x={x + 8} y={379} width={46} height={4} rx={2} fill={F1.line} />
            <rect x={x + 8} y={388} width={60} height={4} rx={2} fill={F1.line} />
            <rect x={x + 8} y={397} width={36} height={4} rx={2} fill={F1.line} />
          </g>
        ))}
      </svg>
    </figure>
  );
}
