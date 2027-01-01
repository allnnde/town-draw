import { GeneratedNonRoadObject } from '../map-model/generated-object.model';
import { Point } from '../map-model/point.model';
import { RoadEdge } from '../map-model/road-network.model';
import { IntentRegion } from './settlement-terrain';
import {
  area,
  contains,
  corridor,
  overlaps,
  rectangle,
  subtract,
  Surface,
  union,
} from './surface-geometry';
import { createRandom, distance, polylineLength } from './road-network/road-geometry';
import { WorkBudget } from './settlement-router';

export interface FrontageParcel {
  id: string;
  zoneId: string;
  roadEdgeId: string;
  footprint: Surface;
  access: Surface;
  lot: Surface;
  object: GeneratedNonRoadObject;
}

export class SettlementParcels {
  readonly parcels: FrontageParcel[] = [];
  private occupied: { surface: Surface; minX: number; minY: number; maxX: number; maxY: number }[] =
    [];

  place(
    region: IntentRegion,
    edges: readonly RoadEdge[],
    requested: number,
    morphology: 'village' | 'city',
    seed: number,
    budget: WorkBudget,
  ): FrontageParcel[] {
    const weights = region.components.map((component) => area(component));
    const total = weights.reduce((sum, a) => sum + a, 0);
    const quotas = weights.map((a) => Math.floor((requested * a) / Math.max(1, total)));
    let remainder = requested - quotas.reduce((sum, n) => sum + n, 0);
    const order = weights
      .map((a, i) => ({ i, fraction: (requested * a) / Math.max(1, total) - quotas[i] }))
      .sort((a, b) => b.fraction - a.fraction || a.i - b.i);
    for (const item of order) {
      if (remainder <= 0) break;
      quotas[item.i]++;
      remainder--;
    }
    const accepted: FrontageParcel[] = [];
    for (const [i, component] of region.components.entries())
      accepted.push(
        ...this.placeComponent(region, component, edges, quotas[i], morphology, seed, budget),
      );
    // One bounded revision redistributes only unmet demand into still accessible frontage.
    for (const component of region.components) {
      if (accepted.length >= requested) break;
      accepted.push(
        ...this.placeComponent(
          region,
          component,
          edges,
          requested - accepted.length,
          morphology,
          seed,
          budget,
        ),
      );
    }
    return accepted;
  }

