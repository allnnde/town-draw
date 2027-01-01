import { Point } from '../map-model/point.model';
import { RoadBridge } from '../map-model/road-network.model';
import { SettlementTerrain } from './settlement-terrain';
import {
  contains,
  corridor,
  hasPoint,
  rectangle,
  subtract,
  Surface,
  union,
} from './surface-geometry';
import { distance, distanceToPolyline, segmentIntersection } from './road-network/road-geometry';
import { RoadNetworkBuilder } from './road-network/road-network-builder';

export class WorkBudget {
  limited = false;
  private counts = new Map<string, number>();
  constructor(private readonly limits: Record<string, number>) {}
  take(kind: 'roads' | 'placements' | 'search'): boolean {
    const count = this.counts.get(kind) ?? 0;
    if (count >= this.limits[kind]) {
      this.limited = true;
      return false;
    }
    this.counts.set(kind, count + 1);
    return true;
  }
}

export interface RoutedRoad {
  points: Point[];
  bridges: RoadBridge[];
}

export class SettlementRouter {
  constructor(
    private readonly terrain: SettlementTerrain,
    private readonly builder: RoadNetworkBuilder,
    private readonly budget: WorkBudget,
  ) {}

  valid(
    points: readonly Point[],
    width: number,
    allowed?: Surface,
    bridges: readonly RoadBridge[] = [],
  ): boolean {
    const footprint = corridor(points, width);
    const bridgeArea = union(
      ...bridges.map((b) => rectangle(b.position, b.width, b.height, b.angle)),
    );
    return (
      contains(allowed ?? this.terrain.map, footprint) &&
      contains(subtract(this.terrain.map, this.terrain.water), subtract(footprint, bridgeArea))
    );
  }

