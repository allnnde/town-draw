import { Point } from '../../map-model/point.model';
import {
  RoadBridge,
  RoadClass,
  RoadEdge,
  RoadNetwork,
  RoadNode,
  RoadNodeKind,
  RoadSource,
} from '../../map-model/road-network.model';
import {
  clonePoint,
  closestPointOnSegment,
  distance,
  distanceToSegment,
  roundPoint,
  segmentIntersection,
  segmentsCollinearOverlap,
  SpatialSegmentIndex,
  sampleSegment,
} from './road-geometry';

export interface AddRoadEdgeInput {
  idHint: string;
  fromNodeId: string;
  toNodeId: string;
  points?: readonly Point[];
  width: number;
  roadClass: RoadClass;
  source: RoadSource;
  districtId?: string;
  bridges?: readonly RoadBridge[];
}

export interface NearestRoadEdge {
  edge: RoadEdge;
  point: Point;
  distance: number;
  segmentIndex: number;
}

export class RoadNetworkBuilder {
  private readonly nodes = new Map<string, RoadNode>();
  private readonly edges = new Map<string, RoadEdge>();
  private segmentIndex = new SpatialSegmentIndex<string>();
  private indexDirty = true;

  constructor(network?: RoadNetwork) {
    for (const node of network?.nodes ?? []) {
      this.nodes.set(node.id, { ...node, position: clonePoint(node.position) });
    }

    for (const edge of network?.edges ?? []) {
      this.edges.set(edge.id, this.cloneEdge(edge));
    }
  }

  getNodes(): RoadNode[] {
    return [...this.nodes.values()];
  }

  getEdges(): RoadEdge[] {
    return [...this.edges.values()];
  }

  getNode(id: string): RoadNode | undefined {
    return this.nodes.get(id);
  }

  getEdge(id: string): RoadEdge | undefined {
    return this.edges.get(id);
  }

