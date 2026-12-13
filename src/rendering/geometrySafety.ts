import type { BufferAttribute, BufferGeometry } from 'three';

const warnedGeometryLabels = new Set<string>();

export function isFinitePosition(x: number, y: number, z: number): boolean {
  return Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z);
}

/** Repair invalid dynamic positions before Three.js computes bounds. */
export function computeSafeBoundingSphere(geometry: BufferGeometry, label: string): void {
  const position = geometry.getAttribute('position') as BufferAttribute | undefined;
  if (position) {
    let repaired = 0;
    for (let index = 0; index < position.count; index++) {
      const x = position.getX(index);
      const y = position.getY(index);
      const z = position.getZ(index);
      if (!isFinitePosition(x, y, z)) {
        position.setXYZ(index, 0, 0, 0);
        repaired++;
      }
    }
    if (repaired > 0 && !warnedGeometryLabels.has(label)) {
      warnedGeometryLabels.add(label);
      console.warn(`[starmap] repaired ${repaired} invalid geometry positions in ${label}`);
    }
    position.needsUpdate = repaired > 0;
  }
  geometry.computeBoundingSphere();
  if (!geometry.boundingSphere || !Number.isFinite(geometry.boundingSphere.radius)) {
    geometry.boundingSphere = null;
  }
}
