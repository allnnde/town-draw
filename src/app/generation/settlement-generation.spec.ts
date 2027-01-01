import { MapGeneratorService } from './map-generator.service';
import { GenerationInput } from '../map-model/generation.model';
import { SketchObject, ZoneSketch } from '../map-model/sketch-object.model';
import { SettlementTerrain } from './settlement-terrain';
import {
  area,
  contains,
  corridor,
  disc,
  overlaps,
  rectangle,
  subtract,
  union,
} from './surface-geometry';
import { RoadNetworkValidator } from './road-network/road-network-validator';
import { distanceToPolyline } from './road-network/road-geometry';
import { ExportImportService } from '../storage/export-import.service';
import { MAP_PROJECT_VERSION } from '../map-model/map-project.model';
import { deriveZonePolygonFromBrushStamps } from '../map-model/brush-zone-polygon.util';
import { DEFAULT_ZONE_BRUSH_RADIUS } from '../map-model/zone-coverage.util';
import { overlappingCorridorsRegression } from './fixtures/overlapping-corridors-regression.fixture';

const zone = (id: string, x: number, y: number, size: number, density = 1): ZoneSketch => ({
  id,
  type: 'zone',
  zoneType: 'village',
  density,
  polygon: [
    { x, y },
    { x: x + size, y },
    { x: x + size, y: y + size },
    { x, y: y + size },
  ],
});
const input = (
  sketchObjects: SketchObject[],
  extra: Partial<GenerationInput> = {},
): GenerationInput => ({ sketchObjects, width: 1800, height: 1400, seed: 37, ...extra });
const generator = new MapGeneratorService();
// The two largest fixtures verify every pair of footprints in addition to generation.
const largeGeometryTimeout = 20_000;

function assertGeometry(source: GenerationInput) {
  const result = generator.generate(source),
    terrain = new SettlementTerrain(source),
    map = result.generatedMap;
  const roads = union(...map.roadNetwork.edges.map((e) => corridor(e.points, e.width)));
  const footprints = map.objects
    .filter((o) => o.type !== 'generated-river')
    .map((o) =>
      o.type === 'generated-tree'
        ? disc(o.position, 9)
        : rectangle(o.position, o.width, o.height, o.rotation ?? 0),
    );
  for (const [i, footprint] of footprints.entries()) {
    expect(contains(terrain.map, footprint)).toBe(true);
    expect(overlaps(terrain.water, footprint)).toBe(false);
    expect(overlaps(roads, footprint)).toBe(false);
    for (let j = 0; j < i; j++) expect(overlaps(footprint, footprints[j])).toBe(false);
  }
  for (const edge of map.roadNetwork.edges) {
    const bridgeArea = union(
      ...(edge.bridges ?? []).map((b) => rectangle(b.position, b.width, b.height, b.angle)),
    );
    expect(contains(terrain.map, corridor(edge.points, edge.width))).toBe(true);
    expect(overlaps(subtract(corridor(edge.points, edge.width), bridgeArea), terrain.water)).toBe(
      false,
    );
  }
  for (const object of map.objects) {
    if (object.type === 'generated-river' || object.type === 'generated-tree') continue;
    expect(
      map.roadNetwork.edges.some(
        (edge) =>
          distanceToPolyline(object.position, edge.points) <=
          edge.width / 2 + object.height / 2 + 7,
      ),
    ).toBe(true);
  }
  expect(new RoadNetworkValidator().validate(map.roadNetwork, map.objects)).toEqual([]);
  return result;
}

