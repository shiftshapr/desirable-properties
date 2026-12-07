import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import type { MetaGovTurn } from '@/lib/meta-governance-2026-11-16-event';
import type { ConceptFigure, SessionRecordVisual } from '@/lib/sessions/session-record';
import { Inline } from './DraftText';
import s from './ConceptVisual.module.css';

/** The display face of the RegenWorld Catalysis 1 (food-1) page, for the figures' labels and headings. */
// Self-hosted: builds must not fetch Google Fonts (see src/app/layout.tsx).
const display = localFont({ src: '../../fonts/bricolage-grotesque-latin-wght-normal.woff2', weight: '200 800', display: 'swap' });

const SVG_TEXT = { fontFamily: 'inherit', fontWeight: 800 } as const;

/** 1 → ~100 → ~10,000: one big seed, a 10×10 grid, a dense field; an optional contrast that does not multiply. */
function Growth({ f, alt }: { f: Extract<ConceptFigure, { form: 'growth' }>; alt: string }) {
  const n = f.stages.length;
  const width = 360;
  const colW = (f.contrast ? 300 : width) / n;
  const marks: ReactNode[] = [];
  f.stages.forEach((st, i) => {
    const cx = colW * i + colW / 2;
    if (st.count <= 1) marks.push(<ellipse key={`g${i}`} cx={cx} cy={116} rx={16} ry={11.5} fill="var(--cv-seed)" />);
    else if (st.count <= 100) {
      const side = Math.ceil(Math.sqrt(st.count));
      const step = Math.min(9.2, (colW - 16) / side);
      for (let k = 0; k < st.count; k++) {
        const x = cx - ((side - 1) * step) / 2 + (k % side) * step;
        const y = 116 - ((side - 1) * step) / 2 + Math.floor(k / side) * step;
        marks.push(<ellipse key={`g${i}-${k}`} cx={x} cy={y} rx={step * 0.37} ry={step * 0.27} fill="var(--cv-seed)" />);
      }
    } else {
      const side = 40;
      const step = Math.min(2.2, (colW - 12) / side);
      for (let a = 0; a < side; a++)
        for (let b = 0; b < side; b++)
          marks.push(
            <rect
              key={`g${i}-${a}-${b}`}
              x={cx - (side * step) / 2 + a * step}
              y={116 - (side * step) / 2 + b * step}
              width={step * 0.73}
              height={step * 0.73}
              fill="var(--cv-seed)"
              opacity={(0.55 + ((a * 7 + b * 13) % 10) / 22).toFixed(2)}
            />,
          );
    }
    if (i > 0) {
      const x = colW * i;
      marks.push(<path key={`a${i}`} d={`M${x - 8} 116 L${x + 6} 116 m-5 -4 l5 4 l-5 4`} stroke="var(--cv-muted)" strokeWidth={1.6} fill="none" />);
    }
    marks.push(
      <text key={`l${i}`} x={cx} y={236} textAnchor="middle" fontSize={12} fill="var(--cv-muted)" style={SVG_TEXT}>
        {st.label}
      </text>,
    );
  });
  return (
    <svg viewBox={`0 0 ${width} 250`} role="img" aria-label={alt} className={s.svg}>
      {marks}
      {f.contrast ? (
        <g>
          <line x1={306} y1={20} x2={306} y2={220} stroke="var(--cv-line)" strokeDasharray="4 4" />
          <rect x={322} y={100} width={22} height={34} rx={4} fill="var(--cv-muted)" />
          <text x={333} y={236} textAnchor="middle" fontSize={12} fill="var(--cv-muted)" style={SVG_TEXT}>
            {f.contrast.label}
          </text>
        </g>
      ) : null}
    </svg>
  );
}

