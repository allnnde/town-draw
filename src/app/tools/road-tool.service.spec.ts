import { Injector, runInInjectionContext } from '@angular/core';
import { EditorStateService } from '../editor/services/editor-state.service';
import { RoadToolService } from './road-tool.service';

describe('RoadToolService drawing hierarchy', () => {
  it('uses main by default and preserves the selected hierarchy on subsequent strokes', () => {
    const state = new EditorStateService();
    const injector = Injector.create({
      providers: [{ provide: EditorStateService, useValue: state }],
    });
    const tool = runInInjectionContext(injector, () => new RoadToolService());
    tool.onPointerDown({ pointerId: 1, position: { x: 10, y: 10 } });
    tool.onPointerUp({ pointerId: 1, position: { x: 200, y: 10 } });
    expect(state.sketchObjects()[0]).toMatchObject({ roadType: 'main' });

    state.setRoadDrawingType('path');
    tool.onPointerDown({ pointerId: 2, position: { x: 10, y: 100 } });
    tool.onPointerMove({ pointerId: 2, position: { x: 100, y: 100 } });
    expect(state.draftSketchObject()).toMatchObject({ roadType: 'path' });
    tool.onPointerUp({ pointerId: 2, position: { x: 200, y: 100 } });
    expect(state.sketchObjects()[1]).toMatchObject({ roadType: 'path' });
    expect(state.sketchObjects()[0]).toMatchObject({ roadType: 'main' });
  });
});