  insertPolyline(
    rawPoints: readonly Point[],
    input: Omit<AddRoadEdgeInput, 'fromNodeId' | 'toNodeId' | 'points'>,
    acceptsGeometry?: (points: readonly Point[]) => boolean,
  ): RoadEdge[] {
    const accepted: RoadEdge[] = [];
    let alignedPoints = rawPoints;
    if (rawPoints.length === 2) {
      const a = rawPoints[0],
        b = rawPoints[1],
        angle = Math.atan2(b.y - a.y, b.x - a.x);
      let aligned: Point[] | null = null;
      for (const edge of this.edges.values())
        for (let i = 1; i < edge.points.length; i++) {
          const c = edge.points[i - 1],
            d = edge.points[i],
            dx = d.x - c.x,
            dy = d.y - c.y,
            lengthSquared = dx * dx + dy * dy;
          if (lengthSquared < 1) continue;
          if (Math.abs(Math.sin(angle - Math.atan2(dy, dx))) > Math.sin(Math.PI / 18)) continue;
          const project = (p: Point) => {
            const t = ((p.x - c.x) * dx + (p.y - c.y) * dy) / lengthSquared;
            return { x: c.x + dx * t, y: c.y + dy * t, t };
          };
          const first = project(a),
            last = project(b);
          const overlap =
            Math.min(1, Math.max(first.t, last.t)) - Math.max(0, Math.min(first.t, last.t));
          if (
            overlap <= 0 ||
            distance(first, a) > (edge.width + input.width) / 2 ||
            distance(last, b) > (edge.width + input.width) / 2
          )
            continue;
          aligned = [
            { x: first.x, y: first.y },
            { x: last.x, y: last.y },
          ];
          break;
        }
      if (aligned) {
        if (acceptsGeometry && !acceptsGeometry(aligned)) return [];
        alignedPoints = aligned;
      }
    }
    const points = this.withBridgeEndpoints(alignedPoints, input.bridges);
    for (const endpointIndex of [0, points.length - 1]) {
      const nearest = points[endpointIndex] ? this.findNearestEdge(points[endpointIndex]) : null;
      if (nearest && nearest.distance <= 6) {
        points[endpointIndex] = nearest.point;
      }
    }
    if (acceptsGeometry && !acceptsGeometry(points)) {
      points.splice(0, points.length, ...this.withBridgeEndpoints(rawPoints, input.bridges));
      if (!acceptsGeometry(points)) return [];
    }
    // Reject nearly parallel crossings before changing any existing topology.
    for (let i = 1; i < points.length; i++)
      for (const segment of this.index().query(points[i - 1], points[i])) {
        const hit = segmentIntersection(points[i - 1], points[i], segment.start, segment.end);
        if (!hit) continue;
        const residual = [
          distance(hit.point, segment.start),
          distance(hit.point, segment.end),
          distance(hit.point, points[i - 1]),
          distance(hit.point, points[i]),
        ].some((length) => length > 0.01 && length < 2);
        if (residual) return [];
        const angle =
          Math.atan2(points[i].y - points[i - 1].y, points[i].x - points[i - 1].x) -
          Math.atan2(segment.end.y - segment.start.y, segment.end.x - segment.start.x);
        if (Math.abs(Math.sin(angle)) < Math.sin(Math.PI / 18)) {
          // A shallow bend continues through a shared endpoint. An acute fork doubles back.
          const farEnd = (a: Point, b: Point) => {
            if (distance(hit.point, a) <= 0.01) return b;
            if (distance(hit.point, b) <= 0.01) return a;
            return null;
          };
          const a = farEnd(points[i - 1], points[i]);
          const b = farEnd(segment.start, segment.end);
          if (
            !a ||
            !b ||
            (a.x - hit.point.x) * (b.x - hit.point.x) + (a.y - hit.point.y) * (b.y - hit.point.y) >=
              0
          )
            return [];
        }
      }
    for (let segment = 0; segment < points.length - 1; segment++) {
      const start = points[segment];
      const end = points[segment + 1];
      if (distance(start, end) < 0.01) continue;
      const cuts: Point[] = [start, end];
      for (const record of this.index().query(start, end)) {
        const a = record.start;
        const b = record.end;
        const hit = segmentIntersection(start, end, a, b);
        if (hit) cuts.push(hit.point);
        if (segmentsCollinearOverlap(start, end, a, b)) {
          for (const point of [a, b]) {
            if (distanceToSegment(point, start, end) < 0.01) cuts.push(point);
          }
        }
      }
      const ordered = cuts
        .sort((a, b) => distance(start, a) - distance(start, b))
        .filter((point, index, array) => index === 0 || distance(point, array[index - 1]) > 0.01);
      for (const point of ordered) {
        const candidates = [
          ...new Set(
            this.index()
              .query(point, point)
              .map((record) => record.value),
          ),
        ];
        for (const edgeId of candidates) {
          const edge = this.edges.get(edgeId);
          if (
            edge &&
            edge.points
              .slice(0, -1)
              .some((a, index) => distanceToSegment(point, a, edge.points[index + 1]) < 0.01)
          ) {
            this.splitEdge(edge.id, point, 'junction', `${input.idHint}-join`);
          }
        }
      }
      for (let index = 0; index < ordered.length - 1; index++) {
        const kind = (p: Point): RoadNodeKind =>
          (input.bridges ?? []).some((bridge) =>
            [-1, 1].some(
              (side) =>
                distance(p, {
                  x: bridge.position.x + ((Math.cos(bridge.angle) * bridge.width) / 2) * side,
                  y: bridge.position.y + ((Math.sin(bridge.angle) * bridge.width) / 2) * side,
                }) < 0.01,
            ),
          )
            ? 'bridge-endpoint'
            : 'endpoint';
        const from = this.addNode(
          ordered[index],
          kind(ordered[index]),
          `shared-${this.coordinateKey(ordered[index])}`,
          input.districtId,
        );
        const to = this.addNode(
          ordered[index + 1],
          kind(ordered[index + 1]),
          `shared-${this.coordinateKey(ordered[index + 1])}`,
          input.districtId,
        );
        // Splitting rounds and merges endpoints. Compare the actual geometry that addEdge stores.
        const a = from.position;
        const b = to.position;
        const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const existing = this.findNearestEdge(midpoint);
        if (
          existing &&
          existing.distance < 0.01 &&
          existing.edge.points.some(
            (p, i) => i > 0 && segmentsCollinearOverlap(a, b, existing.edge.points[i - 1], p),
          )
        ) {
          const priority = {
            path: 0,
            aisle: 1,
            'service-road': 1,
            street: 2,
            secondary: 3,
            main: 4,
          };
          if (priority[input.roadClass] > priority[existing.edge.roadClass]) {
            existing.edge.roadClass = input.roadClass;
            existing.edge.width = Math.max(existing.edge.width, input.width);
          }
          continue;
        }
        const edge = this.addEdge({
          ...input,
          idHint: `${input.idHint}-${this.coordinateKey(a)}-${this.coordinateKey(b)}`,
          fromNodeId: from.id,
          toNodeId: to.id,
          bridges: this.bridgesOnPolyline(input.bridges, [a, b]),
        });
        if (edge) accepted.push(edge);
      }
    }
    return accepted;
  }

