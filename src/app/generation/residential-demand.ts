import { ZoneSketch } from '../map-model/sketch-object.model';

export const RESIDENTS_PER_BUILDING = 5;
export const RESIDENTIAL_LOT_AREA = 1200;

export function estimateResidentialDemand(zone: ZoneSketch, usableArea: number) {
  const capacity = Math.max(0, Math.floor((usableArea * 0.8) / RESIDENTIAL_LOT_AREA));
  const inhabitants = zone.residential?.demandMode === 'inhabitants';
  const requestedUnits = inhabitants
    ? Math.ceil((zone.residential?.populationTarget ?? 0) / RESIDENTS_PER_BUILDING)
    : Math.round(Math.max(0, Math.min(1, zone.density)) * capacity);
  const requestedPopulation = inhabitants
    ? (zone.residential?.populationTarget ?? 0)
    : requestedUnits * RESIDENTS_PER_BUILDING;
  const plannedDensity = requestedUnits / Math.max(1, capacity);
  const morphology = zone.residential?.morphology ?? 'auto';
  return {
    requestedUnits,
    requestedPopulation,
    capacity: capacity * RESIDENTS_PER_BUILDING,
    plannedDensity,
    morphology: (morphology === 'auto'
      ? requestedUnits >= 30 && plannedDensity >= 0.6
        ? 'city'
        : 'village'
      : morphology) as 'village' | 'city',
  };
}
