import { pines } from '../data/store';
import type { Design } from './design';
export const designAnchors: [number, number][] = [
  [20, 25],
  [210, 30],
  [120, 170],
  [210, 245],
];
export function designPoint(
  d: Design,
  pin: string,
  j: number,
): [number, number] {
  const [x, y] =
    designAnchors[
      Math.max(
        0,
        pines.findIndex((p) => p.id === pin),
      ) % 4
    ];
  return (
    d.points[`${pin}:${j}`] || [
      Math.min(232, x + (j % 2) * 14),
      Math.min(262, y + Math.floor(j / 2) * 16),
    ]
  );
}