  addNode(
    point: Point,
    kind: RoadNodeKind,
    idHint: string,
    districtId?: string,
    mergeTolerance = 0.01,
  ): RoadNode {
    const rounded = roundPoint(point);
    const existing = [...this.nodes.values()].find(
      (node) => distance(node.position, rounded) <= mergeTolerance,
    );

    if (existing) {
      if (this.nodeKindPriority(kind) > this.nodeKindPriority(existing.kind)) {
        existing.kind = kind;
      }

      existing.districtId ??= districtId;
      return existing;
    }

    const baseId = `road-node-${this.safeId(idHint)}-${this.coordinateKey(rounded)}`;
    const id = this.uniqueId(baseId, this.nodes);
    const node: RoadNode = { id, position: rounded, kind, ...(districtId ? { districtId } : {}) };
    this.nodes.set(id, node);
    return node;
  }

  setNodeKind(nodeId: string, kind: RoadNodeKind): void {
    const node = this.nodes.get(nodeId);

    if (node) {
      node.kind = kind;
    }
  }

  addEdge(input: AddRoadEdgeInput): RoadEdge | null {
    const from = this.nodes.get(input.fromNodeId);
    const to = this.nodes.get(input.toNodeId);

    if (!from || !to || from.id === to.id || distance(from.position, to.position) < 0.01) {
      return null;
    }

    const interior = (input.points ?? []).slice(1, -1).map(clonePoint);
    const points = [clonePoint(from.position), ...interior, clonePoint(to.position)];
    const baseId = `road-edge-${this.safeId(input.idHint)}`;
    const id = this.uniqueId(baseId, this.edges);
    const edge: RoadEdge = {
      id,
      fromNodeId: from.id,
      toNodeId: to.id,
      points,
      width: input.width,
      roadClass: input.roadClass,
      source: { ...input.source },
      ...(input.districtId ? { districtId: input.districtId } : {}),
      ...(input.bridges?.length
        ? {
            bridges: input.bridges.map((bridge) => ({
              ...bridge,
              position: clonePoint(bridge.position),
            })),
          }
        : {}),
    };
    this.edges.set(id, edge);
    this.indexDirty = true;
    return edge;
  }

  removeEdge(edgeId: string): void {
    this.edges.delete(edgeId);
    this.indexDirty = true;
  }

  removeNode(nodeId: string): void {
    this.indexDirty = true;
    this.nodes.delete(nodeId);

    for (const edge of this.edges.values()) {
      if (edge.fromNodeId === nodeId || edge.toNodeId === nodeId) {
        this.edges.delete(edge.id);
      }
    }
  }

  mergeNodes(targetNodeId: string, sourceNodeId: string): RoadNode | null {
    this.indexDirty = true;
    const target = this.nodes.get(targetNodeId);
    const source = this.nodes.get(sourceNodeId);

    if (!target || !source || target.id === source.id) {
      return target ?? null;
    }

    for (const edge of [...this.edges.values()]) {
      const replacesFrom = edge.fromNodeId === source.id;
      const replacesTo = edge.toNodeId === source.id;

      if (!replacesFrom && !replacesTo) {
        continue;
      }

      edge.fromNodeId = replacesFrom ? target.id : edge.fromNodeId;
      edge.toNodeId = replacesTo ? target.id : edge.toNodeId;

      if (edge.fromNodeId === edge.toNodeId) {
        this.edges.delete(edge.id);
        continue;
      }

      if (replacesFrom) {
        edge.points[0] = clonePoint(target.position);
      }

      if (replacesTo) {
        edge.points[edge.points.length - 1] = clonePoint(target.position);
      }
    }

    if (this.nodeKindPriority(source.kind) > this.nodeKindPriority(target.kind)) {
      target.kind = source.kind;
    }

    target.districtId ??= source.districtId;
    this.nodes.delete(source.id);
    return target;
  }

