import { Point } from '../map-model/point.model';
import { distanceToSegment } from './road-network/road-geometry';

export function simplifyGuide(points: readonly Point[], tolerance: number): Point[] {
  if (points.length <= 2) return points.map((p) => ({ ...p }));
  let max = tolerance,
    index = -1;
  for (let i = 1; i < points.length - 1; i++) {
    const d = distanceToSegment(points[i], points[0], points[points.length - 1]);
    if (d > max) {
      max = d;
      index = i;
    }
  }
  if (index < 0) return [{ ...points[0] }, { ...points[points.length - 1] }];
  return [
    ...simplifyGuide(points.slice(0, index + 1), tolerance).slice(0, -1),
    ...simplifyGuide(points.slice(index), tolerance),
  ];
}
