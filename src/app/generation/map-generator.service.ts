import { Injectable } from '@angular/core';
import { GENERATED_MAP_SCHEMA_VERSION } from '../map-model/generated-map.model';
import { GeneratedNonRoadObject } from '../map-model/generated-object.model';
import {
  GenerationInput,
  GenerationResult,
  ZoneGenerationSummary,
} from '../map-model/generation.model';
import { Point } from '../map-model/point.model';
import { RoadSketch } from '../map-model/sketch-object.model';
import { RoadNetworkBuilder } from './road-network/road-network-builder';
import { RoadNetworkValidator } from './road-network/road-network-validator';
import { createRandom } from './road-network/road-geometry';
import { simplifyGuide } from './intent-polylines';
import { estimateResidentialDemand, RESIDENTS_PER_BUILDING } from './residential-demand';
import { SettlementTerrain } from './settlement-terrain';
import { SettlementRouter, WorkBudget } from './settlement-router';
import { SettlementGrowth } from './settlement-growth';
import { SettlementParcels } from './settlement-parcels';
import { area, bounds, contains, corridor, disc, subtract, union } from './surface-geometry';

@Injectable({ providedIn: 'root' })
export class MapGeneratorService {
  generate(input: GenerationInput): GenerationResult {
    const snapshot: GenerationInput = {
      ...input,
      sketchObjects: structuredClone(input.sketchObjects),
    };
    const terrain = new SettlementTerrain(snapshot),
      builder = new RoadNetworkBuilder();
    const plannedUnits = terrain.regions.reduce(
      (sum, r) =>
        sum +
        (r.zone.zoneType === 'village'
          ? estimateResidentialDemand(r.zone, r.usableArea).requestedUnits
          : (r.usableArea * r.zone.density) / 400),
      0,
    );
    const usableArea = terrain.regions.reduce((sum, r) => sum + r.usableArea, 0);
    const budget = new WorkBudget({
      roads:
        input.budgets?.maxRoadCandidates ??
        Math.min(1600, Math.max(64, Math.ceil(usableArea / 4000 + plannedUnits / 2))),
      placements:
        input.budgets?.maxPlacements ??
        Math.min(30000, Math.max(256, Math.ceil(plannedUnits * 40))),
      search:
        input.budgets?.maxSearchStates ??
        Math.min(50000, Math.max(512, Math.ceil((input.width * input.height) / 32))),
    });
    const router = new SettlementRouter(terrain, builder, budget);
    const warnings: string[] = [];
    const guides = snapshot.sketchObjects
      .filter((o): o is RoadSketch => o.type === 'road')
      .sort(
        (a, b) =>
          ({ main: 0, secondary: 1, path: 2 })[a.roadType] -
            { main: 0, secondary: 1, path: 2 }[b.roadType] || a.id.localeCompare(b.id),
      );
    for (const guide of guides) {
      const width = { main: 10, secondary: 7, path: 4 }[guide.roadType];
      const points = simplifyGuide(guide.points, 4).map((p) => ({
        x: Math.max(width / 2, Math.min(input.width - width / 2, p.x)),
        y: Math.max(width / 2, Math.min(input.height - width / 2, p.y)),
      }));
      for (let i = 1; i < points.length; i++) {
        if (!budget.take('roads')) break;
        const guideEnvelope = corridor(guide.points, width + 40);
        const route = router.route(points[i - 1], points[i], width, guideEnvelope, true);
        if (route)
          builder.insertPolyline(
            route.points,
            {
              width,
              roadClass: guide.roadType,
              source: { kind: 'sketch', id: guide.id },
              idHint: guide.id,
              bridges: route.bridges,
            },
            (p) => router.valid(p, width, guideEnvelope, route.bridges),
          );
        else
          warnings.push(
            'Carretera ' + guide.id + ': no se pudo resolver un tramo sobre el terreno disponible.',
          );
      }
    }
    const growth = new SettlementGrowth(terrain, builder, router, budget, input.seed);
    const summaries: ZoneGenerationSummary[] = terrain.regions.map((region) => {
      const residential = region.zone.zoneType === 'village';
      const demand = residential
        ? estimateResidentialDemand(region.zone, region.usableArea)
        : {
            requestedUnits: Math.round(
              (region.usableArea * Math.max(0, Math.min(1, region.zone.density))) /
                (region.zone.zoneType === 'market'
                  ? 900
                  : region.zone.zoneType === 'industrial'
                    ? 3600
                    : 400),
            ),
            requestedPopulation: 0,
            capacity: 0,
            plannedDensity: region.zone.density,
            morphology: 'village' as const,
          };
      const localWarnings =
        region.zone.zoneType === 'forest'
          ? []
          : growth.grow(region, demand.requestedUnits, demand.morphology);
      if (region.usableArea <= 0.02) localWarnings.push('No queda suelo útil en esta intención.');
      return {
        zoneId: region.zone.id,
        zoneType: region.zone.zoneType,
        ...demand,
        ...(residential ? {} : { morphology: undefined }),
        usableArea: region.usableArea,
        occupiedArea: 0,
        buildingCount: 0,
        fulfilledPopulation: 0,
        warnings: localWarnings,
      };
    });
    // A bounded second growth pass is driven by real accessible parcels, not the length estimate.
    const preview = new SettlementParcels();
    for (const region of terrain.regions.filter(
      (r) => r.zone.zoneType !== 'forest' && growth.needsCapacityReview(r),
    )) {
      const summary = summaries.find((s) => s.zoneId === region.zone.id)!;
      const accepted = preview.place(
        region,
        builder.toNetwork().edges,
        summary.requestedUnits,
        summary.morphology ?? 'village',
        input.seed,
        budget,
      );
      if (accepted.length < summary.requestedUnits)
        summary.warnings.push(
          ...growth.grow(region, summary.requestedUnits, summary.morphology ?? 'village', true),
        );
    }
    const roadNetwork = builder.toNetwork();
    const parcels = new SettlementParcels();
    const objects: GeneratedNonRoadObject[] = terrain.rivers.map((r) => ({
      id: 'generated-' + r.id,
      type: 'generated-river',
      points: r.points.map((p) => ({ ...p })),
      width: r.width + 8,
    }));
    for (const region of terrain.regions.filter((r) => r.zone.zoneType !== 'forest')) {
      const summary = summaries.find((s) => s.zoneId === region.zone.id)!;
      const accepted = parcels.place(
        region,
        roadNetwork.edges,
        summary.requestedUnits,
        summary.morphology ?? 'village',
        input.seed,
        budget,
      );
      objects.push(...accepted.map((p) => p.object));
      summary.buildingCount = accepted.length;
      summary.occupiedArea = parcels.occupiedArea(region.zone.id);
      summary.fulfilledPopulation =
        region.zone.zoneType === 'village'
          ? Math.min(summary.requestedPopulation, accepted.length * RESIDENTS_PER_BUILDING)
          : 0;
      summary.capacity =
        region.zone.zoneType === 'village' ? accepted.length * RESIDENTS_PER_BUILDING : 0;
      if (accepted.length < summary.requestedUnits)
        summary.warnings.push(
          (budget.limited
            ? 'Demanda pendiente al alcanzar el límite de cálculo: '
            : 'Demanda sin espacio accesible: ') +
            (summary.requestedUnits - accepted.length) +
            ' unidades pendientes.',
        );
    }
    const roadArea = union(...roadNetwork.edges.map((e) => corridor(e.points, e.width + 6)));
    for (const region of terrain.regions.filter((r) => r.zone.zoneType === 'forest')) {
      const summary = summaries.find((s) => s.zoneId === region.zone.id)!;
      if (region.zone.density === 0) continue;
      const ground = subtract(region.envelope, roadArea),
        b = bounds(ground);
      for (let y = Math.ceil(b.minY / 20) * 20; y < b.maxY; y += 20)
        for (let x = Math.ceil(b.minX / 20) * 20; x < b.maxX; x += 20) {
          if (!budget.take('placements')) break;
          const random = createRandom(input.seed + ':' + region.zone.id + ':' + x + ':' + y);
          if (random() > region.zone.density) continue;
          const position = { x: x + (random() - 0.5) * 8, y: y + (random() - 0.5) * 8 },
            footprint = disc(position, 9);
          if (!contains(ground, footprint) || parcels.collides(footprint)) continue;
          parcels.occupy(footprint);
          objects.push({
            id: 'generated-' + region.zone.id + '-' + x + '-' + y,
            type: 'generated-tree',
            position,
            rotation: random() * Math.PI * 2,
            variant: Math.floor(random() * 4),
          });
          summary.buildingCount++;
          summary.occupiedArea += area(footprint);
        }
      if (summary.buildingCount < summary.requestedUnits)
        summary.warnings.push(
          'La vegetación se ajustó al suelo libre de agua, estructuras y caminos.',
        );
    }
    if (budget.limited)
      warnings.push('Se alcanzó el presupuesto de generación; el resultado válido es parcial.');
    for (const edge of roadNetwork.edges) {
      if (!router.valid(edge.points, edge.width, undefined, edge.bridges))
        throw new Error('La carretera generada no respeta la superficie disponible: ' + edge.id);
    }
    new RoadNetworkValidator().assertValid(roadNetwork, objects);
    return {
      generatedMap: { schemaVersion: GENERATED_MAP_SCHEMA_VERSION, roadNetwork, objects },
      summary: {
        zones: summaries,
        warnings: [...new Set(warnings)],
        budgetLimited: budget.limited,
      },
    };
  }
}