  splitEdge(edgeId: string, point: Point, kind: RoadNodeKind, idHint: string): RoadNode | null {
    const edge = this.edges.get(edgeId);

    if (!edge) {
      return null;
    }

    const from = this.nodes.get(edge.fromNodeId);
    const to = this.nodes.get(edge.toNodeId);

    if (!from || !to) {
      return null;
    }

    if (distance(point, from.position) <= 0.01) {
      this.setNodeKind(from.id, kind);
      return from;
    }

    if (distance(point, to.position) <= 0.01) {
      this.setNodeKind(to.id, kind);
      return to;
    }

    let segmentIndex = 0;
    let closest = point;
    let closestDistance = Number.POSITIVE_INFINITY;

    for (let index = 0; index < edge.points.length - 1; index += 1) {
      const candidate = closestPointOnSegment(point, edge.points[index], edge.points[index + 1]);
      const candidateDistance = distance(point, candidate);

      if (candidateDistance < closestDistance) {
        closestDistance = candidateDistance;
        closest = candidate;
        segmentIndex = index;
      }
    }

    const node = this.addNode(closest, kind, idHint, edge.districtId);
    const firstPoints = [...edge.points.slice(0, segmentIndex + 1), clonePoint(node.position)];
    const secondPoints = [clonePoint(node.position), ...edge.points.slice(segmentIndex + 1)];
    this.edges.delete(edge.id);
    this.addEdge({
      ...edge,
      idHint: `${edge.id}-a`,
      fromNodeId: edge.fromNodeId,
      toNodeId: node.id,
      points: firstPoints,
      bridges: this.bridgesOnPolyline(edge.bridges, firstPoints),
    });
    this.addEdge({
      ...edge,
      idHint: `${edge.id}-b`,
      fromNodeId: node.id,
      toNodeId: edge.toNodeId,
      points: secondPoints,
      bridges: this.bridgesOnPolyline(edge.bridges, secondPoints),
    });
    return node;
  }

  findNearestEdge(
    point: Point,
    predicate: (edge: RoadEdge) => boolean = () => true,
  ): NearestRoadEdge | null {
    let nearest: NearestRoadEdge | null = null;

    for (const edge of this.edges.values()) {
      if (!predicate(edge)) {
        continue;
      }

      for (let index = 0; index < edge.points.length - 1; index += 1) {
        const projected = closestPointOnSegment(point, edge.points[index], edge.points[index + 1]);
        const candidateDistance = distance(point, projected);

        if (!nearest || candidateDistance < nearest.distance) {
          nearest = { edge, point: projected, distance: candidateDistance, segmentIndex: index };
        }
      }
    }

    return nearest;
  }

  canAddPolyline(
    points: readonly Point[],
    allowedNodeIds: ReadonlySet<string> = new Set<string>(),
  ): boolean {
    for (let index = 0; index < points.length - 1; index += 1) {
      const start = points[index];
      const end = points[index + 1];

      for (const edge of this.edges.values()) {
        for (let edgeIndex = 0; edgeIndex < edge.points.length - 1; edgeIndex += 1) {
          const edgeStart = edge.points[edgeIndex];
          const edgeEnd = edge.points[edgeIndex + 1];

          if (segmentsCollinearOverlap(start, end, edgeStart, edgeEnd)) {
            return false;
          }

          const intersection = segmentIntersection(start, end, edgeStart, edgeEnd);

          if (!intersection) {
            continue;
          }

          const sharedNode = [edge.fromNodeId, edge.toNodeId].some(
            (nodeId) =>
              allowedNodeIds.has(nodeId) &&
              distance(
                this.nodes.get(nodeId)?.position ?? { x: Number.NaN, y: Number.NaN },
                intersection.point,
              ) < 0.01,
          );

          if (!sharedNode) {
            return false;
          }
        }
      }
    }

    return true;
  }

