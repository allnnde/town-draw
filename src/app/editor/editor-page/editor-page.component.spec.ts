import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { MapGeneratorService } from '../../generation/map-generator.service';
import { emptyGeneratedMap } from '../../map-model/generated-map.model';
import { ExportImportService } from '../../storage/export-import.service';
import { EditorStateService } from '../services/editor-state.service';
import { EditorPageComponent } from './editor-page.component';

describe('EditorPageComponent generation publishing', () => {
  it('keeps the previous generated map when candidate generation fails', () => {
    const state = new EditorStateService();
    const previous = emptyGeneratedMap();
    previous.objects.push({ id: 'tree', type: 'generated-tree', position: { x: 10, y: 10 } });
    state.setGeneratedMap(previous);
    const injector = Injector.create({
      providers: [
        { provide: EditorStateService, useValue: state },
        {
          provide: MapGeneratorService,
          useValue: {
            generate: () => {
              throw new Error('invalid candidate');
            },
          },
        },
        { provide: ExportImportService, useValue: {} },
      ],
    });
    const component = runInInjectionContext(injector, () => new EditorPageComponent());
    component.importNotice = 'Pulsa Generar mapa para reconstruir el resultado.';

    component.generateMap();

    expect(component.generationError).toBe('invalid candidate');
    expect(component.importNotice).toContain('Pulsa Generar mapa');
    expect(state.generatedMap()).toEqual(previous);
  });

  it('publishes a generation result with the project seed and switches to the map view', () => {
    const state = new EditorStateService();
    state.setGenerationSeed(1234);
    const generatedMap = emptyGeneratedMap();
    generatedMap.objects.push({ id: 'tree', type: 'generated-tree', position: { x: 10, y: 10 } });
    const injector = Injector.create({
      providers: [
        { provide: EditorStateService, useValue: state },
        {
          provide: MapGeneratorService,
          useValue: {
            generate: (input: unknown) => {
              expect(input).toMatchObject({
                width: 1200,
                height: 800,
                seed: 1234,
                sketchObjects: [],
              });
              return {
                generatedMap,
                summary: { zones: [], warnings: ['Espacio insuficiente'], budgetLimited: false },
              };
            },
          },
        },
        { provide: ExportImportService, useValue: {} },
      ],
    });
    const component = runInInjectionContext(injector, () => new EditorPageComponent());
    component.importNotice = 'Pulsa Generar mapa para reconstruir el resultado.';
    component.generateMap();
    expect(component.generationError).toBe('');
    expect(component.importNotice).toBe('');
    expect(state.generatedMap()).toEqual(generatedMap);
    expect(state.generationSummary()?.warnings).toEqual(['Espacio insuficiente']);
    expect(state.editorView()).toBe('map');
  });

  it('keeps current project data when an invalid population setting is imported', async () => {
    const state = new EditorStateService();
    const original = state.exportProject();
    const injector = Injector.create({
      providers: [
        { provide: EditorStateService, useValue: state },
        { provide: MapGeneratorService, useValue: {} },
        { provide: ExportImportService, useValue: new ExportImportService() },
      ],
    });
    const component = runInInjectionContext(injector, () => new EditorPageComponent());
    const file = new File(
      [
        JSON.stringify({
          ...original,
          id: 'replacement',
          sketchObjects: [
            {
              id: 'zone',
              type: 'zone',
              zoneType: 'village',
              polygon: [
                { x: 0, y: 0 },
                { x: 100, y: 0 },
                { x: 100, y: 100 },
              ],
              density: 0.5,
              residential: { demandMode: 'inhabitants', populationTarget: -5, morphology: 'auto' },
            },
          ],
        }),
      ],
      'bad.json',
      { type: 'application/json' },
    );
    const input = { files: { item: () => file }, value: 'bad.json' };
    await component.importJson({ target: input } as unknown as Event);
    expect(component.importError).not.toBe('');
    expect(state.exportProject().id).toBe(original.id);
    expect(state.sketchObjects()).toEqual(original.sketchObjects);
    expect(input.value).toBe('');
  });
});
