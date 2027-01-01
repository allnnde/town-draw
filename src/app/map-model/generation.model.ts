import { GeneratedMap } from './generated-map.model';
import { SketchObject, ZoneType } from './sketch-object.model';

export interface GenerationInput {
  sketchObjects: readonly SketchObject[];
  width: number;
  height: number;
  seed: number;
  budgets?: {
    maxRoadCandidates?: number;
    maxPlacements?: number;
    maxSearchStates?: number;
  };
}

export interface GenerationResult {
  generatedMap: GeneratedMap;
  summary: GenerationSummary;
}

export interface GenerationSummary {
  zones: ZoneGenerationSummary[];
  warnings: string[];
  budgetLimited: boolean;
}

export interface ZoneGenerationSummary {
  zoneId: string;
  zoneType: ZoneType;
  morphology?: 'village' | 'city';
  usableArea: number;
  occupiedArea: number;
  buildingCount: number;
  requestedUnits: number;
  requestedPopulation: number;
  fulfilledPopulation: number;
  capacity: number;
  plannedDensity: number;
  warnings: string[];
}