  toNetwork(): RoadNetwork {
    const degree = new Map<string, number>();

    for (const edge of this.edges.values()) {
      degree.set(edge.fromNodeId, (degree.get(edge.fromNodeId) ?? 0) + 1);
      degree.set(edge.toNodeId, (degree.get(edge.toNodeId) ?? 0) + 1);
    }

    const nodes: RoadNode[] = [...this.nodes.values()]
      .filter((node) => (degree.get(node.id) ?? 0) > 0)
      .map((node) => {
        const kind: RoadNodeKind =
          node.kind === 'portal' || node.kind === 'bridge-endpoint'
            ? node.kind
            : (degree.get(node.id) ?? 0) > 2
              ? 'junction'
              : 'endpoint';
        return { ...node, position: clonePoint(node.position), kind };
      })
      .sort((first, second) => first.id.localeCompare(second.id));
    const edges = [...this.edges.values()]
      .map((edge) => this.cloneEdge(edge))
      .sort((first, second) => first.id.localeCompare(second.id));
    return { nodes, edges };
  }

  private withBridgeEndpoints(
    points: readonly Point[],
    bridges: readonly RoadBridge[] = [],
  ): Point[] {
    const result: Point[] = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      if (!result.length) result.push(clonePoint(a));
      const supports = bridges
        .flatMap((bridge) =>
          [-1, 1].map((side) => ({
            x: bridge.position.x + ((Math.cos(bridge.angle) * bridge.width) / 2) * side,
            y: bridge.position.y + ((Math.sin(bridge.angle) * bridge.width) / 2) * side,
          })),
        )
        .filter(
          (p) =>
            distanceToSegment(p, a, b) < 0.01 && distance(p, a) > 0.01 && distance(p, b) > 0.01,
        )
        .sort((p, q) => distance(a, p) - distance(a, q));
      result.push(...supports, clonePoint(b));
    }
    return result;
  }

  private index(): SpatialSegmentIndex<string> {
    if (this.indexDirty) {
      this.segmentIndex = new SpatialSegmentIndex<string>();
      for (const edge of this.edges.values())
        for (let i = 1; i < edge.points.length; i++) {
          this.segmentIndex.insert({
            start: edge.points[i - 1],
            end: edge.points[i],
            value: edge.id,
          });
        }
      this.indexDirty = false;
    }
    return this.segmentIndex;
  }

  private cloneEdge(edge: RoadEdge): RoadEdge {
    return {
      ...edge,
      points: edge.points.map(clonePoint),
      source: { ...edge.source },
      ...(edge.bridges
        ? {
            bridges: edge.bridges.map((bridge) => ({
              ...bridge,
              position: clonePoint(bridge.position),
            })),
          }
        : {}),
    };
  }

  private bridgesOnPolyline(
    bridges: readonly RoadBridge[] | undefined,
    points: readonly Point[],
  ): RoadBridge[] {
    return (bridges ?? []).filter((bridge) =>
      points.slice(0, -1).some((start, index) =>
        sampleSegment(start, points[index + 1], 3).some((p) => {
          const dx = p.x - bridge.position.x,
            dy = p.y - bridge.position.y;
          return (
            Math.abs(dx * Math.cos(bridge.angle) + dy * Math.sin(bridge.angle)) <
              bridge.width / 2 - 0.01 &&
            Math.abs(-dx * Math.sin(bridge.angle) + dy * Math.cos(bridge.angle)) <=
              bridge.height / 2
          );
        }),
      ),
    );
  }

  private uniqueId<T>(baseId: string, collection: Map<string, T>): string {
    let id = baseId;
    let suffix = 1;

    while (collection.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }

    return id;
  }

  private safeId(value: string): string {
    return value.replace(/[^a-zA-Z0-9_-]+/g, '-');
  }

  private coordinateKey(point: Point): string {
    return `${Math.round(point.x * 100)}-${Math.round(point.y * 100)}`;
  }

  private nodeKindPriority(kind: RoadNodeKind): number {
    switch (kind) {
      case 'endpoint':
        return 0;
      case 'junction':
        return 1;
      case 'bridge-endpoint':
        return 2;
      case 'portal':
        return 3;
    }
  }
}
