import type { RefObject } from 'preact';
import { totes, pines } from '../../data/store';
import { designPoint } from '../../lib/design-geometry';
import type { Design } from '../../lib/design';
import { phraseLines, type ARPlacement } from '../../lib/ar-state';
export default function TotePreview({
  design,
  position,
  svgRef,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: {
  design: Design;
  position: ARPlacement;
  svgRef: RefObject<SVGSVGElement>;
  onPointerDown: (e: PointerEvent) => void;
  onPointerMove: (e: PointerEvent) => void;
  onPointerUp: (e: PointerEvent) => void;
}) {
  const tote = totes.find((t) => t.id === design.tote)!,
    black = design.variant === 'Negro',
    lines = tote.customizable
      ? phraseLines(design.customText || 'A tu manera')
      : tote.phrase.split('\n');
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      ref={svgRef}
      class="ar-tote-overlay"
      viewBox="0 0 800 1000"
      role="img"
      aria-label={`Vista ilustrativa de ${tote.name}, ${design.variant}`}
    >
      <g
        transform={`translate(${position.x * 8} ${position.y * 10}) rotate(${position.rotation}) scale(${position.scale * 1.35}) translate(-180 -200)`}
        class="ar-movable-tote"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <path
          d="M119 119V79C119 6 241 6 241 79v40"
          fill="none"
          stroke={black ? '#41423a' : '#c9b99b'}
          stroke-width="19"
        />
        <path
          d="M73 104L287 104 310 357Q180 384 50 357Z"
          fill={black ? '#292923' : '#eadfc8'}
        />
        <path
          d="M81 114L279 114M65 346Q180 370 297 346"
          fill="none"
          stroke={black ? '#77756a' : '#c9b99b'}
          stroke-width="2"
          stroke-dasharray="4 4"
        />
        <circle cx="180" cy="227" r="72" fill={tote.color} />
        <text
          x="180"
          y={227 - (lines.length - 1) * 13}
          text-anchor="middle"
          fill="#fff6de"
          font-family="Impact, Arial, sans-serif"
          font-size={
            tote.customizable ? 19 : lines.some((l) => l.length > 7) ? 26 : 32
          }
          font-weight="900"
          transform="rotate(-7 180 227)"
        >
          {lines.map((line, i) => (
            <tspan x="180" dy={i ? 26 : 0} key={i}>
              {line}
            </tspan>
          ))}
        </text>
        {pines
          .filter((p) => design.counts[p.id] > 0)
          .flatMap((pin) =>
            Array.from({ length: design.counts[pin.id] }, (_, i) => {
              const [x, y] = designPoint(design, pin.id, i),
                cx = 50 + ((x + 19) * 260) / 270,
                cy = 104 + ((y + 19) * 270) / 300,
                label = pin.customizable
                  ? design.pinTexts?.[pin.id] || 'TU VOZ'
                  : pin.symbol;
              return (
                <g key={`${pin.id}:${i}`}>
                  <circle cx={cx + 2} cy={cy + 3} r="18" fill="#00000026" />
                  <circle cx={cx} cy={cy} r="18" fill="#fdd269" />
                  <text
                    x={cx}
                    y={cy + 1}
                    text-anchor="middle"
                    dominant-baseline="middle"
                    font-family="Arial,sans-serif"
                    font-weight="700"
                    font-size={label.length > 2 ? 6 : 25}
                    fill="#30660f"
                  >
                    {label}
                  </text>
                </g>
              );
            }),
          )}
      </g>
    </svg>
  );
}