  route(
    start: Point,
    end: Point,
    width: number,
    allowed?: Surface,
    allowNewBridge = false,
  ): RoutedRoad | null {
    if (this.valid([start, end], width, allowed)) return { points: [start, end], bridges: [] };
    const existing = this.builder.getEdges().flatMap((e) => e.bridges ?? []);
    // Existing crossings win over another parallel bridge in the same neighbourhood.
    if (
      allowNewBridge &&
      !existing.some(
        (b) => distance(b.position, start) + distance(b.position, end) < distance(start, end) + 140,
      )
    ) {
      const bridges = this.bridgeCandidates(start, end, width);
      if (bridges.length && this.valid([start, end], width, allowed, bridges))
        return { points: [start, end], bridges };
    }
    const step = 16;
    const bridgeArea = union(
      ...existing.map((b) => rectangle(b.position, b.width, b.height, b.angle)),
    );
    const bounds = this.terrain.map[0][0];
    const maxX = Math.max(...bounds.map((p) => p[0])),
      maxY = Math.max(...bounds.map((p) => p[1]));
    const cols = Math.floor(maxX / step) + 1;
    const key = (p: Point) => Math.round(p.y / step) * cols + Math.round(p.x / step);
    const point = (id: number): Point => ({
      x: (id % cols) * step,
      y: Math.floor(id / cols) * step,
    });
    const validPoint = (p: Point) =>
      p.x >= width / 2 &&
      p.y >= width / 2 &&
      p.x <= maxX - width / 2 &&
      p.y <= maxY - width / 2 &&
      (!allowed || hasPoint(allowed, p)) &&
      (hasPoint(bridgeArea, p) ||
        this.terrain.rivers.every(
          (r) => distanceToPolyline(p, r.points) > (r.width + 8 + width) / 2 + 1,
        ));
    const startId = key(start),
      endId = key(end);
    const heap = new CostQueue();
    heap.push(startId, 0);
    const costs = new Map<number, number>([[startId, 0]]),
      parents = new Map<number, number>();
    const closed = new Set<number>();
    const directions = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];
    const roadSegments = this.builder.getEdges();
    let reached = false;
    while (heap.length && this.budget.take('search')) {
      const id = heap.pop();
      if (closed.has(id)) continue;
      closed.add(id);
      if (id === endId) {
        reached = true;
        break;
      }
      const p = point(id);
      for (const [dx, dy] of directions) {
        const next = { x: p.x + dx * step, y: p.y + dy * step },
          nextId = key(next);
        if (closed.has(nextId) || (!validPoint(next) && nextId !== endId)) continue;
        if (!validPoint({ x: (p.x + next.x) / 2, y: (p.y + next.y) / 2 })) continue;
        const reuse = roadSegments.some((e) => distanceToPolyline(next, e.points) < 12) ? 0.55 : 1;
        const cost = (costs.get(id) ?? Infinity) + distance(p, next) * reuse;
        if (cost < (costs.get(nextId) ?? Infinity)) {
          costs.set(nextId, cost);
          parents.set(nextId, id);
          heap.push(nextId, cost + distance(next, end) * 0.5);
        }
      }
    }
    if (!reached) return null;
    const reversed: Point[] = [end];
    let id = endId;
    while (id !== startId) {
      reversed.push(point(id));
      const parent = parents.get(id);
      if (parent === undefined) return null;
      id = parent;
    }
    reversed.push(start);
    const raw = reversed.reverse();
    // Shortcut only after checking the complete corridor; concavities and bridge supports survive.
    const result = [raw[0]];
    let cursor = 0;
    while (cursor < raw.length - 1) {
      let next = raw.length - 1;
      while (next > cursor + 1 && !this.valid([raw[cursor], raw[next]], width, allowed, existing))
        next--;
      result.push(raw[next]);
      cursor = next;
    }
    if (!this.valid(result, width, allowed, existing)) return null;
    return {
      points: result,
      bridges: existing.filter((b) => distanceToPolyline(b.position, result) < width / 2),
    };
  }

  private bridgeCandidates(start: Point, end: Point, width: number): RoadBridge[] {
    const length = distance(start, end),
      angle = Math.atan2(end.y - start.y, end.x - start.x);
    if (length < 30) return [];
    const steps = Math.ceil(length / 2);
    const wet: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const p = {
        x: start.x + ((end.x - start.x) * i) / steps,
        y: start.y + ((end.y - start.y) * i) / steps,
      };
      if (hasPoint(this.terrain.water, p)) wet.push(i);
    }
    if (!wet.length) return [];
    const groups: number[][] = [];
    for (const i of wet) {
      if (!groups.length || i > (groups[groups.length - 1].at(-1) ?? 0) + 1) groups.push([]);
      groups.at(-1)?.push(i);
    }
    const bridges: RoadBridge[] = [];
    for (const group of groups) {
      const first = (group[0] / steps) * length,
        last = ((group.at(-1) ?? 0) / steps) * length;
      const span = last - first + width + 8;
      if (span > 90 || first < 16 || length - last < 16) return [];
      const river = this.terrain.rivers.find(
        (r) =>
          r.width <= 64 &&
          r.points.slice(1).some((p, i) => {
            const hit = segmentIntersection(start, end, r.points[i], p);
            const riverAngle = Math.atan2(p.y - r.points[i].y, p.x - r.points[i].x);
            return hit && Math.abs(Math.sin(angle - riverAngle)) >= 0.65;
          }),
      );
      if (!river) return [];
      const t = (first + last) / 2 / length;
      bridges.push({
        riverId: river.id,
        position: { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t },
        width: span,
        height: width + 4,
        angle,
      });
    }
    return bridges;
  }
}

class CostQueue {
  private items: { id: number; cost: number }[] = [];
  get length() {
    return this.items.length;
  }
  push(id: number, cost: number) {
    this.items.push({ id, cost });
    let i = this.items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.items[p].cost <= cost) break;
      [this.items[p], this.items[i]] = [this.items[i], this.items[p]];
      i = p;
    }
  }
  pop(): number {
    const result = this.items[0].id,
      last = this.items.pop();
    if (this.items.length && last) {
      this.items[0] = last;
      let i = 0;
      while (true) {
        let c = i * 2 + 1;
        if (c >= this.items.length) break;
        if (c + 1 < this.items.length && this.items[c + 1].cost < this.items[c].cost) c++;
        if (this.items[i].cost <= this.items[c].cost) break;
        [this.items[i], this.items[c]] = [this.items[c], this.items[i]];
        i = c;
      }
    }
    return result;
  }
}
