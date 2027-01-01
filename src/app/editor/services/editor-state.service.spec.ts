import { emptyGeneratedMap } from '../../map-model/generated-map.model';
import { GenerationResult } from '../../map-model/generation.model';
import { EditorStateService } from './editor-state.service';

describe('EditorStateService generated map state', () => {
  it('replaces the generated aggregate atomically and keeps it separate from sketches', () => {
    const state = new EditorStateService();
    state.addSketchObject({
      id: 'road',
      type: 'road',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      roadType: 'secondary',
    });
    const generated = emptyGeneratedMap();
    generated.roadNetwork.nodes.push(
      { id: 'a', position: { x: 0, y: 0 }, kind: 'endpoint' },
      { id: 'b', position: { x: 100, y: 0 }, kind: 'endpoint' },
    );
    generated.roadNetwork.edges.push({
      id: 'edge',
      fromNodeId: 'a',
      toNodeId: 'b',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      width: 7,
      roadClass: 'secondary',
      source: { kind: 'sketch', id: 'road' },
    });

    state.setGeneratedMap(generated);
    generated.roadNetwork.nodes[0].position.x = 999;

    expect(state.generatedMap().roadNetwork.nodes[0].position.x).toBe(0);
    expect(state.sketchObjects()).toHaveLength(1);
  });

  it('exports the current schema and clears generated state with the map', () => {
    const state = new EditorStateService();
    const generated = emptyGeneratedMap();
    generated.objects.push({
      id: 'tree',
      type: 'generated-tree',
      position: { x: 10, y: 10 },
    });

    expect(state.exportProject().version).toBe(3);
    state.setGeneratedMap(generated);
    state.clearGeneratedMap();
    expect(state.generatedMap()).toEqual(emptyGeneratedMap());
    state.clearMap();
    expect(state.generatedMap()).toEqual(emptyGeneratedMap());
  });

  it('invalidates the previous summary after an immutable intention edit', () => {
    const state = new EditorStateService();
    state.addSketchObject(residentialZone());
    const original = state.sketchObjects()[0];
    state.setGenerationResult(result());

    expect(state.editorView()).toBe('map');
    expect(state.generationSummary()?.zones[0].fulfilledPopulation).toBe(50);
    state.setZonePopulation('zone', 90);

    expect(original).toMatchObject({ residential: { populationTarget: 50 } });
    expect(state.sketchObjects()[0]).toMatchObject({ residential: { populationTarget: 90 } });
    expect(state.generationStale()).toBe(true);
    expect(state.generationSummary()).toBeNull();
    expect(state.generatedMap().objects).toHaveLength(1);
    state.setActiveTool('road');
    expect(state.editorView()).toBe('sketch');
  });

  it('rejects invalid controls without changing intentions or freshness', () => {
    const state = new EditorStateService();
    state.addSketchObject(residentialZone());
    state.setGenerationResult(result());
    const before = state.sketchObjects();

    expect(state.setZonePopulation('zone', -1)).toBe(false);
    expect(state.setZonePopulation('zone', 1.5)).toBe(false);
    expect(state.setZoneDensity('zone', Number.NaN)).toBe(false);
    expect(state.setZoneDensity('zone', 1.1)).toBe(false);
    expect(state.sketchObjects()).toBe(before);
    expect(state.generationStale()).toBe(false);
  });

  it('converts demand modes using equivalent demand and reports saturation', () => {
    const state = new EditorStateService();
    state.addSketchObject({
      ...residentialZone(),
      residential: { demandMode: 'density', morphology: 'auto' },
    });
    state.setGenerationResult(result());

    state.setZoneDemandMode('zone', 'inhabitants');
    expect(state.sketchObjects()[0]).toMatchObject({
      residential: { populationTarget: 50, demandMode: 'inhabitants' },
    });
    state.setZonePopulation('zone', 1000);
    state.setZoneDemandMode('zone', 'density');

    expect(state.sketchObjects()[0]).toMatchObject({
      density: 1,
      residential: { demandMode: 'density' },
    });
    expect(state.demandConversionNotice()).toContain('demanda');
  });

  it('converts demand before generation using land left after water coverage', () => {
    const state = new EditorStateService();
    state.addSketchObject({
      ...residentialZone(),
      residential: { demandMode: 'density', morphology: 'auto' },
    });
    state.addSketchObject({
      id: 'river',
      type: 'river',
      points: [
        { x: 100, y: 0 },
        { x: 100, y: 200 },
      ],
      width: 92,
    });
    const original = structuredClone(state.sketchObjects());

    state.setZoneDemandMode('zone', 'inhabitants');

    // 200×200 zone minus a 100×200 water corridor leaves 20,000 land units.
    // The .8 land reserve gives 13 nominal lots; density .5 asks for 7 homes / 35 inhabitants.
    expect(state.sketchObjects()[0]).toMatchObject({
      residential: { demandMode: 'inhabitants', populationTarget: 35 },
    });
    expect(state.sketchObjects()[1]).toEqual(original[1]);
    expect(state.generationSummary()).toBeNull();
    state.setZoneDemandMode('zone', 'density');
    expect(state.sketchObjects()[0]).toMatchObject({ density: 7 / 13 });
  });

  it('warns when converting inhabitants on a zone completely occupied by a later use', () => {
    const state = new EditorStateService();
    state.addSketchObject(residentialZone());
    state.addSketchObject({
      ...residentialZone(),
      id: 'forest',
      zoneType: 'forest',
      residential: undefined,
    });

    state.setZoneDemandMode('zone', 'density');

    expect(state.demandConversionNotice()).not.toBe('');
    expect(state.sketchObjects()[0]).toMatchObject({
      residential: { demandMode: 'density', populationTarget: 50 },
    });
    state.setZoneDemandMode('zone', 'inhabitants');
    expect(state.sketchObjects()[0]).toMatchObject({
      residential: { demandMode: 'inhabitants', populationTarget: 0 },
    });
  });

  it('exports seed and semantic options without persisting the transient summary', () => {
    const state = new EditorStateService();
    state.addSketchObject(residentialZone());
    state.setGenerationSeed(1234);
    state.setGenerationResult(result());
    const project = state.exportProject();
    const reloaded = new EditorStateService();
    reloaded.replaceProject(project);

    expect(project.generationSeed).toBe(1234);
    expect('summary' in project).toBe(false);
    expect(reloaded.generationInput()).toMatchObject({ seed: 1234, width: 1200, height: 800 });
    expect(reloaded.sketchObjects()).toEqual(state.sketchObjects());
    expect(reloaded.generatedMap()).toEqual(state.generatedMap());
    expect(reloaded.generationSummary()).toBeNull();
    expect(reloaded.selectedObjectId()).toBeNull();
    expect(reloaded.editorView()).toBe('map');
    reloaded.clearMap();
    expect(reloaded.editorView()).toBe('sketch');
    expect(reloaded.generationStale()).toBe(false);
  });

  it('keeps saved output after edits while a reload requires recalculation of its inputs', () => {
    const state = new EditorStateService();
    state.addSketchObject(residentialZone());
    state.setGenerationResult(result());
    state.setZonePopulation('zone', 90);
    const project = state.exportProject();
    const reloaded = new EditorStateService();
    reloaded.replaceProject(project);

    expect(project.generatedMap.objects).toHaveLength(1);
    expect(reloaded.generatedMap()).toEqual(project.generatedMap);
    expect(reloaded.sketchObjects()[0]).toMatchObject({ residential: { populationTarget: 90 } });
    expect(reloaded.generationStale()).toBe(true);
    expect(reloaded.generationSummary()).toBeNull();
    expect(reloaded.editorView()).toBe('map');
  });
});

function residentialZone() {
  return {
    id: 'zone',
    type: 'zone' as const,
    zoneType: 'village' as const,
    polygon: [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 200 },
      { x: 0, y: 200 },
    ],
    density: 0.5,
    residential: {
      demandMode: 'inhabitants' as const,
      populationTarget: 50,
      morphology: 'auto' as const,
    },
  };
}

function result(): GenerationResult {
  return {
    generatedMap: {
      ...emptyGeneratedMap(),
      objects: [{ id: 'tree', type: 'generated-tree', position: { x: 10, y: 10 } }],
    },
    summary: {
      zones: [
        {
          zoneId: 'zone',
          zoneType: 'village',
          morphology: 'village',
          usableArea: 40000,
          occupiedArea: 4000,
          buildingCount: 10,
          requestedUnits: 10,
          requestedPopulation: 50,
          fulfilledPopulation: 50,
          capacity: 50,
          plannedDensity: 0.5,
          warnings: [],
        },
      ],
      warnings: [],
      budgetLimited: false,
    },
  };
}
