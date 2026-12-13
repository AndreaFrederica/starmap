import { AU_IN_KM } from '@/data/solarSystem';
import { dot, norm, subtract, type OrbitalState } from '@/physics/orbits';
import { transferCandidates, verifyTransferEndpoint, type TransferArc } from '@/physics/transfer';
import type { CelestialBody } from '@/types/astronomy';
import { bodyGravity } from './system';

interface Flyby {
  body: CelestialBody;
  incoming: TransferArc;
  outgoing: TransferArc;
  periapsisKm: number;
  excessKmS: number;
  turnDeg: number;
  centerRelativeSpeedChangeKmS: number;
}

/** Search single, unpowered flybys at a fixed departure epoch and total flight time. */
export function findGravityAssists(
  origin: CelestialBody,
  destination: CelestialBody,
  bodies: CelestialBody[],
  launchMs: number,
  durationSec: number,
  center: { id: string; mu: number; radiusKm: number },
  stateAt: (body: CelestialBody, epochMs: number) => OrbitalState,
): Flyby[] {
  const start = stateAt(origin, launchMs);
  const end = stateAt(destination, launchMs + durationSec * 1000);
  const results: Flyby[] = [];
  for (const body of bodies) {
    const orbit = body.orbit;
    if (
      body.id === origin.id ||
      body.id === destination.id ||
      !orbit ||
      orbit.parentId !== center.id
    )
      continue;
    if (!origin.orbit || !destination.orbit) continue;
    const gravity = bodyGravity(body);
    if (!(gravity.muKm3S2 > 0 && gravity.radiusKm > 0)) continue;
    const distanceAU =
      Math.abs(orbit.aAU - origin.orbit.aAU) + Math.abs(orbit.aAU - destination.orbit.aAU);
    if (distanceAU * AU_IN_KM > durationSec * 100) continue;

    const at = (fraction: number) => {
      const firstDuration = durationSec * fraction;
      const flybyMs = launchMs + firstDuration * 1000;
      const state = stateAt(body, flybyMs);
      const incoming = transferCandidates(
        start.positionKm,
        state.positionKm,
        firstDuration,
        center.mu,
        center.radiusKm,
        center.id,
        launchMs,
        false,
      );
      const outgoing = transferCandidates(
        state.positionKm,
        end.positionKm,
        durationSec - firstDuration,
        center.mu,
        center.radiusKm,
        center.id,
        flybyMs,
        false,
      );
      return incoming.flatMap((first) =>
        outgoing.map((second) => {
          const entry = subtract(first.end.velocityKmS, state.velocityKmS);
          const exit = subtract(second.start.velocityKmS, state.velocityKmS);
          const entrySpeed = norm(entry);
          const exitSpeed = norm(exit);
          return {
            key: `${first.longWay}:${second.longWay}`,
            first,
            second,
            difference: entrySpeed - exitSpeed,
            energy: ((entrySpeed + exitSpeed) / 2) ** 2,
            turn: Math.acos(Math.max(-1, Math.min(1, dot(entry, exit) / (entrySpeed * exitSpeed)))),
          };
        }),
      );
    };

    let previousFraction = 0.08;
    let previous = at(previousFraction);
    for (let index = 1; index <= 12; index++) {
      const fraction = 0.08 + (0.84 * index) / 12;
      const current = at(fraction);
      for (const candidate of current) {
        const earlier = previous.find(({ key }) => key === candidate.key);
        if (!earlier || earlier.difference * candidate.difference > 0) continue;
        let low = previousFraction;
        let high = fraction;
        let match = candidate;
        for (let pass = 0; pass < 24; pass++) {
          const middle = (low + high) / 2;
          const result = at(middle).find(({ key }) => key === candidate.key);
          if (!result) break;
          match = result;
          if (Math.abs(result.difference) < 1e-7) break;
          if (earlier.difference * result.difference > 0) low = middle;
          else high = middle;
        }
        if (
          Math.abs(match.difference) > 1e-4 ||
          !Number.isFinite(match.turn) ||
          match.turn <= 0 ||
          match.energy <= 0
        )
          continue;
        const incoming = verifyTransferEndpoint(match.first);
        const outgoing = verifyTransferEndpoint(match.second);
        if (!incoming || !outgoing) continue;
        const encounter = stateAt(body, outgoing.launchMs);
        const entry = subtract(incoming.end.velocityKmS, encounter.velocityKmS);
        const exit = subtract(outgoing.start.velocityKmS, encounter.velocityKmS);
        const entrySpeed = norm(entry);
        const exitSpeed = norm(exit);
        if (Math.abs(entrySpeed - exitSpeed) > 1e-4 || entrySpeed <= 0 || exitSpeed <= 0) continue;
        const turn = Math.acos(Math.max(-1, Math.min(1, dot(entry, exit) / (entrySpeed * exitSpeed))));
        const excessKmS = (entrySpeed + exitSpeed) / 2;
        const periapsisKm = gravity.muKm3S2 / excessKmS ** 2 * (1 / Math.sin(turn / 2) - 1);
        const hillRadiusKm = norm(encounter.positionKm) * Math.cbrt(gravity.muKm3S2 / (3 * center.mu));
        if (!(periapsisKm >= gravity.radiusKm + orbit.parkingAltKm && periapsisKm <= hillRadiusKm)) continue;
        results.push({ body, incoming, outgoing, periapsisKm, excessKmS, turnDeg: turn * 180 / Math.PI,
          centerRelativeSpeedChangeKmS: norm(outgoing.start.velocityKmS) - norm(incoming.end.velocityKmS) });
      }
      previous = current;
      previousFraction = fraction;
    }
  }
  return results;
}