describe('medieval settlement acceptance', () => {
  it.each([false, true])(
    'keeps a gently bending road connected across a river (reverse=%s)',
    (reverse) => {
      const points = [
        { x: 100, y: 240 },
        { x: 300, y: 210 },
        { x: 700, y: 190 },
        { x: 900, y: 160 },
      ];
      const { roadNetwork } = assertGeometry(
        input([
          {
            id: 'river',
            type: 'river',
            width: 26,
            points: [
              { x: 500, y: 0 },
              { x: 500, y: 400 },
            ],
          },
          {
            id: 'road',
            type: 'road',
            roadType: 'main',
            points: reverse ? points.reverse() : points,
          },
        ]),
      ).generatedMap;
      expect(roadNetwork.edges.flatMap((edge) => edge.bridges ?? [])).toHaveLength(1);
      expect(roadNetwork.nodes.map((node) => node.position)).toEqual(
        expect.arrayContaining(points),
      );
      expect(
        new RoadNetworkValidator().areEdgesConnected(
          roadNetwork,
          roadNetwork.edges.map((edge) => edge.id),
        ),
      ).toBe(true);
    },
  );
  it(
    'integrates the overlapping corridors in the original nine-object Chrome sketch',
    () => {
      const source = structuredClone(overlappingCorridorsRegression);
      const before = structuredClone(source.sketchObjects);
      const result = assertGeometry(source);
      expect(result.generatedMap.roadNetwork.edges.length).toBeGreaterThan(0);
      expect(
        result.generatedMap.objects.some((object) => object.type === 'generated-building'),
      ).toBe(true);
      expect(source.sketchObjects).toEqual(before);
    },
    largeGeometryTimeout,
  );
  it.each([220, 280, 340, 400])(
    'serves both arms of a narrow %s-unit L drawn with the actual zone brush',
    (length) => {
      const stamps = [];
      for (let x = 200 + length; x >= 200; x -= 30)
        stamps.push({ position: { x, y: 150 }, radius: DEFAULT_ZONE_BRUSH_RADIUS });
      for (let y = 180; y <= 150 + length; y += 30)
        stamps.push({ position: { x: 200, y }, radius: DEFAULT_ZONE_BRUSH_RADIUS });
      const z: ZoneSketch = {
        ...zone('brush-l', 80, 80, 500),
        polygon: deriveZonePolygonFromBrushStamps(stamps),
        residential: { demandMode: 'density', morphology: 'city' },
      };
      const result = assertGeometry(input([z]));
      const buildings = result.generatedMap.objects.filter((o) => o.type === 'generated-building');
      expect(
        buildings.filter((o) => o.position.y > 150 + length * 0.6).length,
        JSON.stringify({ polygon: z.polygon, summary: result.summary }),
      ).toBeGreaterThan(1);
      expect(buildings.filter((o) => o.position.x > 200 + length * 0.6).length).toBeGreaterThan(1);
    },
  );
  it('reproduces output after a real JSON parser round trip', async () => {
    const z = zone('reload', 80, 80, 500, 0.8);
    z.residential = { demandMode: 'inhabitants', populationTarget: 400, morphology: 'city' };
    const source = input([z]);
    const first = generator.generate(source);
    const project = {
      id: 'roundtrip',
      name: 'Round trip',
      version: MAP_PROJECT_VERSION,
      width: source.width,
      height: source.height,
      generationSeed: source.seed,
      sketchObjects: source.sketchObjects,
      generatedMap: first.generatedMap,
      createdAt: '2026-10-07T00:00:00Z',
      updatedAt: '2026-10-07T00:00:00Z',
    };
    const imported = await new ExportImportService().importProject({
      text: async () => JSON.stringify(project),
    } as File);
    expect(imported.migrationNotice).toBeUndefined();
    expect(imported.generatedMap).toEqual(first.generatedMap);
    expect(
      generator.generate({
        sketchObjects: imported.sketchObjects,
        width: imported.width,
        height: imported.height,
        seed: imported.generationSeed ?? 0,
      }),
    ).toEqual(first);
  });
  it(
    'grows a large city beyond the former 38 building cap',
    () => {
      const z = zone('large', 80, 80, 700);
      z.residential = { demandMode: 'density', morphology: 'city' };
      const result = assertGeometry(input([z]));
      expect(
        result.generatedMap.objects.filter((o) => o.type === 'generated-building').length,
      ).toBeGreaterThan(150);
      expect(result.summary.zones[0].fulfilledPopulation).toBe(
        result.summary.zones[0].buildingCount * 5,
      );
      expect(result.summary.zones[0].morphology).toBe('city');
    },
    largeGeometryTimeout,
  );
  it('density scales with usable area instead of a per-zone maximum', () => {
    const small = generator.generate(input([zone('same', 80, 80, 220)]));
    const large = generator.generate(input([zone('same', 80, 80, 500)]));
    expect(large.summary.zones[0].requestedUnits).toBeGreaterThan(
      small.summary.zones[0].requestedUnits * 4,
    );
    expect(large.summary.zones[0].buildingCount).toBeGreaterThan(
      small.summary.zones[0].buildingCount,
    );
  });
  it('same inhabitants in less area increase pressure without inventing people', () => {
    const z = zone('people', 80, 80, 500);
    z.residential = { demandMode: 'inhabitants', populationTarget: 600, morphology: 'auto' };
    const a = generator.generate(input([z]));
    const b = generator.generate(
      input([{ ...zone('people', 80, 80, 200), residential: z.residential }]),
    );
    expect(a.summary.zones[0].requestedPopulation).toBe(600);
    expect(b.summary.zones[0].plannedDensity).toBeGreaterThan(a.summary.zones[0].plannedDensity);
    expect(b.summary.zones[0].fulfilledPopulation).toBeLessThan(600);
    expect(b.summary.zones[0].warnings.length).toBeGreaterThan(0);
  });
  it('keeps explicit morphology independent of demand and gives cities useful loops', () => {
    const z = zone('profile', 80, 80, 500, 0.8);
    const city = assertGeometry(
      input([{ ...z, residential: { demandMode: 'density', morphology: 'city' } }]),
    );
    const village = assertGeometry(
      input([{ ...z, residential: { demandMode: 'density', morphology: 'village' } }]),
    );
    expect(city.summary.zones[0].requestedUnits).toBe(village.summary.zones[0].requestedUnits);
    expect(city.generatedMap.roadNetwork.edges.length).toBeGreaterThan(
      village.generatedMap.roadNetwork.edges.length,
    );
    expect(city.generatedMap.roadNetwork.edges.length).toBeGreaterThan(
      city.generatedMap.roadNetwork.nodes.length - 1,
    );
  });
  it('does not impose minimum buildings or local roads for zero demand', () => {
    const result = generator.generate(input([zone('empty', 80, 80, 500, 0)]));
    expect(result.generatedMap.objects).toEqual([]);
    expect(result.generatedMap.roadNetwork.edges).toEqual([]);
  });
  it('does not spend placement budget or claim partial output on a zero-density forest', () => {
    const result = generator.generate(
      input([{ ...zone('empty-forest', 80, 80, 700, 0), zoneType: 'forest' }], {
        budgets: { maxPlacements: 0 },
      }),
    );
    expect(result.generatedMap.objects).toEqual([]);
    expect(result.summary.budgetLimited).toBe(false);
  });
  it.each(['concave', 'narrow', 'separate'] as const)(
    'keeps full footprints and frontage valid in %s terrain',
    (kind) => {
      const z = zone(kind, 80, 80, 500);
      if (kind === 'concave')
        z.polygon = [
          { x: 80, y: 80 },
          { x: 600, y: 80 },
          { x: 600, y: 210 },
          { x: 240, y: 210 },
          { x: 240, y: 600 },
          { x: 80, y: 600 },
        ];
      if (kind === 'narrow')
        z.polygon = [
          { x: 80, y: 80 },
          { x: 650, y: 80 },
          { x: 650, y: 123 },
          { x: 80, y: 123 },
        ];
      const sketches: SketchObject[] = [z];
      if (kind === 'separate')
        sketches.push({
          id: 'divider',
          type: 'river',
          points: [
            { x: 320, y: 0 },
            { x: 320, y: 1400 },
          ],
          width: 100,
        });
      const result = assertGeometry(input(sketches));
      if (kind === 'concave')
        expect(
          result.generatedMap.objects.some(
            (o) => o.type === 'generated-building' && o.position.y > 300 && o.position.x < 240,
          ),
        ).toBe(true);
      if (kind === 'separate')
        expect(
          result.generatedMap.objects
            .filter((o) => o.type === 'generated-building')
            .some((o) => o.position.x > 375),
        ).toBe(true);
    },
  );
  it('respects dominant uses and integrates markets, workshops and vegetation', () => {
    const sketches: SketchObject[] = [
      zone('homes', 80, 80, 550, 0.7),
      { ...zone('market', 140, 140, 180, 0.8), zoneType: 'market' },
      { ...zone('workshops', 360, 140, 190, 0.8), zoneType: 'industrial' },
      { ...zone('trees', 100, 410, 380, 0.7), zoneType: 'forest' },
    ];
    const result = assertGeometry(input(sketches));
    const types = new Set(result.generatedMap.objects.map((o) => o.type));
    expect(types.has('generated-market-stall'), JSON.stringify(result.summary.zones)).toBe(true);
    expect(types.has('generated-industrial-structure')).toBe(true);
    expect(types.has('generated-tree')).toBe(true);
    expect(
      result.summary.zones
        .filter((z) => z.zoneType !== 'village')
        .every((z) => z.fulfilledPopulation === 0),
    ).toBe(true);
    const terrain = new SettlementTerrain(input(sketches));
    for (const object of result.generatedMap.objects.filter((o) => o.type === 'generated-building'))
      expect(
        contains(
          terrain.regions[0].envelope,
          rectangle(object.position, object.width, object.height, object.rotation ?? 0),
        ),
      ).toBe(true);
  });
  it('shares an access between nearby districts even with no sketched road', () => {
    const result = assertGeometry(input([zone('west', 80, 80, 220), zone('east', 330, 80, 220)]));
    expect(
      new RoadNetworkValidator().areEdgesConnected(
        result.generatedMap.roadNetwork,
        result.generatedMap.roadNetwork.edges.map((e) => e.id),
      ),
    ).toBe(true);
  });
  it('resolves water identically in both sketch orders', () => {
    const river: SketchObject = {
      id: 'water',
      type: 'river',
      points: [
        { x: 300, y: 0 },
        { x: 300, y: 1400 },
      ],
      width: 28,
    };
    const road: SketchObject = {
      id: 'road',
      type: 'road',
      roadType: 'main',
      points: [
        { x: 100, y: 220 },
        { x: 550, y: 220 },
      ],
    };
    expect(assertGeometry(input([river, road]))).toEqual(assertGeometry(input([road, river])));
  });
  it('reuses a nearby bridge before adding a parallel crossing', () => {
    const river: SketchObject = {
      id: 'water',
      type: 'river',
      points: [
        { x: 300, y: 0 },
        { x: 300, y: 1400 },
      ],
      width: 28,
    };
    const roads: SketchObject[] = [220, 270].map((y, i) => ({
      id: `road-${i}`,
      type: 'road',
      roadType: 'main',
      points: [
        { x: 100, y },
        { x: 550, y },
      ],
    }));
    const result = assertGeometry(input([river, ...roads]));
    const positions = new Set(
      result.generatedMap.roadNetwork.edges
        .flatMap((e) => e.bridges ?? [])
        .map((b) => `${b.position.x},${b.position.y}`),
    );
    expect(positions.size).toBe(1);
  });
  it('reports an impassable wide river and keeps local circulation valid', () => {
    const result = assertGeometry(
      input([
        {
          id: 'water',
          type: 'river',
          points: [
            { x: 330, y: 0 },
            { x: 330, y: 1400 },
          ],
          width: 180,
        },
        zone('west', 60, 80, 170),
        zone('east', 460, 80, 200),
      ]),
    );
    expect(result.generatedMap.roadNetwork.edges.flatMap((e) => e.bridges ?? [])).toEqual([]);
    expect(result.summary.zones[1].warnings.join(' ')).toContain('sin conexión exterior');
  });
  it('keeps local output stable when a far-away independent intention is inserted', () => {
    const local = zone('local', 80, 80, 320, 0.75);
    const first = generator.generate(input([local]));
    const next = generator.generate(
      input([{ ...zone('far', 1200, 850, 250, 0.8), zoneType: 'forest' }, local]),
    );
    expect(next.generatedMap.objects.filter((o) => o.id.includes('local'))).toEqual(
      first.generatedMap.objects,
    );
    expect(next.generatedMap.roadNetwork.edges.filter((e) => e.source.id === 'local')).toEqual(
      first.generatedMap.roadNetwork.edges,
    );
  });
  it('stops deterministically at a reduced budget while retaining valid output and warnings', () => {
    const source = input([zone('limited', 80, 80, 700)], {
      budgets: { maxPlacements: 25, maxRoadCandidates: 8, maxSearchStates: 500 },
    });
    const result = assertGeometry(source);
    expect(result.summary.budgetLimited).toBe(true);
    expect(result.summary.warnings.length).toBeGreaterThan(0);
    expect(result.summary.zones[0].warnings.join(' ')).toContain('límite de cálculo');
    expect(result.summary.zones[0].warnings.join(' ')).not.toContain('sin espacio accesible');
    expect(generator.generate(source)).toEqual(result);
  });
  it('simplifies noisy intent without changing its source', () => {
    const sketch: SketchObject = {
      id: 'guide',
      type: 'road',
      roadType: 'main',
      points: Array.from({ length: 40 }, (_, i) => ({ x: 80 + i * 10, y: 200 + Math.sin(i) * 2 })),
    };
    const before = structuredClone(sketch),
      result = assertGeometry(input([sketch]));
    expect(sketch).toEqual(before);
    expect(result.generatedMap.roadNetwork.edges.length).toBe(1);
  });
  it('does not move a guide to the far side of an obstacle beyond its adaptation corridor', () => {
    const result = generator.generate(
      input([
        {
          id: 'guide',
          type: 'road',
          roadType: 'main',
          points: [
            { x: 80, y: 300 },
            { x: 500, y: 300 },
          ],
        },
        {
          id: 'water',
          type: 'river',
          width: 120,
          points: [
            { x: 280, y: 220 },
            { x: 280, y: 380 },
          ],
        },
      ]),
    );
    expect(result.generatedMap.roadNetwork.edges).toEqual([]);
    expect(result.summary.warnings.join(' ')).toContain('no se pudo resolver');
  });
  it('partitions competing adaptive margins before any placement', () => {
    const terrain = new SettlementTerrain(input([zone('a', 80, 80, 200), zone('b', 290, 80, 200)]));
    expect(overlaps(terrain.regions[0].envelope, terrain.regions[1].envelope)).toBe(false);
    expect(area(terrain.regions[0].core)).toBe(40000);
    expect(area(terrain.regions[1].core)).toBe(40000);
  });
  it('places allocated inhabitants on both components and revises unused capacity', () => {
    const z = zone('split', 80, 80, 500);
    z.residential = { demandMode: 'inhabitants', populationTarget: 100, morphology: 'city' };
    const result = assertGeometry(
      input([
        z,
        {
          id: 'divider',
          type: 'river',
          width: 90,
          points: [
            { x: 240, y: 0 },
            { x: 240, y: 1400 },
          ],
        },
      ]),
    );
    const buildings = result.generatedMap.objects.filter((o) => o.type === 'generated-building');
    expect(buildings.some((o) => o.position.x < 190)).toBe(true);
    expect(buildings.some((o) => o.position.x > 290)).toBe(true);
    expect(result.summary.zones[0].capacity).toBe(buildings.length * 5);
  });
  it('connects distant reachable anchors with a principal road', () => {
    const result = assertGeometry(input([zone('a', 80, 80, 200), zone('b', 1000, 600, 250)]));
    expect(
      new RoadNetworkValidator().areEdgesConnected(
        result.generatedMap.roadNetwork,
        result.generatedMap.roadNetwork.edges.map((e) => e.id),
      ),
    ).toBe(true);
    expect(result.generatedMap.roadNetwork.edges.some((e) => e.roadClass === 'main')).toBe(true);
  });
  it('reports completely blocked land instead of claiming density fulfillment', () => {
    const result = generator.generate(
      input([
        zone('blocked', 100, 100, 70),
        {
          id: 'water',
          type: 'river',
          points: [
            { x: 135, y: 0 },
            { x: 135, y: 1400 },
          ],
          width: 180,
        },
      ]),
    );
    expect(result.summary.zones[0].usableArea).toBe(0);
    expect(result.summary.zones[0].warnings.join(' ')).toContain('No queda suelo útil');
    expect(result.generatedMap.objects.filter((o) => o.type === 'generated-building')).toEqual([]);
  });
});
