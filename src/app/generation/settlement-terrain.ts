import { GenerationInput } from '../map-model/generation.model';
import { ZoneSketch, RiverSketch } from '../map-model/sketch-object.model';
import { getZoneCoveragePolygon } from '../map-model/zone-coverage.util';
import { Point } from '../map-model/point.model';
import {
  area,
  bounds,
  corridor,
  expand,
  hasPoint,
  intersect,
  polygon,
  rectangle,
  subtract,
  Surface,
  union,
} from './surface-geometry';
import { distanceToSegment } from './road-network/road-geometry';
import { simplifyGuide } from './intent-polylines';

export interface IntentRegion {
  zone: ZoneSketch;
  core: Surface;
  envelope: Surface;
  components: Surface[];
  usableArea: number;
}

export class SettlementTerrain {
  readonly map: Surface;
  readonly water: Surface;
  readonly rivers: RiverSketch[];
  readonly regions: IntentRegion[];

  constructor(input: GenerationInput) {
    this.map = rectangle({ x: input.width / 2, y: input.height / 2 }, input.width, input.height);
    this.rivers = input.sketchObjects
      .filter((o): o is RiverSketch => o.type === 'river')
      .map((river) => ({
        ...river,
        points: simplifyGuide(river.points, Math.min(4, river.width / 4)),
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
    this.water = union(...this.rivers.map((r) => corridor(r.points, r.width + 8)));
    const zones = input.sketchObjects.filter((o): o is ZoneSketch => o.type === 'zone');
    const raw = zones.map((zone) =>
      intersect(polygon(getZoneCoveragePolygon(structuredClone(zone))), this.map),
    );
    const dominant = raw.map((shape, i) => subtract(shape, ...raw.slice(i + 1)));
    const envelopes = dominant.map((shape, i) =>
      union(
        ...shape.map((component) =>
          subtract(
            intersect(expand([component], 12), this.map),
            this.water,
            ...dominant.filter((_, j) => j !== i),
          ),
        ),
      ),
    );
    // Resolve competing soft margins before roads and parcels, using local distance and paint priority.
    for (let i = 0; i < zones.length; i++)
      for (let j = i + 1; j < zones.length; j++) {
        const shared = intersect(envelopes[i], envelopes[j]);
        if (!shared.length) continue;
        const b = bounds(shared),
          first: Surface[] = [],
          second: Surface[] = [];
        for (let y = Math.floor(b.minY / 8) * 8; y < b.maxY; y += 8)
          for (let x = Math.floor(b.minX / 8) * 8; x < b.maxX; x += 8) {
            const cell = intersect(shared, rectangle({ x: x + 4, y: y + 4 }, 8, 8));
            if (!cell.length) continue;
            const p = { x: x + 4, y: y + 4 };
            (distanceToSurface(p, dominant[i]) < distanceToSurface(p, dominant[j]) - 0.001
              ? first
              : second
            ).push(cell);
          }
        envelopes[i] = subtract(envelopes[i], union(...second));
        envelopes[j] = subtract(envelopes[j], union(...first));
      }
    this.regions = zones.map((zone, i) => {
      const core = subtract(dominant[i], this.water);
      // Each original component keeps a bounded envelope. Competing uses and water remain hard obstacles.
      const envelope = envelopes[i];
      const components = envelope.map((component) => [component]);
      return { zone, core, envelope, components, usableArea: area(core) };
    });
  }

  anchor(surface: Surface): Point | null {
    if (!surface.length) return null;
    const b = bounds(surface);
    const center = { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
    if (hasPoint(surface, center)) return center;
    let best: Point | null = null,
      bestDistance = Infinity;
    for (let y = b.minY + 8; y < b.maxY; y += 16)
      for (let x = b.minX + 8; x < b.maxX; x += 16) {
        const p = { x, y },
          d = Math.hypot(x - center.x, y - center.y);
        if (d < bestDistance && hasPoint(surface, p)) {
          best = p;
          bestDistance = d;
        }
      }
    return best;
  }
}

function distanceToSurface(point: Point, surface: Surface): number {
  if (hasPoint(surface, point)) return 0;
  let result = Infinity;
  for (const rings of surface)
    for (const ring of rings)
      for (let i = 1; i < ring.length; i++) {
        result = Math.min(
          result,
          distanceToSegment(
            point,
            { x: ring[i - 1][0], y: ring[i - 1][1] },
            { x: ring[i][0], y: ring[i][1] },
          ),
        );
      }
  return result;
}
