import { Injectable, signal } from '@angular/core';
import { EditorTool } from '../../map-model/editor-tool.model';
import {
  GeneratedMap,
  cloneGeneratedMap,
  emptyGeneratedMap,
  getGeneratedItemCount,
} from '../../map-model/generated-map.model';
import { createId } from '../../map-model/id.util';
import { MAP_PROJECT_VERSION, MapProject } from '../../map-model/map-project.model';
import {
  ResidentialDemandMode,
  RoadType,
  SettlementMorphology,
  ZoneSketch,
  SketchObject,
} from '../../map-model/sketch-object.model';
import {
  GenerationInput,
  GenerationResult,
  GenerationSummary,
} from '../../map-model/generation.model';
import { clonePoint } from '../../map-model/point.model';
import { hashString } from '../../generation/road-network/road-geometry';
import { estimateResidentialDemand } from '../../generation/residential-demand';
import { SettlementTerrain } from '../../generation/settlement-terrain';

export type EditorView = 'sketch' | 'map';

const DEFAULT_MAP_WIDTH = 1200;
const DEFAULT_MAP_HEIGHT = 800;

@Injectable({ providedIn: 'root' })
export class EditorStateService {
  private readonly activeToolSignal = signal<EditorTool>('select');
  private readonly selectedObjectIdSignal = signal<string | null>(null);
  private readonly sketchObjectsSignal = signal<SketchObject[]>([]);
  private readonly draftSketchObjectSignal = signal<SketchObject | null>(null);
  private readonly generatedMapSignal = signal<GeneratedMap>(emptyGeneratedMap());
  private readonly mapWidthSignal = signal(DEFAULT_MAP_WIDTH);
  private readonly mapHeightSignal = signal(DEFAULT_MAP_HEIGHT);
  private readonly projectIdSignal = signal(createId('project'));
  private readonly projectNameSignal = signal('Untitled TownDraw Map');
  private readonly createdAtSignal = signal(new Date().toISOString());
  private readonly generationSeedSignal = signal(hashString(this.projectIdSignal()));
  private readonly generationSummarySignal = signal<GenerationSummary | null>(null);
  private readonly generationStaleSignal = signal(false);
  private readonly hasGenerationSignal = signal(false);
  private readonly editorViewSignal = signal<EditorView>('sketch');
  private readonly roadDrawingTypeSignal = signal<RoadType>('main');
  private readonly demandConversionNoticeSignal = signal('');

  readonly activeTool = this.activeToolSignal.asReadonly();
  readonly selectedObjectId = this.selectedObjectIdSignal.asReadonly();
  readonly sketchObjects = this.sketchObjectsSignal.asReadonly();
  readonly draftSketchObject = this.draftSketchObjectSignal.asReadonly();
  readonly generatedMap = this.generatedMapSignal.asReadonly();
  readonly mapWidth = this.mapWidthSignal.asReadonly();
  readonly mapHeight = this.mapHeightSignal.asReadonly();
  readonly generationSeed = this.generationSeedSignal.asReadonly();
  readonly generationSummary = this.generationSummarySignal.asReadonly();
  readonly generationStale = this.generationStaleSignal.asReadonly();
  readonly hasGeneration = this.hasGenerationSignal.asReadonly();
  readonly editorView = this.editorViewSignal.asReadonly();
  readonly roadDrawingType = this.roadDrawingTypeSignal.asReadonly();
  readonly demandConversionNotice = this.demandConversionNoticeSignal.asReadonly();

  setActiveTool(tool: EditorTool): void {
    this.activeToolSignal.set(tool);
    this.draftSketchObjectSignal.set(null);
    this.editorViewSignal.set('sketch');
  }

  addSketchObject(object: SketchObject): void {
    this.sketchObjectsSignal.update((objects) => [...objects, this.cloneSketchObject(object)]);
    this.invalidateGeneration();
  }

  updateSketchObject(id: string, update: (object: SketchObject) => SketchObject): boolean {
    const original = this.sketchObjectsSignal().find((object) => object.id === id);

    if (!original) {
      return false;
    }

    const updated = update(this.cloneSketchObject(original));
    this.sketchObjectsSignal.update((objects) =>
      objects.map((object) => (object.id === id ? this.cloneSketchObject(updated) : object)),
    );
    this.invalidateGeneration();
    return true;
  }

  setRoadDrawingType(type: RoadType): void {
    this.roadDrawingTypeSignal.set(type);
  }

