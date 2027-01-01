import { RoadNetworkBuilder } from './road-network-builder';
import { RoadNetworkValidator } from './road-network-validator';
import { polylineLength } from './road-geometry';

describe('incremental shared corridors', () => {
  it.each([false, true])(
    'integrates fractional split endpoints without duplicating the shared corridor (reverse=%s)',
    (reverse) => {
      const builder = new RoadNetworkBuilder();
      const metadata = {
        width: 5,
        roadClass: 'path' as const,
        source: { kind: 'district' as const, id: 'village' },
        districtId: 'village:component',
      };
      builder.insertPolyline(
        [
          { x: 75.59317132546023, y: 414.41728236014904 },
          { x: 74.2331423387306, y: 450.45470233274114 },
        ],
        { ...metadata, idHint: 'return' },
      );
      const candidate = [
        { x: 76.27333199944238, y: 378.4760748524345 },
        { x: 74.91301065147809, y: 450.35848986786357 },
      ];
      builder.insertPolyline(reverse ? candidate.reverse() : candidate, {
        ...metadata,
        idHint: 'street',
      });
      const network = builder.toNetwork();
      expect(new RoadNetworkValidator().validate(network)).toEqual([]);
      expect(network.nodes.some((node) => node.position.y < 380)).toBe(true);
      expect(network.nodes.some((node) => node.position.y > 450.4)).toBe(true);
      expect(
        network.edges.reduce((sum, edge) => sum + polylineLength(edge.points), 0),
      ).toBeGreaterThan(70);
      expect(
        network.edges.reduce((sum, edge) => sum + polylineLength(edge.points), 0),
      ).toBeLessThan(73);
      expect(
        new RoadNetworkValidator().areEdgesConnected(
          network,
          network.edges.map((edge) => edge.id),
        ),
      ).toBe(true);
    },
  );
  it('reuses almost parallel guides and retains the strongest coincident hierarchy', () => {
    const builder = new RoadNetworkBuilder();
    const meta = {
      width: 7,
      roadClass: 'secondary' as const,
      source: { kind: 'sketch' as const, id: 'a' },
      idHint: 'a',
    };
    builder.insertPolyline(
      [
        { x: 20, y: 50 },
        { x: 180, y: 50 },
      ],
      meta,
    );
    builder.insertPolyline(
      [
        { x: 20, y: 58 },
        { x: 180, y: 58 },
      ],
      { ...meta, idHint: 'b', width: 10, roadClass: 'main' },
    );
    expect(builder.toNetwork().edges).toHaveLength(1);
    expect(builder.toNetwork().edges[0].roadClass).toBe('main');
    expect(builder.toNetwork().edges[0].width).toBe(10);
  });
  it('rejects acute crossings and residual stubs without changing the existing network', () => {
    const builder = new RoadNetworkBuilder();
    const meta = {
      width: 8,
      roadClass: 'main' as const,
      source: { kind: 'sketch' as const, id: 'a' },
      idHint: 'a',
    };
    builder.insertPolyline(
      [
        { x: 0, y: 50 },
        { x: 200, y: 50 },
      ],
      meta,
    );
    const before = builder.toNetwork();
    expect(
      builder.insertPolyline(
        [
          { x: 200, y: 50 },
          { x: 50, y: 65 },
        ],
        { ...meta, idHint: 'acute-fork' },
      ),
    ).toEqual([]);
    expect(
      builder.insertPolyline(
        [
          { x: 30, y: 40 },
          { x: 170, y: 60 },
        ],
        { ...meta, idHint: 'acute' },
      ),
    ).toEqual([]);
    expect(
      builder.insertPolyline(
        [
          { x: 1, y: 0 },
          { x: 1, y: 100 },
        ],
        { ...meta, idHint: 'tiny' },
      ),
    ).toEqual([]);
    expect(builder.toNetwork()).toEqual(before);
  });
  it('checks snapped geometry and retains the safe original when the snap would cross a blocker', () => {
    const builder = new RoadNetworkBuilder();
    const meta = {
      width: 8,
      roadClass: 'main' as const,
      source: { kind: 'sketch' as const, id: 'a' },
      idHint: 'a',
    };
    builder.insertPolyline(
      [
        { x: 0, y: 50 },
        { x: 200, y: 50 },
      ],
      meta,
    );
    builder.insertPolyline(
      [
        { x: 100, y: 0 },
        { x: 100, y: 46 },
      ],
      { ...meta, idHint: 'safe' },
      (points) => points.every((p) => p.y < 48),
    );
    expect(builder.toNetwork().nodes.some((n) => n.position.x === 100 && n.position.y === 46)).toBe(
      true,
    );
    expect(builder.toNetwork().nodes.some((n) => n.position.x === 100 && n.position.y === 50)).toBe(
      false,
    );
  });
  it('splits crossings and reuses coincident portions without losing the extension', () => {
    const builder = new RoadNetworkBuilder();
    const metadata = {
      width: 8,
      roadClass: 'main' as const,
      source: { kind: 'sketch' as const, id: 'a' },
    };
    builder.insertPolyline(
      [
        { x: 0, y: 50 },
        { x: 100, y: 50 },
      ],
      { ...metadata, idHint: 'a' },
    );
    builder.insertPolyline(
      [
        { x: 50, y: 0 },
        { x: 50, y: 100 },
      ],
      { ...metadata, idHint: 'b' },
    );
    builder.insertPolyline(
      [
        { x: 80, y: 50 },
        { x: 150, y: 50 },
      ],
      { ...metadata, idHint: 'c' },
    );
    const network = builder.toNetwork();
    const junction = network.nodes.find((n) => n.position.x === 50 && n.position.y === 50)!;
    expect(
      network.edges.filter((e) => e.fromNodeId === junction.id || e.toNodeId === junction.id),
    ).toHaveLength(4);
    expect(network.nodes.some((n) => n.position.x === 150)).toBe(true);
    expect(
      network.edges.reduce(
        (length, e) =>
          length + Math.hypot(e.points[1].x - e.points[0].x, e.points[1].y - e.points[0].y),
        0,
      ),
    ).toBe(250);
  });
});

