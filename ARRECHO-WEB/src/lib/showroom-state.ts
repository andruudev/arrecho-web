export type ShowroomDesign = {
  id: string;
  name: string;
  color: string;
  lines: string[];
};
export type ShowroomFabric = 'Crudo natural' | 'Negro';
export function showroomLink(id: string, fabric: ShowroomFabric) {
  return `/armar-tote?${new URLSearchParams({ mix: JSON.stringify({ tote: id, variant: fabric, counts: {}, points: {} }) })}`;
}
export function normalizedPointer(
  x: number,
  y: number,
  rect: { left: number; top: number; width: number; height: number },
) {
  const clamp = (value: number) =>
    Math.max(-0.5, Math.min(0.5, Number.isFinite(value) ? value : 0));
  return {
    x: clamp(rect.width > 0 ? (x - rect.left) / rect.width - 0.5 : 0),
    y: clamp(rect.height > 0 ? (y - rect.top) / rect.height - 0.5 : 0),
  };
}
