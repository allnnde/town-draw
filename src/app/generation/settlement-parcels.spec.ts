import { subdivideFrontage } from './settlement-parcels';

describe('frontage subdivision', () => {
  it('splits only along the serving street and preserves minimum frontage in every child', () => {
    const children = subdivideFrontage(240, 24);
    expect(children).toHaveLength(8);
    expect(children[0].start).toBe(0);
    expect(children.at(-1)?.end).toBe(240);
    for (const [i, child] of children.entries()) {
      expect(child.end - child.start).toBeGreaterThanOrEqual(24);
      if (i > 0) expect(child.start).toBe(children[i - 1].end);
    }
    expect(subdivideFrontage(18, 24)).toEqual([]);
  });
});
