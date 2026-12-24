import type { RefObject } from 'preact';
import { totes, pines } from '../../data/store';
import { designPoint } from '../../lib/design-geometry';
import { customArtPlacement, type Design } from '../../lib/design';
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
    lines = tote.customizable
      ? phraseLines(design.customText || 'A tu manera')
      : tote.phrase.split('\n'),
    art = customArtPlacement(design.customArt),
    artX = 180 + (art.x - 135) * (260 / 270),
    artY = 227 + (art.y - 137) * (270 / 300),
    customArtTransform = `translate(${artX} ${artY}) rotate(${art.rotation}) scale(${art.scale})`;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      ref={svgRef}
      class="ar-tote-overlay"
      viewBox="0 0 800 1000"
      role="img"
      aria-label={`Vista ilustrativa de ${tote.name}, tela beige`}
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
          stroke="#c9b99b"
          stroke-width="19"
        />
        <path d="M73 104L287 104 310 357Q180 384 50 357Z" fill="#eadfc8" />
        <path
          d="M81 114L279 114M65 346Q180 370 297 346"
          fill="none"
          stroke="#c9b99b"
          stroke-width="2"
          stroke-dasharray="4 4"
        />
        <circle cx="180" cy="227" r="72" fill={tote.color} />
        {tote.customizable && design.customImageId ? (
          <g transform={customArtTransform}>
            <image
              href={`/api/images/${design.customImageId}`}
              x="-62"
              y="-62"
              width="124"
              height="124"
              preserveAspectRatio="xMidYMid meet"
              clip-path="url(#custom-art-clip)"
            />
            {design.customText && (
              <text
                x="0"
                y={-(lines.length - 1) * 10}
                text-anchor="middle"
                fill="#fff6de"
                font-family="Impact, Arial, sans-serif"
                font-size="17"
                font-weight="900"
                transform="rotate(-7)"
              >
                {lines.map((line, i) => (
                  <tspan x="0" dy={i ? 20 : 0} key={i}>
                    {line}
                  </tspan>
                ))}
              </text>
            )}
          </g>
        ) : (
          <text
            x={tote.customizable ? artX : 180}
            y={
              tote.customizable
                ? artY - (lines.length - 1) * 13
                : 227 - (lines.length - 1) * 13
            }
            text-anchor="middle"
            fill="#fff6de"
            font-family="Impact, Arial, sans-serif"
            font-size={
              tote.customizable ? 19 : lines.some((l) => l.length > 7) ? 26 : 32
            }
            font-weight="900"
            transform={
              tote.customizable
                ? `rotate(${art.rotation} ${artX} ${artY}) scale(${art.scale})`
                : 'rotate(-7 180 227)'
            }
          >
            {lines.map((line, i) => (
              <tspan x={tote.customizable ? artX : 180} dy={i ? 26 : 0} key={i}>
                {line}
              </tspan>
            ))}
          </text>
        )}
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
      <defs>
        <clipPath id="custom-art-clip" clipPathUnits="objectBoundingBox">
          <circle cx="0.5" cy="0.5" r="0.5" />
        </clipPath>
      </defs>
    </svg>
  );
}
