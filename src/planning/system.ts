import { AU_IN_KM, MU_SUN_KM3_S2 } from '@/data/solarSystem';
import type { CelestialBody } from '@/types/astronomy';

export function bodyGravity(body: CelestialBody) {
  return {
    muKm3S2: body.muKm3S2 ?? body.orbit?.muKm3S2 ?? (body.massKg !== undefined ? body.massKg * 6.67430e-20 : (body.massSolar ?? 0) * MU_SUN_KM3_S2),
    radiusKm: body.radiusKm ?? body.orbit?.radiusKm ?? 0,
  };
}

export function bodyAncestry(body: CelestialBody, lookup: ReadonlyMap<string, CelestialBody>) {
  const chain = [body];
  while (body.orbit) {
    const parent = lookup.get(body.orbit.parentId);
    if (!parent || chain.some(member => member.id === parent.id)) return undefined;
    chain.push(parent);
    body = parent;
  }
  return chain;
}

/** Keep complete ancestry and candidate flyby bodies, without copying the full star catalog. */
export function transferSystemBodies(stops: readonly CelestialBody[], bodies: readonly CelestialBody[]) {
  const lookup = new Map(bodies.map(body => [body.id, body]));
  const ancestors = new Set(stops.flatMap(body => bodyAncestry(body, lookup) ?? [body]).map(body => body.id));
  return bodies.filter(body => ancestors.has(body.id) || (body.orbit && ancestors.has(body.orbit.parentId)));
}

export function gravitySystemBodies(origin: CelestialBody, destination: CelestialBody, bodies: readonly CelestialBody[]) {
  const lookup = new Map([...bodies, origin, destination].map(body => [body.id, body]));
  const root = bodyAncestry(origin, lookup)?.at(-1);
  if (!root || bodyAncestry(destination, lookup)?.at(-1)?.id !== root.id) {
    throw new Error('多体推演需要起点和终点属于同一个轨道系统，且母体关系完整。');
  }
  const members = [...lookup.values()].filter(body => bodyAncestry(body, lookup)?.at(-1)?.id === root.id);
  return { root, lookup, members };
}

export function gravitySystemCatalog(origin: CelestialBody, bodies: readonly CelestialBody[]) {
  const lookup = new Map(bodies.map(body => [body.id, body]));
  const root = bodyAncestry(origin, lookup)?.at(-1);
  return root ? bodies.filter(body => bodyAncestry(body, lookup)?.at(-1)?.id === root.id) : [origin];
}

export function influenceRadiusKm(body: CelestialBody, lookup: ReadonlyMap<string, CelestialBody>) {
  const orbit = body.orbit;
  const parent = orbit && lookup.get(orbit.parentId);
  const parentMu = parent ? bodyGravity(parent).muKm3S2 : 0;
  const mu = bodyGravity(body).muKm3S2;
  return orbit && parentMu > 0 && mu > 0 ? orbit.aAU * AU_IN_KM * (mu / parentMu) ** 0.4 : 0;
}
