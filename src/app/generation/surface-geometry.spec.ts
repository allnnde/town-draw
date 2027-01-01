import { area, contains, polygon, rectangle, subtract, union } from './surface-geometry';

describe('full surface operations', () => {
  it('retains holes and disconnected components', () => {
    const outer = rectangle({ x: 50, y: 50 }, 100, 100);
    const hole = rectangle({ x: 50, y: 50 }, 20, 20);
    const result = union(subtract(outer, hole), rectangle({ x: 200, y: 50 }, 20, 20));
    expect(result).toHaveLength(2);
    expect(area(result)).toBeCloseTo(10000);
    expect(contains(result, hole)).toBe(false);
  });
  it('rejects an edge crossing a concavity even when all corners are allowed', () => {
    const shape = polygon([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 60, y: 100 },
      { x: 60, y: 40 },
      { x: 40, y: 40 },
      { x: 40, y: 100 },
      { x: 0, y: 100 },
    ]);
    expect(contains(shape, rectangle({ x: 50, y: 70 }, 80, 20))).toBe(false);
  });
});
