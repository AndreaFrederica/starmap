import type { CelestialBody, PropulsionMode, ShipSpec } from '@/types/astronomy';

export function rangeLimitedEngine(mode: PropulsionMode, ship: ShipSpec) {
  const engine = ship.engines?.find(candidate => candidate.mode === mode);
  return engine && Number.isFinite(engine.rangeLy) && engine.rangeLy > 0 ? engine : undefined;
}

const distanceSquared = (a: CelestialBody, b: CelestialBody) => {
  const dx = a.posLy[0] - b.posLy[0];
  const dy = a.posLy[1] - b.posLy[1];
  const dz = a.posLy[2] - b.posLy[2];
  return dx * dx + dy * dy + dz * dz;
};

const distance = (a: CelestialBody, b: CelestialBody) => Math.sqrt(distanceSquared(a, b));

/** Find the route with the fewest range-limited legs, then the shortest total distance. */
export function findRangeWaypoints(
  origin: CelestialBody,
  destination: CelestialBody,
  candidates: readonly CelestialBody[],
  range: number,
): CelestialBody[] | undefined {
  const direct = distance(origin, destination);
  if (!Number.isFinite(range) || range <= 0 || !Number.isFinite(direct)) return;
  if (direct <= range) return [];

  const rangeSq = range * range;
  const unique = new Map<string, CelestialBody>();
  for (const body of candidates) {
    if (body.id !== origin.id && body.id !== destination.id && body.posLy.every(Number.isFinite) && !unique.has(body.id)) {
      unique.set(body.id, body);
    }
  }

  // The common case is one relay. Solve it in one linear pass before creating a heap.
  let bestStop: CelestialBody | undefined;
  let bestLength = Infinity;
  let originConnected = false;
  let destinationConnected = false;
  for (const body of unique.values()) {
    const fromSq = distanceSquared(origin, body);
    const toSq = distanceSquared(destination, body);
    if (fromSq <= rangeSq) originConnected = true;
    if (toSq <= rangeSq) destinationConnected = true;
    if (fromSq <= rangeSq && toSq <= rangeSq) {
      const length = Math.sqrt(fromSq) + Math.sqrt(toSq);
      if (length < bestLength) {
        bestStop = body;
        bestLength = length;
      }
    }
  }
  if (bestStop) return [bestStop];
  if (!originConnected || !destinationConnected) return;

  type Visit = { body: CelestialBody; hops: number; length: number; heuristic: number; previous?: Visit };
  const score = (visit: Visit) =>
    visit.hops + Math.ceil(Math.max(0, visit.heuristic) / range - 1e-12);
  const compare = (a: Visit, b: Visit) =>
    score(a) - score(b) || a.length + a.heuristic - b.length - b.heuristic || b.hops - a.hops;
  const heap: Visit[] = [];
  const push = (visit: Visit) => {
    let index = heap.length;
    heap.push(visit);
    while (index > 0) {
      const parent = (index - 1) >>> 1;
      if (compare(heap[parent]!, visit) <= 0) break;
      heap[index] = heap[parent]!;
      index = parent;
    }
    heap[index] = visit;
  };
  const pop = () => {
    const head = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      let index = 0;
      while (index * 2 + 1 < heap.length) {
        let child = index * 2 + 1;
        if (child + 1 < heap.length && compare(heap[child + 1]!, heap[child]!) < 0) child++;
        if (compare(last, heap[child]!) <= 0) break;
        heap[index] = heap[child]!;
        index = child;
      }
      heap[index] = last;
    }
    return head;
  };

  const cell = (body: CelestialBody): [number, number, number] => [
    Math.floor(body.posLy[0] / range), Math.floor(body.posLy[1] / range), Math.floor(body.posLy[2] / range),
  ];
  const cells = new Map<string, CelestialBody[]>();
  for (const body of unique.values()) {
    const [x, y, z] = cell(body);
    const key = `${x},${y},${z}`;
    const bucket = cells.get(key) ?? [];
    bucket.push(body);
    cells.set(key, bucket);
  }

  const start: Visit = { body: origin, hops: 0, length: 0, heuristic: direct };
  const best = new Map<string, Visit>([[origin.id, start]]);
  push(start);
  while (heap.length) {
    const current = pop();
    if (best.get(current.body.id) !== current) continue;
    if (current.body.id === destination.id) {
      const waypoints: CelestialBody[] = [];
      for (let stop = current.previous; stop?.previous; stop = stop.previous) waypoints.push(stop.body);
      return waypoints.reverse();
    }
    if (current.heuristic <= range) {
      const hops = current.hops + 1;
      const length = current.length + current.heuristic;
      const previous = best.get(destination.id);
      if (!previous || previous.hops > hops || (previous.hops === hops && previous.length > length)) {
        const visit = { body: destination, hops, length, heuristic: 0, previous: current };
        best.set(destination.id, visit);
        push(visit);
      }
      continue;
    }
    const [x, y, z] = cell(current.body);
    const hops = current.hops + 1;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (const body of cells.get(`${x + dx},${y + dy},${z + dz}`) ?? []) {
        const legSq = distanceSquared(current.body, body);
        if (legSq > rangeSq) continue;
        const leg = Math.sqrt(legSq);
        const previous = best.get(body.id);
        if (previous && (previous.hops < hops || (previous.hops === hops && previous.length <= current.length + leg))) continue;
        const visit: Visit = {
          body,
          hops,
          length: current.length + leg,
          heuristic: distance(body, destination),
          previous: current,
        };
        best.set(body.id, visit);
        push(visit);
      }
    }
  }
}
