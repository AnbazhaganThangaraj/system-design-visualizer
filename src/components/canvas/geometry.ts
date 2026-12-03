import type { NodeType } from "../../engine/types";

export const VIEW_W = 800;
export const VIEW_H = 420;

export const NODE_SIZE: Record<NodeType, { w: number; h: number }> = {
  client: { w: 124, h: 72 },
  loadBalancer: { w: 156, h: 76 },
  server: { w: 160, h: 88 },
  service: { w: 164, h: 88 },
  app: { w: 172, h: 92 },
  rateLimiter: { w: 156, h: 80 },
  cache: { w: 164, h: 80 },
  queue: { w: 168, h: 88 },
};

/** Point where the segment from `a` towards `b` leaves the box around `a`. */
export function edgePoint(
  a: [number, number],
  b: [number, number],
  size: { w: number; h: number },
): [number, number] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return a;
  const sx = dx === 0 ? Infinity : size.w / 2 / Math.abs(dx);
  const sy = dy === 0 ? Infinity : size.h / 2 / Math.abs(dy);
  const s = Math.min(sx, sy);
  return [a[0] + dx * s, a[1] + dy * s];
}
