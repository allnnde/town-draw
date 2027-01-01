import { ZoneSketch } from '../map-model/sketch-object.model';
import { estimateResidentialDemand } from './residential-demand';

const zone: ZoneSketch = { id: 'home', type: 'zone', zoneType: 'village', density: 0.5 };

describe('Residential demand', () => {
  it('scales occupation with useful area without a per-zone cap', () => {
    expect(estimateResidentialDemand(zone, 640000).requestedUnits).toBeGreaterThan(38);
    expect(estimateResidentialDemand(zone, 640000).requestedUnits).toBeGreaterThan(
      estimateResidentialDemand(zone, 160000).requestedUnits,
    );
  });
  it('makes the same population denser on smaller land', () => {
    const input: ZoneSketch = {
      ...zone,
      residential: { demandMode: 'inhabitants', populationTarget: 500, morphology: 'auto' },
    };
    const small = estimateResidentialDemand(input, 40000);
    const large = estimateResidentialDemand(input, 400000);
    expect(small.requestedPopulation).toBe(large.requestedPopulation);
    expect(small.plannedDensity).toBeGreaterThan(large.plannedDensity);
  });
  it('does not invent a minimum population at zero demand', () => {
    expect(estimateResidentialDemand({ ...zone, density: 0 }, 100000).requestedUnits).toBe(0);
  });
});
