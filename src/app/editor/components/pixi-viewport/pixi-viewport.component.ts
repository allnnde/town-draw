import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  effect,
  inject,
} from '@angular/core';
import type { Application, Container, FederatedPointerEvent, Graphics } from 'pixi.js';
import type { GeneratedMap } from '../../../map-model/generated-map.model';
import type { SketchObject } from '../../../map-model/sketch-object.model';
import { GeneratedMapRendererService } from '../../../rendering/generated-map-renderer.service';
import { SketchRendererService } from '../../../rendering/sketch-renderer.service';
import { ToolPointerEvent } from '../../../tools/tool-pointer-event.model';
import { EditorStateService, EditorView } from '../../services/editor-state.service';
import { ToolDispatcherService } from '../../services/tool-dispatcher.service';

type GraphicsConstructor = new () => Graphics;

@Component({
  selector: 'app-pixi-viewport',
  imports: [],
  templateUrl: './pixi-viewport.component.html',
  styleUrl: './pixi-viewport.component.css',
})
export class PixiViewportComponent implements AfterViewInit, OnDestroy {
  @ViewChild('viewportHost', { static: true })
  private readonly viewportHost!: ElementRef<HTMLDivElement>;

  private readonly state = inject(EditorStateService);
  private readonly toolDispatcher = inject(ToolDispatcherService);
  private readonly sketchRenderer = inject(SketchRendererService);
  private readonly generatedRenderer = inject(GeneratedMapRendererService);
  private app: Application | null = null;
  private generatedLayer: Container | null = null;
  private sketchLayer: Container | null = null;
  private uiLayer: Container | null = null;
  private graphicsConstructor: GraphicsConstructor | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    effect(() => {
      const generatedMap = this.state.generatedMap();
      const sketchObjects = this.state.sketchObjects();
      const draftSketchObject = this.state.draftSketchObject();
      const selectedObjectId = this.state.selectedObjectId();
      const view = this.state.editorView();
      this.state.mapWidth();
      this.state.mapHeight();

      this.renderLayers(generatedMap, sketchObjects, draftSketchObject, selectedObjectId, view);
    });
  }

  async ngAfterViewInit(): Promise<void> {
    const { Application, Container, Graphics, Rectangle } = await import('pixi.js');
    const host = this.viewportHost.nativeElement;
    const app = new Application();
    await app.init({
      antialias: true,
      background: '#f5ead6',
      resizeTo: host,
      autoDensity: true,
      resolution: window.devicePixelRatio || 1,
    });

    const canvas = app.canvas;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    host.appendChild(canvas);

    this.generatedLayer = new Container();
    this.sketchLayer = new Container();
    this.uiLayer = new Container();
    this.graphicsConstructor = Graphics;

    app.stage.addChild(this.generatedLayer, this.sketchLayer, this.uiLayer);
    app.stage.eventMode = 'static';
    app.stage.hitArea = new Rectangle(0, 0, app.screen.width, app.screen.height);
    app.stage.on('pointerdown', this.handlePointerDown);
    app.stage.on('pointermove', this.handlePointerMove);
    app.stage.on('pointerup', this.handlePointerUp);
    app.stage.on('pointerupoutside', this.handlePointerUp);

    this.app = app;
    this.resizeObserver = new ResizeObserver(() => {
      app.resize();
      this.renderCurrentState();
    });
    this.resizeObserver.observe(host);
    this.renderCurrentState();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (!this.app) {
      return;
    }

    this.app.stage.off('pointerdown', this.handlePointerDown);
    this.app.stage.off('pointermove', this.handlePointerMove);
    this.app.stage.off('pointerup', this.handlePointerUp);
    this.app.stage.off('pointerupoutside', this.handlePointerUp);
    this.app.destroy({ removeView: true }, { children: true, texture: true, textureSource: true });
    this.app = null;
    this.generatedLayer = null;
    this.sketchLayer = null;
    this.uiLayer = null;
    this.graphicsConstructor = null;
  }

  private readonly handlePointerDown = (event: FederatedPointerEvent): void => {
    if (this.state.editorView() !== 'sketch') {
      return;
    }
    this.toolDispatcher.handlePointerDown(this.toToolPointerEvent(event));
    this.renderCurrentState();
  };

  private readonly handlePointerMove = (event: FederatedPointerEvent): void => {
    if (this.state.editorView() !== 'sketch') {
      return;
    }
    this.toolDispatcher.handlePointerMove(this.toToolPointerEvent(event));
    this.renderCurrentState();
  };

  private readonly handlePointerUp = (event: FederatedPointerEvent): void => {
    if (this.state.editorView() !== 'sketch') {
      return;
    }
    this.toolDispatcher.handlePointerUp(this.toToolPointerEvent(event));
    this.renderCurrentState();
  };

  private renderCurrentState(): void {
    this.renderLayers(
      this.state.generatedMap(),
      this.state.sketchObjects(),
      this.state.draftSketchObject(),
      this.state.selectedObjectId(),
      this.state.editorView(),
    );
  }

  private renderLayers(
    generatedMap: GeneratedMap,
    sketchObjects: readonly SketchObject[],
    draftSketchObject: SketchObject | null,
    selectedObjectId: string | null,
    view: EditorView,
  ): void {
    if (!this.generatedLayer || !this.sketchLayer || !this.graphicsConstructor) {
      return;
    }

    const renderedSketchObjects = draftSketchObject
      ? [...sketchObjects, draftSketchObject]
      : sketchObjects;
    this.fitMapLayers();
    this.generatedLayer.visible = view === 'map';
    this.sketchLayer.visible = view === 'sketch';
    if (this.uiLayer) {
      this.uiLayer.visible = view === 'sketch';
    }

    if (view === 'map') {
      this.generatedRenderer.render(this.generatedLayer, this.graphicsConstructor, generatedMap);
    } else {
      this.sketchRenderer.render(
        this.sketchLayer,
        this.graphicsConstructor,
        renderedSketchObjects,
        selectedObjectId,
        false,
      );
    }
    this.app?.render();
  }

  private fitMapLayers(): void {
    if (!this.app) {
      return;
    }
    const scale = Math.min(
      this.app.screen.width / this.state.mapWidth(),
      this.app.screen.height / this.state.mapHeight(),
    );
    const offsetX = (this.app.screen.width - this.state.mapWidth() * scale) / 2;
    const offsetY = (this.app.screen.height - this.state.mapHeight() * scale) / 2;
    for (const layer of [this.generatedLayer, this.sketchLayer, this.uiLayer]) {
      layer?.scale.set(scale);
      layer?.position.set(offsetX, offsetY);
    }
    if (
      this.app.stage.hitArea &&
      'width' in this.app.stage.hitArea &&
      'height' in this.app.stage.hitArea
    ) {
      this.app.stage.hitArea.width = this.app.screen.width;
      this.app.stage.hitArea.height = this.app.screen.height;
    }
  }

  private toToolPointerEvent(event: FederatedPointerEvent): ToolPointerEvent {
    return {
      position: this.toMapPoint(event),
      pointerId: event.pointerId,
    };
  }

  private toMapPoint(event: FederatedPointerEvent): { x: number; y: number } {
    const app = this.app;

    if (!app) {
      return { x: 0, y: 0 };
    }

    const canvas = app.canvas;
    const rect = canvas.getBoundingClientRect();

    if (rect.width === 0 || rect.height === 0) {
      return { x: event.global.x, y: event.global.y };
    }

    const screenX = ((event.clientX - rect.left) / rect.width) * app.screen.width;
    const screenY = ((event.clientY - rect.top) / rect.height) * app.screen.height;
    const layer = this.sketchLayer;
    return {
      x: layer ? (screenX - layer.position.x) / layer.scale.x : screenX,
      y: layer ? (screenY - layer.position.y) / layer.scale.y : screenY,
    };
  }
}
