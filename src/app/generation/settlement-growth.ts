import { Point } from '../map-model/point.model';
import { RoadClass } from '../map-model/road-network.model';
import { IntentRegion, SettlementTerrain } from './settlement-terrain';
import { area, bounds, hasPoint, Surface } from './surface-geometry';
import { RoadNetworkBuilder } from './road-network/road-network-builder';
import {
  createRandom,
  distance,
  distanceToPolyline,
  distanceToSegment,
  segmentIntersection,
} from './road-network/road-geometry';
import { SettlementRouter, WorkBudget } from './settlement-router';

export class SettlementGrowth {
  private readonly pendingComponents = new Set<string>();
  private readonly pendingZones = new Set<string>();

  needsCapacityReview(region: IntentRegion): boolean {
    return this.pendingZones.has(region.zone.id);
  }
  constructor(
    private readonly terrain: SettlementTerrain,
    private readonly builder: RoadNetworkBuilder,
    private readonly router: SettlementRouter,
    private readonly budget: WorkBudget,
    private readonly seed: number,
  ) {}

  grow(
    region: IntentRegion,
    requested: number,
    morphology: 'village' | 'city',
    completeCoverage = false,
  ): string[] {
    const warnings: string[] = [];
    if (requested === 0) return warnings;
    const totalArea = region.components.reduce((sum, c) => sum + area(c), 0);
    for (const [componentIndex, component] of region.components.entries()) {
      const anchor = this.terrain.anchor(component);
      if (!anchor) continue;
      const demand = Math.ceil((requested * area(component)) / Math.max(1, totalArea));
      if (!demand) continue;
      const districtId = `${region.zone.id}:${component[0][0][0].map((v) => Math.round(v)).join('-')}`;
      if (completeCoverage && !this.pendingComponents.has(districtId)) continue;
      if (completeCoverage) this.pendingComponents.delete(districtId);
      const nearby = this.builder.findNearestEdge(anchor);
      const width =
        region.zone.zoneType === 'market'
          ? 5
          : region.zone.zoneType === 'industrial'
            ? 7
            : morphology === 'city'
              ? 7
              : 5;
      const roadClass: RoadClass =
        region.zone.zoneType === 'market'
          ? 'aisle'
          : region.zone.zoneType === 'industrial'
            ? 'service-road'
            : morphology === 'city'
              ? 'street'
              : 'path';
      let connected = false;
      if (nearby) {
        const route = this.router.route(anchor, nearby.point, width, undefined, true);
        if (route && this.budget.take('roads')) {
          const added = this.builder.insertPolyline(
            route.points,
            {
              width,
              roadClass: nearby.distance > 320 ? 'main' : roadClass,
              source: { kind: 'district', id: region.zone.id },
              districtId,
              idHint: `${districtId}-access`,
              bridges: route.bridges,
            },
            (p) => this.router.valid(p, width, undefined, route.bridges),
          );
          connected = added.length > 0 || nearby.distance < 1;
          // Insertion already splits junctions. Only mark an access that actually reached the road.
          for (const edge of added) {
            const node = this.builder.getNode(edge.toNodeId);
            if (!node || distance(node.position, nearby.point) > 0.01) continue;
            const joinsSketch = this.builder
              .getEdges()
              .some(
                (road) =>
                  road.source.kind === 'sketch' &&
                  (road.fromNodeId === node.id || road.toNodeId === node.id),
              );
            if (joinsSketch) this.builder.setNodeKind(node.id, 'portal');
          }
        }
      }
      if (nearby && !connected)
        warnings.push(
          `Componente ${componentIndex + 1}: sin conexión exterior viable; conserva caminos locales.`,
        );
      const guide = this.builder.findNearestEdge(anchor, (e) => e.source.kind === 'sketch');
      const orientationEdge = guide && guide.distance < 220 ? guide.edge : null;
      const orientation = orientationEdge ? this.edgeAngle(orientationEdge.points) : 0;
      const u = { x: Math.cos(orientation), y: Math.sin(orientation) },
        v = { x: -u.y, y: u.x };
      const vertices = component[0][0].map(([x, y]) => ({ x: x - anchor.x, y: y - anchor.y }));
      const projection = (axis: Point) => vertices.map((p) => p.x * axis.x + p.y * axis.y);
      const us = projection(u),
        vs = projection(v);
      const minU = Math.min(...us),
        maxU = Math.max(...us),
        minV = Math.min(...vs),
        maxV = Math.max(...vs);
      const at = (x: number, y: number): Point => ({
        x: anchor.x + u.x * x + v.x * y,
        y: anchor.y + u.y * x + v.y * y,
      });
      const spacing =
        region.zone.zoneType === 'market'
          ? 42
          : region.zone.zoneType === 'industrial'
            ? 94
            : morphology === 'city'
              ? 70
              : 102;
      const offsets = [0];
      for (let i = 1; i * spacing < Math.max(-minV, maxV); i++)
        offsets.push(i * spacing, -i * spacing);
      const queue = offsets
        .filter((offset) => offset >= minV + 14 && offset <= maxV - 14)
        .map((offset) => ({ offset, priority: Math.abs(offset) }))
        .sort((a, b) => a.priority - b.priority || a.offset - b.offset);
      let estimatedFrontage = 0;
      this.insertRuns(
        at(0, minV + 12),
        at(0, maxV - 12),
        component,
        width,
        roadClass,
        region.zone.id,
        districtId,
      );
      for (const { offset } of queue) {
        if (!completeCoverage && estimatedFrontage >= demand * 1.5) {
          this.pendingComponents.add(districtId);
          this.pendingZones.add(region.zone.id);
          break;
        }
        const random = createRandom(
          `${this.seed}:${region.zone.id}:${Math.round(anchor.x)}:${Math.round(anchor.y)}:${offset}`,
        );
        const jitter = offset === 0 ? 0 : (random() - 0.5) * 8;
        const openness =
          morphology === 'village' && region.zone.zoneType === 'village'
            ? 0.65 + random() * 0.3
            : 1;
        const left = Math.max(minU + 12, minU * openness),
          right = Math.min(maxU - 12, maxU * openness);
        const length = this.insertRuns(
          at(left, offset + jitter),
          at(right, offset - jitter),
          component,
          width,
          roadClass,
          region.zone.id,
          districtId,
        );
        estimatedFrontage += ((length * 2) / (morphology === 'city' ? 24 : 32)) * 0.6;
      }
      if (morphology === 'city' || region.zone.zoneType === 'market') {
        for (
          let offset = spacing * 1.5;
          offset < Math.max(-minU, maxU) - 16;
          offset += spacing * 2
        ) {
          for (const side of [-1, 1]) {
            if (offset * side < minU + 16 || offset * side > maxU - 16) continue;
            this.insertRuns(
              at(offset * side, minV + 16),
              at(offset * side, maxV - 16),
              component,
              width,
              roadClass,
              region.zone.id,
              districtId,
            );
          }
        }
      }
      if (completeCoverage || estimatedFrontage < demand * 1.5)
        this.growBranches(component, width, roadClass, region.zone.id, districtId, spacing);
    }
    if (completeCoverage) this.pendingZones.delete(region.zone.id);
    return [...new Set(warnings)];
  }