describe('RoadNetworkBuilder', () => {
  it('merges and removes nodes while maintaining valid endpoint geometry', () => {
    const builder = new RoadNetworkBuilder();
    const start = builder.addNode({ x: 0, y: 0 }, 'endpoint', 'start');
    const duplicate = builder.addNode({ x: 100, y: 1 }, 'junction', 'duplicate');
    const target = builder.addNode({ x: 100, y: 0 }, 'endpoint', 'target');
    builder.addEdge({
      idHint: 'edge',
      fromNodeId: start.id,
      toNodeId: duplicate.id,
      width: 8,
      roadClass: 'secondary',
      source: { kind: 'sketch', id: 'road' },
    });

    expect(builder.mergeNodes(target.id, duplicate.id)?.kind).toBe('junction');
    expect(builder.getEdges()[0].toNodeId).toBe(target.id);
    expect(builder.getEdges()[0].points.at(-1)).toEqual(target.position);

    builder.removeNode(start.id);
    expect(builder.getEdges()).toEqual([]);
  });

  it('keeps bridge metadata on only the split half that contains the bridge', () => {
    const builder = new RoadNetworkBuilder();
    const start = builder.addNode({ x: 0, y: 0 }, 'endpoint', 'start');
    const end = builder.addNode({ x: 100, y: 0 }, 'endpoint', 'end');
    const edge = builder.addEdge({
      idHint: 'bridged',
      fromNodeId: start.id,
      toNodeId: end.id,
      width: 8,
      roadClass: 'secondary',
      source: { kind: 'sketch', id: 'road' },
      bridges: [{ riverId: 'river', position: { x: 25, y: 0 }, width: 24, height: 12, angle: 0 }],
    });

    expect(edge).not.toBeNull();
    builder.splitEdge(edge!.id, { x: 70, y: 0 }, 'junction', 'split');
    expect(builder.getEdges().flatMap((candidate) => candidate.bridges ?? [])).toHaveLength(1);
    expect(builder.toNetwork().edges.map((candidate) => candidate.id)).toEqual(
      [...builder.toNetwork().edges.map((candidate) => candidate.id)].sort(),
    );
  });
});