/** Greedy word wrap for SVG labels: lines of at most `max` characters (a longer single word keeps its own line). */
function wrapWords(text: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last && `${last} ${word}`.length <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

/** Concentric rings, innermost first: the centre is filled leaf, each ring outward paler. */
function Rings({ f, alt }: { f: Extract<ConceptFigure, { form: 'rings' }>; alt: string }) {
  const n = f.rings.length;
  const outer = 190;
  const centre = wrapWords(f.rings[0].label, 13);
  // The centre disc grows to hold its label (up to two or three short lines).
  const inner = Math.max(46, Math.min(78, Math.max(Math.max(...centre.map((l) => l.length)) * 4.5 + 14, 22 + centre.length * 14)));
  const radius = (i: number) => (n === 1 ? outer : inner + ((outer - inner) * i) / (n - 1));
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={alt} className={`${s.svg} ${s.svgRings}`}>
      {[...f.rings.keys()].reverse().map((i) => (
        <circle
          key={`c${i}`}
          cx={200}
          cy={200}
          r={radius(i)}
          fill={i === 0 ? 'var(--cv-leaf)' : 'var(--cv-leaf-soft)'}
          opacity={i === 0 ? 1 : 1 - (i / n) * 0.45}
          stroke="var(--cv-leaf)"
          strokeOpacity={i === 0 ? 0 : 0.55}
          strokeWidth={1.5}
        />
      ))}
      {f.rings.map((ring, i) => {
        const band = i === 0 ? 0 : (radius(i) + radius(i - 1)) / 2;
        const top = 200 - band + 5;
        const bottom = i === 0 ? 0 : 200 + band + 4;
        return (
          <g key={`t${i}`} textAnchor="middle" style={SVG_TEXT}>
            {i === 0 ? (
              <text x={200} y={206 - ((centre.length - 1) * 17) / 2} fontSize={15} fill="#1f2a1c">
                {centre.map((line, k) => (
                  <tspan key={line} x={200} dy={k === 0 ? 0 : 17}>
                    {line}
                  </tspan>
                ))}
              </text>
            ) : (
              <text x={200} y={top} fontSize={14} fill="var(--cv-ink)">
                {ring.label}
              </text>
            )}
            {ring.note && i > 0 ? (
              <text x={200} y={bottom} fontSize={11.5} fontWeight={500} fill="var(--cv-muted)">
                {ring.note}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

function Ladder({ f }: { f: Extract<ConceptFigure, { form: 'ladder' }> }) {
  return (
    <div className={s.ladder}>
      {f.rungs.map((r) => (
        <div key={r.level} className={s.rung}>
          <div className={`${s.level} ${s.display}`}>
            <span className={s.bars} aria-label={`${r.bars} of 3`}>
              {[1, 2, 3].map((b) => (
                <i key={b} className={b <= r.bars ? s[`on${r.bars}` as 'on1'] : undefined} />
              ))}
            </span>
            {r.level}
          </div>
          <div className={s.items}>
            {r.items.map((it) => (
              <span key={it} className={s.item}>
                {it}
              </span>
            ))}
          </div>
          {r.note || r.start ? (
            <p className={s.note}>
              {r.start ? <span className={s.start}>Start here</span> : null}
              {r.note}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function Flow({ f, alt }: { f: Extract<ConceptFigure, { form: 'flow' }>; alt: string }) {
  return (
    <ol className={s.flow} aria-label={alt}>
      {f.steps.map((step) => (
        <li key={step}>
          <span>{step}</span>
        </li>
      ))}
    </ol>
  );
}

const DOT: Record<'done' | 'now' | 'next' | 'later', string> = { done: '✓', now: '●', next: '', later: '→' };

function Timeline({ f }: { f: Extract<ConceptFigure, { form: 'timeline' }> }) {
  return (
    <ol className={s.timeline} style={{ ['--cv-n' as string]: f.steps.length }}>
      {f.steps.map((st, i) => (
        <li key={`${st.when}-${st.title}`} className={s[st.state]}>
          <div className={s.dot} aria-hidden="true">
            {DOT[st.state] || i + 1}
          </div>
          <p className={s.when}>{st.when}</p>
          <h4 className={`${s.stepTitle} ${s.display}`}>{st.title}</h4>
          {st.text ? <p className={s.stepText}>{st.text}</p> : null}
        </li>
      ))}
    </ol>
  );
}

function Contrast({ f }: { f: Extract<ConceptFigure, { form: 'contrast' }> }) {
  return (
    <div className={s.contrast}>
      {[
        { side: f.left, cls: s.sideLeft },
        { side: f.right, cls: s.sideRight },
      ].map(({ side, cls }) => (
        <div key={side.title} className={`${s.side} ${cls}`}>
          <h4 className={s.display}>{side.title}</h4>
          <ul>
            {side.items.map((it) => (
              <li key={it}>{it}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Figure({ f, alt }: { f: ConceptFigure; alt: string }) {
  switch (f.form) {
    case 'growth':
      return <Growth f={f} alt={alt} />;
    case 'rings':
      return <Rings f={f} alt={alt} />;
    case 'ladder':
      return <Ladder f={f} />;
    case 'flow':
      return <Flow f={f} alt={alt} />;
    case 'timeline':
      return <Timeline f={f} />;
    case 'contrast':
      return <Contrast f={f} />;
  }
}

/**
 * One concept visual from a session record (SessionRecordVisual): eyebrow, heading, the figure and its caption.
 * Forms that are not an SVG carry their text in the page; SVG forms carry `alt` as their accessible name.
 */
export default function ConceptVisual({ visual, turns }: { visual: SessionRecordVisual; turns: MetaGovTurn[] }) {
  const textForms = visual.figure.form === 'ladder' || visual.figure.form === 'timeline' || visual.figure.form === 'contrast';
  return (
    <figure id={`visual-${visual.id}`} className={`${s.figure} ${display.className} scroll-mt-24`}>
      <p className={s.eyebrow}>{visual.eyebrow}</p>
      <h3 className={`${s.heading} ${s.display}`}>{visual.heading}</h3>
      <div className={s.body}>
        <Figure f={visual.figure} alt={visual.alt} />
        {textForms ? <p className="sr-only">{visual.alt}</p> : null}
      </div>
      <figcaption className={s.caption}>
        <Inline text={visual.caption} turns={turns} />
      </figcaption>
    </figure>
  );
}