  private growBranches(
    component: Surface,
    width: number,
    roadClass: RoadClass,
    zoneId: string,
    districtId: string,
    spacing: number,
  ): void {
    const b = bounds(component);
    const candidates: { point: Point; clearance: number }[] = [];
    // Interior samples reveal long concave arms missed by the regular street offsets.
    for (let y = b.minY + 16; y < b.maxY; y += 32)
      for (let x = b.minX + 16; x < b.maxX; x += 32) {
        const point = { x, y };
        if (!hasPoint(component, point)) continue;
        let clearance = Infinity;
        for (const polygon of component)
          for (const ring of polygon)
            for (let i = 1; i < ring.length; i++)
              clearance = Math.min(
                clearance,
                distanceToSegment(
                  point,
                  { x: ring[i - 1][0], y: ring[i - 1][1] },
                  { x: ring[i][0], y: ring[i][1] },
                ),
              );
        if (clearance >= width / 2 + 24) candidates.push({ point, clearance });
      }
    const maximumBranches = Math.min(
      24,
      Math.max(1, Math.ceil(area(component) / (spacing * spacing))),
    );
    for (let branch = 0; branch < maximumBranches; branch++) {
      const localEdges = this.builder
        .getEdges()
        .filter(
          (edge) =>
            edge.districtId === districtId ||
            edge.points.some((point) => hasPoint(component, point)),
        );
      if (!localEdges.length) {
        const center = candidates.slice().sort((a, b) => b.clearance - a.clearance)[0];
        if (!center) return;
        // A boundary-biased district anchor can fail even the first street. Seed safely inside.
        this.insertRuns(
          { x: center.point.x - spacing, y: center.point.y },
          { x: center.point.x + spacing, y: center.point.y },
          component,
          width,
          roadClass,
          zoneId,
          districtId,
        );
        if (!this.builder.getEdges().some((edge) => edge.districtId === districtId)) return;
        continue;
      }
      const ranked = candidates
        .map((candidate) => {
          const separation = Math.min(
            ...localEdges.map((edge) => distanceToPolyline(candidate.point, edge.points)),
          );
          return {
            ...candidate,
            separation,
            score: separation * Math.min(1, candidate.clearance / (spacing / 2)),
          };
        })
        .filter((candidate) => candidate.separation > spacing * 0.85)
        .sort(
          (a, b) =>
            b.score - a.score ||
            b.clearance - a.clearance ||
            a.point.y - b.point.y ||
            a.point.x - b.point.x,
        );
      const candidate = ranked[0];
      if (!candidate) return;
      candidates.splice(
        candidates.findIndex((item) => item.point === candidate.point),
        1,
      );
      const target = this.builder.findNearestEdge(candidate.point, (edge) =>
        localEdges.some((local) => local.id === edge.id),
      );
      if (!target) return;
      const route = this.router.route(candidate.point, target.point, width, component);
      if (!route || !this.budget.take('roads')) continue;
      this.builder.insertPolyline(
        route.points,
        {
          width,
          roadClass,
          source: { kind: 'district', id: zoneId },
          districtId,
          idHint: `${districtId}-branch-${Math.round(candidate.point.x)}-${Math.round(candidate.point.y)}`,
        },
        (points) => this.router.valid(points, width, component),
      );
    }
  }