  setRoadType(id: string, type: RoadType): boolean {
    if (
      !['main', 'secondary', 'path'].includes(type) ||
      !this.sketchObjectsSignal().some((object) => object.id === id && object.type === 'road')
    ) {
      return false;
    }
    return this.updateSketchObject(id, (object) =>
      object.type === 'road' ? { ...object, roadType: type } : object,
    );
  }

  setZoneDensity(id: string, density: number): boolean {
    if (!Number.isFinite(density) || density < 0 || density > 1 || !this.getZone(id)) {
      return false;
    }
    return this.updateSketchObject(id, (object) =>
      object.type === 'zone' ? { ...object, density } : object,
    );
  }

  setZonePopulation(id: string, populationTarget: number): boolean {
    const zone = this.getZone(id);
    if (
      !zone ||
      zone.zoneType !== 'village' ||
      !Number.isSafeInteger(populationTarget) ||
      populationTarget < 0
    ) {
      return false;
    }
    return this.updateSketchObject(id, (object) =>
      object.type === 'zone'
        ? {
            ...object,
            residential: {
              demandMode: 'density',
              morphology: 'auto',
              ...object.residential,
              populationTarget,
            },
          }
        : object,
    );
  }

  setZoneMorphology(id: string, morphology: SettlementMorphology): boolean {
    const zone = this.getZone(id);
    if (!zone || zone.zoneType !== 'village' || !['auto', 'village', 'city'].includes(morphology)) {
      return false;
    }
    return this.updateSketchObject(id, (object) =>
      object.type === 'zone'
        ? {
            ...object,
            residential: { demandMode: 'density', ...object.residential, morphology },
          }
        : object,
    );
  }

  setZoneDemandMode(id: string, demandMode: ResidentialDemandMode): boolean {
    const zone = this.getZone(id);
    if (!zone || zone.zoneType !== 'village' || !['density', 'inhabitants'].includes(demandMode)) {
      return false;
    }
    if ((zone.residential?.demandMode ?? 'density') === demandMode) {
      return true;
    }
    const summary = this.generationSummarySignal()?.zones.find((item) => item.zoneId === id);
    const area =
      summary?.usableArea ??
      new SettlementTerrain(this.generationInput()).regions.find((region) => region.zone.id === id)
        ?.usableArea ??
      0;
    const demand = estimateResidentialDemand(zone, area);
    const population = summary?.requestedPopulation ?? demand.requestedPopulation;
    const rawDensity =
      demand.capacity > 0
        ? population / demand.capacity
        : population > 0
          ? Number.POSITIVE_INFINITY
          : 0;
    const updated = this.updateSketchObject(id, (object) =>
      object.type === 'zone'
        ? {
            ...object,
            ...(demandMode === 'density' ? { density: Math.min(1, rawDensity) } : {}),
            residential: {
              morphology: 'auto',
              ...object.residential,
              demandMode,
              populationTarget: population,
            },
          }
        : object,
    );
    if (demandMode === 'density' && rawDensity > 1) {
      this.demandConversionNoticeSignal.set(
        area <= 0
          ? 'No queda suelo útil para este objetivo de habitantes. La conversión a densidad reduce la demanda a cero; mueve o amplía la zona, o conserva el modo Habitantes.'
          : 'La demanda de habitantes supera la densidad máxima de esta zona. La conversión reduce la demanda; amplía la zona o conserva el modo Habitantes.',
      );
    }
    return updated;
  }

  setGenerationSeed(seed: number): boolean {
    if (!Number.isSafeInteger(seed) || seed < 0) {
      return false;
    }
    if (seed !== this.generationSeedSignal()) {
      this.generationSeedSignal.set(seed);
      this.invalidateGeneration();
    }
    return true;
  }

  setEditorView(view: EditorView): void {
    this.editorViewSignal.set(view);
    this.draftSketchObjectSignal.set(null);
  }

  generationInput(): GenerationInput {
    return {
      sketchObjects: this.sketchObjectsSignal(),
      width: this.mapWidthSignal(),
      height: this.mapHeightSignal(),
      seed: this.generationSeedSignal(),
    };
  }

  removeSketchObject(id: string): void {
    if (!this.sketchObjectsSignal().some((object) => object.id === id)) {
      return;
    }
    this.sketchObjectsSignal.update((objects) => objects.filter((object) => object.id !== id));
    this.invalidateGeneration();

    if (this.selectedObjectIdSignal() === id) {
      this.selectedObjectIdSignal.set(null);
    }
  }

