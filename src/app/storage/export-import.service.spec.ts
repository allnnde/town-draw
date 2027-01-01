import { GENERATED_MAP_SCHEMA_VERSION, emptyGeneratedMap } from '../map-model/generated-map.model';
import { MAP_PROJECT_VERSION, MapProject } from '../map-model/map-project.model';
import { ExportImportService } from './export-import.service';

describe('ExportImportService', () => {
  const service = new ExportImportService();

  it('round-trips a current project with an explicit road network', async () => {
    const project: MapProject = {
      ...baseProject(),
      generatedMap: {
        schemaVersion: GENERATED_MAP_SCHEMA_VERSION,
        roadNetwork: {
          nodes: [
            { id: 'a', position: { x: 10, y: 20 }, kind: 'endpoint' },
            { id: 'b', position: { x: 100, y: 20 }, kind: 'endpoint' },
          ],
          edges: [
            {
              id: 'edge',
              fromNodeId: 'a',
              toNodeId: 'b',
              points: [
                { x: 10, y: 20 },
                { x: 100, y: 20 },
              ],
              width: 7,
              roadClass: 'secondary',
              source: { kind: 'sketch', id: 'road' },
            },
          ],
        },
        objects: [],
      },
    };

    const imported = await importValue(project);

    expect(imported).toEqual(project);
    expect(imported.migrationNotice).toBeUndefined();
  });

  it('preserves legacy sketches and discards independent generated polylines', async () => {
    const legacy = {
      ...baseProject(),
      version: 1,
      generatedMap: undefined,
      generatedObjects: [
        {
          id: 'legacy-street',
          type: 'generated-internal-path',
          points: [
            { x: 10, y: 10 },
            { x: 100, y: 100 },
          ],
          width: 10,
          pathType: 'street',
        },
      ],
    };

    const imported = await importValue(legacy);

    expect(imported.version).toBe(MAP_PROJECT_VERSION);
    expect(imported.sketchObjects).toEqual(legacy.sketchObjects);
    expect(imported.generatedMap).toEqual(emptyGeneratedMap());
    expect(imported.migrationNotice).toContain('formato anterior');
  });

  it('normalizes legacy brush-only zones and clears stale generation', async () => {
    const legacy = {
      ...baseProject(),
      version: 1,
      sketchObjects: [
        {
          id: 'legacy-zone',
          type: 'zone',
          zoneType: 'village',
          brushStamps: [
            { position: { x: 80, y: 80 }, radius: 40 },
            { position: { x: 120, y: 80 }, radius: 40 },
          ],
          density: 0.5,
        },
      ],
      generatedMap: undefined,
      generatedObjects: [],
    };
    const imported = await importValue(legacy);
    const zone = imported.sketchObjects[0];

    expect(zone.type).toBe('zone');

    if (zone.type === 'zone') {
      expect(zone.polygon?.length).toBeGreaterThanOrEqual(3);
      expect(zone.brushStamps).toBeUndefined();
      expect(zone.residential).toEqual({ demandMode: 'density', morphology: 'auto' });
      expect(zone.density).toBe(0.5);
    }

    expect(imported.generatedMap).toEqual(emptyGeneratedMap());
    expect(imported.migrationNotice).toContain('normalizada');
  });

  it('clears a current generated map whose graph references missing nodes', async () => {
    const invalid = {
      ...baseProject(),
      generatedMap: {
        schemaVersion: GENERATED_MAP_SCHEMA_VERSION,
        roadNetwork: {
          nodes: [{ id: 'a', position: { x: 10, y: 20 }, kind: 'endpoint' }],
          edges: [
            {
              id: 'invalid',
              fromNodeId: 'a',
              toNodeId: 'missing',
              points: [
                { x: 10, y: 20 },
                { x: 100, y: 20 },
              ],
              width: 7,
              roadClass: 'secondary',
              source: { kind: 'sketch', id: 'road' },
            },
          ],
        },
        objects: [],
      },
    };
    const imported = await importValue(invalid);

    expect(imported.sketchObjects).toEqual(invalid.sketchObjects);
    expect(imported.generatedMap).toEqual(emptyGeneratedMap());
    expect(imported.migrationNotice).toContain('invariantes');
  });

  it('clears an unsupported generated schema while retaining semantic sketches', async () => {
    const unsupported = {
      ...baseProject(),
      generatedMap: { schemaVersion: 999, roadNetwork: { nodes: [], edges: [] }, objects: [] },
    };
    const imported = await importValue(unsupported);

    expect(imported.sketchObjects).toEqual(unsupported.sketchObjects);
    expect(imported.generatedMap).toEqual(emptyGeneratedMap());
    expect(imported.migrationNotice).toContain('no es compatible');
  });

  it('rejects invalid project shells without replacing editor state', async () => {
    await expect(importValue({ name: 'not-a-project' })).rejects.toThrow(
      'formato de proyecto TownDraw',
    );
  });

  it('adds stable residential defaults to a v2 polygon without discarding its saved map', async () => {
    const legacy = {
      ...baseProject(),
      version: 2,
      generationSeed: undefined,
      sketchObjects: [residentialZone()],
      generatedMap: {
        ...emptyGeneratedMap(),
        objects: [{ id: 'tree', type: 'generated-tree', position: { x: 10, y: 10 } }],
      },
    };
    const first = await importValue(legacy);
    const second = await importValue(legacy);

    expect(first.version).toBe(3);
    expect(first.sketchObjects[0]).toMatchObject({
      density: 0.5,
      residential: { demandMode: 'density', morphology: 'auto' },
    });
    expect(first.generatedMap).toEqual(legacy.generatedMap);
    expect(first.generationSeed).toEqual(second.generationSeed);
    expect(Number.isInteger(first.generationSeed)).toBe(true);
    expect(first.migrationNotice).toBeUndefined();
  });

  it('preserves an unchanged v3 inhabitants-driven city and its saved visual output', async () => {
    const project: MapProject = {
      ...baseProject(),
      generationSeed: 42,
      sketchObjects: [
        {
          ...residentialZone(),
          residential: { demandMode: 'inhabitants', populationTarget: 0, morphology: 'city' },
        },
        baseProject().sketchObjects[0],
      ],
      generatedMap: {
        ...emptyGeneratedMap(),
        objects: [{ id: 'saved-tree', type: 'generated-tree', position: { x: 700, y: 300 } }],
      },
    };
    const imported = await importValue(project);
    expect(imported).toEqual(project);
  });

  it('round-trips an inhabitants-driven city and its seed during geometry normalization', async () => {
    const project = {
      ...baseProject(),
      generationSeed: 12345,
      sketchObjects: [
        {
          ...residentialZone(),
          polygon: [
            { x: -10, y: 10 },
            { x: 200, y: 10 },
            { x: 200, y: 200 },
            { x: -10, y: 200 },
          ],
          residential: { demandMode: 'inhabitants', populationTarget: 220, morphology: 'city' },
        },
      ],
    };
    const imported = await importValue(project);

    expect(imported.generationSeed).toBe(12345);
    expect(imported.sketchObjects[0]).toMatchObject({
      residential: { demandMode: 'inhabitants', populationTarget: 220, morphology: 'city' },
    });
    expect(imported.migrationNotice).toContain('normalizada');
    const second = await importValue(imported);
    expect(second.sketchObjects).toEqual(imported.sketchObjects);
    expect(second.generationSeed).toBe(12345);
  });

  it.each([-1, 1.5, null, '100'])('rejects invalid population target %s', async (target) => {
    await expect(
      importValue({
        ...baseProject(),
        sketchObjects: [
          {
            ...residentialZone(),
            residential: {
              demandMode: 'inhabitants',
              populationTarget: target,
              morphology: 'auto',
            },
          },
        ],
      }),
    ).rejects.toThrow();
  });

  it.each([
    { demandMode: 'inhabitants', morphology: 'auto' },
    { demandMode: 'unknown', morphology: 'auto' },
    { demandMode: 'density', morphology: 'unknown' },
    { demandMode: 'density', morphology: 'auto', populationTarget: -10 },
  ])('rejects invalid residential settings %j', async (residential) => {
    await expect(
      importValue({ ...baseProject(), sketchObjects: [{ ...residentialZone(), residential }] }),
    ).rejects.toThrow();
  });

  it.each([-0.1, 1.1, null])('rejects unsupported density %s', async (density) => {
    await expect(
      importValue({ ...baseProject(), sketchObjects: [{ ...residentialZone(), density }] }),
    ).rejects.toThrow();
  });

  it.each([0, 4, 2.5])('rejects unsupported project version %s', async (version) => {
    await expect(importValue({ ...baseProject(), version })).rejects.toThrow();
  });

  it.each([-1, 0.5, null])('rejects an invalid generation seed %s', async (generationSeed) => {
    await expect(importValue({ ...baseProject(), generationSeed })).rejects.toThrow();
  });

  function importValue(value: unknown): Promise<MapProject> {
    return service.importProject(
      new File([JSON.stringify(value)], 'project.json', { type: 'application/json' }),
    );
  }
});

function baseProject(): MapProject {
  return {
    id: 'project-1',
    name: 'Test Project',
    version: MAP_PROJECT_VERSION,
    generationSeed: 8675309,
    width: 800,
    height: 600,
    sketchObjects: [
      {
        id: 'road',
        type: 'road',
        points: [
          { x: 20, y: 50 },
          { x: 300, y: 50 },
        ],
        roadType: 'secondary',
      },
    ],
    generatedMap: emptyGeneratedMap(),
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

function residentialZone() {
  return {
    id: 'residential',
    type: 'zone' as const,
    zoneType: 'village' as const,
    polygon: [
      { x: 10, y: 10 },
      { x: 200, y: 10 },
      { x: 200, y: 200 },
      { x: 10, y: 200 },
    ],
    density: 0.5,
  };
}
