import { Component, computed, inject, signal } from '@angular/core';
import { EditorStateService } from '../../services/editor-state.service';
import {
  ResidentialDemandMode,
  RoadType,
  SettlementMorphology,
  SketchObject,
} from '../../../map-model/sketch-object.model';
import { getGeneratedItemCount } from '../../../map-model/generated-map.model';

interface DetailRow {
  label: string;
  value: string;
}

@Component({
  selector: 'app-inspector-panel',
  imports: [],
  templateUrl: './inspector-panel.component.html',
  styleUrl: './inspector-panel.component.css',
})
export class InspectorPanelComponent {
  readonly state = inject(EditorStateService);
  readonly selectedObject = computed(() => {
    const selectedId = this.state.selectedObjectId();

    if (!selectedId) {
      return null;
    }

    return this.state.sketchObjects().find((object) => object.id === selectedId) ?? null;
  });
  readonly selectedTitle = computed(() => this.getObjectTitle(this.selectedObject()));
  readonly details = computed(() => this.getDetails(this.selectedObject()));
  readonly generatedItemCount = computed(() => getGeneratedItemCount(this.state.generatedMap()));
  readonly selectedZone = computed(() => {
    const object = this.selectedObject();
    return object?.type === 'zone' ? object : null;
  });
  readonly selectedRoad = computed(() => {
    const object = this.selectedObject();
    return object?.type === 'road' ? object : null;
  });
  private readonly errorSignal = signal<{ id: string; message: string } | null>(null);
  readonly controlError = computed(() =>
    this.errorSignal()?.id === this.state.selectedObjectId()
      ? (this.errorSignal()?.message ?? '')
      : '',
  );

  changeDensity(value: string): void {
    const zone = this.selectedZone();
    if (zone) {
      this.setControlResult(
        zone.id,
        this.state.setZoneDensity(zone.id, this.parseNumber(value)),
        'Introduce una densidad entre 0 y 1.',
      );
    }
  }

  changePopulation(value: string): void {
    const zone = this.selectedZone();
    if (zone) {
      this.setControlResult(
        zone.id,
        this.state.setZonePopulation(zone.id, this.parseNumber(value)),
        'Introduce un número entero de habitantes igual o mayor que cero.',
      );
    }
  }

  changeDemandMode(value: string): void {
    const zone = this.selectedZone();
    if (zone) {
      this.setControlResult(
        zone.id,
        this.state.setZoneDemandMode(zone.id, value as ResidentialDemandMode),
        'Elige Densidad o Habitantes.',
      );
    }
  }

  changeMorphology(value: string): void {
    const zone = this.selectedZone();
    if (zone) {
      this.setControlResult(
        zone.id,
        this.state.setZoneMorphology(zone.id, value as SettlementMorphology),
        'Elige una organización medieval válida.',
      );
    }
  }

  changeRoadType(value: string): void {
    const road = this.selectedRoad();
    if (road) {
      this.setControlResult(
        road.id,
        this.state.setRoadType(road.id, value as RoadType),
        'Elige una jerarquía de carretera válida.',
      );
    }
  }

  zoneTitle(type: string): string {
    switch (type) {
      case 'village':
        return 'Residencia';
      case 'market':
        return 'Mercado';
      case 'forest':
        return 'Bosque';
      case 'industrial':
        return 'Talleres';
      default:
        return type;
    }
  }

  formatNumber(value: number): string {
    return Math.round(value).toLocaleString('es-ES');
  }

  occupancy(area: number, usableArea: number): string {
    return `${usableArea > 0 ? Math.round((area / usableArea) * 100) : 0}%`;
  }

  private parseNumber(value: string): number {
    return value.trim() === '' ? Number.NaN : Number(value);
  }

  private setControlResult(id: string, accepted: boolean, message: string): void {
    this.errorSignal.set(accepted ? null : { id, message });
  }

  private getObjectTitle(object: SketchObject | null): string {
    if (!object) {
      return 'Sin seleccion';
    }

    switch (object.type) {
      case 'river':
        return 'Rio';
      case 'road':
        return 'Carretera';
      case 'zone':
        return `Zona ${this.zoneTitle(object.zoneType).toLowerCase()}`;
      case 'marker':
        return `Marcador ${object.markerType}`;
    }
  }

  private getDetails(object: SketchObject | null): DetailRow[] {
    if (!object) {
      return [];
    }

    const baseRows: DetailRow[] = [
      { label: 'ID', value: object.id },
      { label: 'Tipo', value: object.type },
    ];

    switch (object.type) {
      case 'river':
        return [
          ...baseRows,
          { label: 'Puntos', value: String(object.points.length) },
          { label: 'Ancho', value: String(object.width) },
        ];
      case 'road':
        return [
          ...baseRows,
          { label: 'Puntos', value: String(object.points.length) },
          { label: 'Tipo de camino', value: object.roadType },
        ];
      case 'zone':
        return [
          ...baseRows,
          { label: 'Tipo de zona', value: object.zoneType },
          { label: 'Pinceladas', value: String(object.brushStamps?.length ?? 0) },
          { label: 'Vértices del boceto', value: String(object.polygon?.length ?? 0) },
        ];
      case 'marker':
        return [
          ...baseRows,
          { label: 'Tipo de marcador', value: object.markerType },
          {
            label: 'Posicion',
            value: `${Math.round(object.position.x)}, ${Math.round(object.position.y)}`,
          },
        ];
    }
  }
}