  private placeComponent(
    region: IntentRegion,
    component: Surface,
    edges: readonly RoadEdge[],
    requested: number,
    morphology: 'village' | 'city',
    seed: number,
    budget: WorkBudget,
  ): FrontageParcel[] {
    const roads = union(...edges.map((e) => corridor(e.points, e.width + 4)));
    const parcelable = subtract(component, roads);
    const accepted: FrontageParcel[] = [];
    const ordered = edges
      .filter((e) => e.points.some((p) => contains(component, rectangle(p, 1, 1))))
      .sort((a, b) => a.id.localeCompare(b.id));
    const frontage =
      region.zone.zoneType === 'market'
        ? 18
        : region.zone.zoneType === 'industrial'
          ? 42
          : morphology === 'city'
            ? 24
            : 32;
    for (const edge of ordered) {
      for (let segment = 1; segment < edge.points.length; segment++) {
        const a = edge.points[segment - 1],
          b = edge.points[segment],
          length = distance(a, b);
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const cornerClearance = edge.width / 2 + 5;
        const fronts = subdivideFrontage(length - cornerClearance * 2, frontage).map((front) => ({
          start: front.start + cornerClearance,
          end: front.end + cornerClearance,
        }));
        for (const [slot, interval] of fronts.entries())
          for (const side of [-1, 1]) {
            if (accepted.length >= requested) return accepted;
            if (!budget.take('placements')) return accepted;
            const t = (interval.start + interval.end) / 2 / length;
            const front = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
            const id = `${region.zone.id}-${Math.round(front.x * 10)}-${Math.round(front.y * 10)}-${side}`;
            const random = createRandom(`${seed}:${id}`);
            if (region.zone.zoneType === 'village' && morphology === 'village' && random() < 0.18)
              continue;
            // Dimensions are chosen before testing the footprint and are never enlarged afterwards.
            const width =
              region.zone.zoneType === 'market'
                ? 11 + random() * 3
                : region.zone.zoneType === 'industrial'
                  ? 24 + random() * 6
                  : 14 + random() * 4;
            const height =
              region.zone.zoneType === 'market'
                ? 9 + random() * 3
                : region.zone.zoneType === 'industrial'
                  ? 26 + random() * 8
                  : morphology === 'city'
                    ? 18 + random() * 5
                    : 20 + random() * 7;
            const setback = edge.width / 2 + 4;
            const normal = { x: -Math.sin(angle) * side, y: Math.cos(angle) * side };
            const offset = setback + height / 2;
            const position = { x: front.x + normal.x * offset, y: front.y + normal.y * offset };
            const footprint = rectangle(position, width, height, angle);
            const margin = rectangle(position, width + 4, height + 4, angle);
            const lot = rectangle(
              {
                x: front.x + normal.x * (setback + (height + 8) / 2),
                y: front.y + normal.y * (setback + (height + 8) / 2),
              },
              interval.end - interval.start - 2,
              height + 8,
              angle,
            );
            const access = rectangle(
              {
                x: front.x + (normal.x * (edge.width / 2 + setback)) / 2,
                y: front.y + (normal.y * (edge.width / 2 + setback)) / 2,
              },
              Math.min(6, width),
              setback - edge.width / 2 + 2,
              angle,
            );
            if (
              !contains(parcelable, lot) ||
              !contains(component, access) ||
              overlaps(margin, roads) ||
              this.collides(margin)
            )
              continue;
            const type =
              region.zone.zoneType === 'market'
                ? 'generated-market-stall'
                : region.zone.zoneType === 'industrial'
                  ? 'generated-industrial-structure'
                  : 'generated-building';
            const object = {
              id: `generated-${id}`,
              type,
              position,
              width,
              height,
              rotation: angle,
              variant: Math.floor(random() * 4),
            } as GeneratedNonRoadObject;
            const parcel = {
              id,
              zoneId: region.zone.id,
              roadEdgeId: edge.id,
              footprint,
              access,
              lot,
              object,
            };
            accepted.push(parcel);
            this.parcels.push(parcel);
            this.occupy(margin);
          }
      }
    }
    return accepted;
  }

  occupy(surface: Surface): void {
    const points = surface.flatMap((p) => p[0]);
    this.occupied.push({
      surface,
      minX: Math.min(...points.map((p) => p[0])),
      minY: Math.min(...points.map((p) => p[1])),
      maxX: Math.max(...points.map((p) => p[0])),
      maxY: Math.max(...points.map((p) => p[1])),
    });
  }

  collides(surface: Surface): boolean {
    const points = surface.flatMap((p) => p[0]);
    const minX = Math.min(...points.map((p) => p[0])),
      minY = Math.min(...points.map((p) => p[1])),
      maxX = Math.max(...points.map((p) => p[0])),
      maxY = Math.max(...points.map((p) => p[1]));
    return this.occupied.some(
      (o) =>
        o.maxX >= minX &&
        o.minX <= maxX &&
        o.maxY >= minY &&
        o.minY <= maxY &&
        overlaps(o.surface, surface),
    );
  }

  occupiedArea(zoneId: string): number {
    return this.parcels
      .filter((p) => p.zoneId === zoneId)
      .reduce((sum, p) => sum + area(p.footprint), 0);
  }
}

export function subdivideFrontage(
  length: number,
  minimumFrontage: number,
): { start: number; end: number }[] {
  const result: { start: number; end: number }[] = [];
  const split = (start: number, end: number) => {
    if (end - start >= minimumFrontage * 2) {
      const middle = (start + end) / 2;
      split(start, middle);
      split(middle, end);
    } else if (end - start >= minimumFrontage) result.push({ start, end });
  };
  split(0, length);
  return result;
}