  selectObject(id: string | null): void {
    this.selectedObjectIdSignal.set(id);
  }

  clearMap(): void {
    this.sketchObjectsSignal.set([]);
    this.draftSketchObjectSignal.set(null);
    this.generatedMapSignal.set(emptyGeneratedMap());
    this.selectedObjectIdSignal.set(null);
    this.resetGenerationStatus();
    this.editorViewSignal.set('sketch');
  }

  setDraftSketchObject(object: SketchObject | null): void {
    this.draftSketchObjectSignal.set(object);
  }

  setGeneratedMap(map: GeneratedMap): void {
    this.generatedMapSignal.set(cloneGeneratedMap(map));
    this.generationSummarySignal.set(null);
    this.generationStaleSignal.set(false);
    this.hasGenerationSignal.set(getGeneratedItemCount(map) > 0);
  }

  setGenerationResult(result: GenerationResult): void {
    this.setGeneratedMap(result.generatedMap);
    this.generationSummarySignal.set({
      ...result.summary,
      warnings: [...result.summary.warnings],
      zones: result.summary.zones.map((zone) => ({ ...zone, warnings: [...zone.warnings] })),
    });
    this.hasGenerationSignal.set(true);
    this.editorViewSignal.set('map');
    this.demandConversionNoticeSignal.set('');
  }

  clearGeneratedMap(): void {
    this.generatedMapSignal.set(emptyGeneratedMap());
    this.resetGenerationStatus();
    this.editorViewSignal.set('sketch');
  }

  replaceProject(project: MapProject): void {
    this.projectIdSignal.set(project.id);
    this.projectNameSignal.set(project.name);
    this.createdAtSignal.set(project.createdAt);
    this.mapWidthSignal.set(Math.max(1, project.width));
    this.mapHeightSignal.set(Math.max(1, project.height));
    this.sketchObjectsSignal.set(
      project.sketchObjects.map((object) => this.cloneSketchObject(object)),
    );
    this.draftSketchObjectSignal.set(null);
    this.setGeneratedMap(project.generatedMap);
    this.generationStaleSignal.set(this.hasGenerationSignal());
    this.generationSeedSignal.set(project.generationSeed ?? hashString(project.id));
    this.demandConversionNoticeSignal.set('');
    this.editorViewSignal.set(this.hasGenerationSignal() ? 'map' : 'sketch');
    this.selectedObjectIdSignal.set(null);
  }

  exportProject(): MapProject {
    return {
      id: this.projectIdSignal(),
      name: this.projectNameSignal(),
      version: MAP_PROJECT_VERSION,
      width: this.mapWidthSignal(),
      height: this.mapHeightSignal(),
      generationSeed: this.generationSeedSignal(),
      sketchObjects: this.sketchObjectsSignal().map((object) => this.cloneSketchObject(object)),
      generatedMap: cloneGeneratedMap(this.generatedMapSignal()),
      createdAt: this.createdAtSignal(),
      updatedAt: new Date().toISOString(),
    };
  }

  private getZone(id: string): ZoneSketch | undefined {
    return this.sketchObjectsSignal().find(
      (object): object is ZoneSketch => object.id === id && object.type === 'zone',
    );
  }

  private invalidateGeneration(): void {
    this.generationStaleSignal.set(this.hasGenerationSignal());
    this.generationSummarySignal.set(null);
    this.demandConversionNoticeSignal.set('');
  }

  private resetGenerationStatus(): void {
    this.hasGenerationSignal.set(false);
    this.generationStaleSignal.set(false);
    this.generationSummarySignal.set(null);
    this.demandConversionNoticeSignal.set('');
  }

  private cloneSketchObject(object: SketchObject): SketchObject {
    switch (object.type) {
      case 'river':
      case 'road':
        return { ...object, points: object.points.map(clonePoint) };
      case 'marker':
        return { ...object, position: clonePoint(object.position) };
      case 'zone':
        return {
          ...object,
          ...(object.polygon ? { polygon: object.polygon.map(clonePoint) } : {}),
          ...(object.brushStamps
            ? {
                brushStamps: object.brushStamps.map((stamp) => ({
                  ...stamp,
                  position: clonePoint(stamp.position),
                })),
              }
            : {}),
          ...(object.zoneType === 'village'
            ? { residential: { demandMode: 'density', morphology: 'auto', ...object.residential } }
            : {}),
        };
    }
  }
}
