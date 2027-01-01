import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { EditorStateService } from '../../services/editor-state.service';
import { InspectorPanelComponent } from './inspector-panel.component';

describe('InspectorPanelComponent semantic controls', () => {
  it('updates only the selected intention and rejects an invalid inhabitants field', () => {
    const state = new EditorStateService();
    state.addSketchObject({
      id: 'zone',
      type: 'zone',
      zoneType: 'village',
      polygon: [
        { x: 10, y: 10 },
        { x: 200, y: 10 },
        { x: 200, y: 200 },
      ],
      density: 0.5,
    });
    state.selectObject('zone');
    const injector = Injector.create({
      providers: [{ provide: EditorStateService, useValue: state }],
    });
    const component = runInInjectionContext(injector, () => new InspectorPanelComponent());
    component.changeDemandMode('inhabitants');
    component.changePopulation('200');
    component.changeMorphology('city');

    expect(state.sketchObjects()[0]).toMatchObject({
      residential: { demandMode: 'inhabitants', populationTarget: 200, morphology: 'city' },
    });
    component.changePopulation('-10');
    expect(component.controlError()).not.toBe('');
    expect(state.sketchObjects()[0]).toMatchObject({ residential: { populationTarget: 200 } });
    component.changePopulation('');
    expect(state.sketchObjects()[0]).toMatchObject({ residential: { populationTarget: 200 } });
  });

  it('edits non-residential density without inventing an inhabitants target', () => {
    const state = new EditorStateService();
    state.addSketchObject({
      id: 'forest',
      type: 'zone',
      zoneType: 'forest',
      polygon: [
        { x: 10, y: 10 },
        { x: 200, y: 10 },
        { x: 200, y: 200 },
      ],
      density: 0.5,
    });
    state.selectObject('forest');
    const injector = Injector.create({
      providers: [{ provide: EditorStateService, useValue: state }],
    });
    const component = runInInjectionContext(injector, () => new InspectorPanelComponent());
    component.changeDensity('0.8');
    expect(state.sketchObjects()[0]).toMatchObject({ density: 0.8 });
    expect(component.selectedZone()?.residential).toBeUndefined();
  });
});