  private insertRuns(
    start: Point,
    end: Point,
    component: Surface,
    width: number,
    roadClass: RoadClass,
    zoneId: string,
    districtId: string,
  ): number {
    const steps = Math.ceil(distance(start, end) / 8);
    let run: Point[] = [];
    let total = 0;
    const flush = () => {
      if (run.length < 4) {
        run = [];
        return;
      }
      const points = [run[1], run[run.length - 2]];
      run = [];
      if (distance(points[0], points[1]) < 16 || !this.router.valid(points, width, component))
        return;
      const nearest = this.builder.findNearestEdge(points[0]);
      if (
        nearest &&
        nearest.distance < width + 2 &&
        distanceToPolyline(points[1], nearest.edge.points) < width + 2
      )
        return;
      const localEdges = this.builder
        .getEdges()
        .filter((e) => e.districtId === districtId || e.points.some((p) => hasPoint(component, p)));
      const intersects = localEdges.some(
        (e) =>
          e.points
            .slice(1)
            .some((p, i) => segmentIntersection(points[0], points[1], e.points[i], p)) ||
          distanceToPolyline(points[0], e.points) < 0.01 ||
          distanceToPolyline(points[1], e.points) < 0.01,
      );
      if (localEdges.length && !intersects) {
        const middle = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
        const target = this.builder.findNearestEdge(middle, (e) =>
          localEdges.some((local) => local.id === e.id),
        );
        if (target && target.distance <= 6) {
          const dx = target.point.x - middle.x,
            dy = target.point.y - middle.y;
          points[0] = { x: points[0].x + dx, y: points[0].y + dy };
          points[1] = { x: points[1].x + dx, y: points[1].y + dy };
          if (!this.router.valid(points, width, component)) return;
        } else {
          const route = target ? this.router.route(middle, target.point, width, component) : null;
          if (!route || !this.budget.take('roads')) return;
          const connector = this.builder.insertPolyline(
            route.points,
            {
              width,
              roadClass,
              source: { kind: 'district', id: zoneId },
              districtId,
              idHint: `${districtId}-return`,
            },
            (p) => this.router.valid(p, width, component),
          );
          if (
            !connector.length &&
            (this.builder.findNearestEdge(middle)?.distance ?? Infinity) > 0.01
          )
            return;
        }
      }
      if (!this.budget.take('roads')) return;
      const added = this.builder.insertPolyline(
        points,
        {
          width,
          roadClass,
          source: { kind: 'district', id: zoneId },
          districtId,
          idHint: `${districtId}-${Math.round(points[0].x)}-${Math.round(points[0].y)}`,
        },
        (p) => this.router.valid(p, width, component),
      );
      if (added.length) total += distance(points[0], points[1]);
    };
    for (let i = 0; i <= steps; i++) {
      const point = {
        x: start.x + ((end.x - start.x) * i) / steps,
        y: start.y + ((end.y - start.y) * i) / steps,
      };
      if (hasPoint(component, point)) run.push(point);
      else flush();
    }
    flush();
    return total;
  }

  private edgeAngle(points: readonly Point[]): number {
    const a = points[0],
      b = points[points.length - 1];
    return Math.atan2(b.y - a.y, b.x - a.x);
  }
}
