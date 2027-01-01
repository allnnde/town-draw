import clipping from 'polygon-clipping';
import type { MultiPolygon, Ring } from 'polygon-clipping';
import { Point } from '../map-model/point.model';
import { isPointInsidePolygon } from '../map-model/zone-coverage.util';
import { orientedRectCorners } from './road-network/road-geometry';

export type Surface = MultiPolygon;
export const AREA_TOLERANCE = 0.02;

export function polygon(points: readonly Point[]): Surface {
  if (points.length < 3) return [];
  const ring: Ring = points.map((p) => [
    Math.round(p.x * 1000) / 1000,
    Math.round(p.y * 1000) / 1000,
  ]);
  ring.push([...ring[0]]);
  return clipping.union([ring]);
}

export function rectangle(position: Point, width: number, height: number, rotation = 0): Surface {
  return polygon(orientedRectCorners({ position, width, height, rotation }));
}

export function disc(position: Point, radius: number): Surface {
  return polygon(
    Array.from({ length: 16 }, (_, i) => ({
      x: position.x + Math.cos((i * Math.PI) / 8) * radius,
      y: position.y + Math.sin((i * Math.PI) / 8) * radius,
    })),
  );
}

export function union(...surfaces: Surface[]): Surface {
  const nonempty = surfaces.filter((s) => s.length > 0);
  return nonempty.length ? clipping.union(nonempty[0], ...nonempty.slice(1)) : [];
}

export function subtract(surface: Surface, ...obstacles: Surface[]): Surface {
  if (!surface.length) return [];
  const nonempty = obstacles.filter((s) => s.length > 0);
  return nonempty.length ? clipping.difference(surface, ...nonempty) : surface;
}

export function intersect(first: Surface, second: Surface): Surface {
  return first.length && second.length ? clipping.intersection(first, second) : [];
}

export function area(surface: Surface): number {
  return surface.reduce(
    (total, rings) =>
      total +
      rings.reduce((sum, ring, i) => {
        const a = Math.abs(
          ring.reduce((v, p, j) => {
            const next = ring[(j + 1) % ring.length];
            return v + p[0] * next[1] - next[0] * p[1];
          }, 0) / 2,
        );
        return sum + (i === 0 ? a : -a);
      }, 0),
    0,
  );
}

export function contains(surface: Surface, footprint: Surface): boolean {
  return footprint.length > 0 && area(subtract(footprint, surface)) <= AREA_TOLERANCE;
}

export function overlaps(first: Surface, second: Surface): boolean {
  return area(intersect(first, second)) > AREA_TOLERANCE;
}

export function hasPoint(surface: Surface, point: Point): boolean {
  return surface.some(
    (rings) =>
      isPointInsidePolygon(
        point,
        rings[0].map(([x, y]) => ({ x, y })),
      ) &&
      !rings.slice(1).some((ring) =>
        isPointInsidePolygon(
          point,
          ring.map(([x, y]) => ({ x, y })),
        ),
      ),
  );
}

export function corridor(points: readonly Point[], width: number): Surface {
  const pieces: Surface[] = points.map((p) => disc(p, width / 2));
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    pieces.push(
      rectangle(
        { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        Math.hypot(b.x - a.x, b.y - a.y),
        width,
        Math.atan2(b.y - a.y, b.x - a.x),
      ),
    );
  }
  return union(...pieces);
}

export function expand(surface: Surface, margin: number): Surface {
  return union(
    surface,
    ...surface.flatMap((rings) =>
      rings.map((ring) =>
        corridor(
          ring.map(([x, y]) => ({ x, y })),
          margin * 2,
        ),
      ),
    ),
  );
}

export function bounds(surface: Surface) {
  const points = surface.flatMap((rings) => rings[0]);
  return {
    minX: Math.min(...points.map((p) => p[0])),
    minY: Math.min(...points.map((p) => p[1])),
    maxX: Math.max(...points.map((p) => p[0])),
    maxY: Math.max(...points.map((p) => p[1])),
  };
}
