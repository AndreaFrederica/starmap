import * as THREE from 'three';

// An illustrative stellar distribution in disk-local light-years. The measured
// orientation is applied by the caller to both this geometry and the mosaic.
export function buildAndromedaStellarModel(radiusLy: number, random: () => number) {
  const count = 12_000;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const bulge = new THREE.Color('#ffe0ad');
  const disk = new THREE.Color('#a8bfff');
  const halo = new THREE.Color('#c5abd1');
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const population = i / count;
    let radius: number;
    let angle = random() * 2 * Math.PI;
    let thickness: number;
    if (population < 0.20) {
      radius = Math.sqrt(random()) * 0.20;
      thickness = 0.14 * Math.sqrt(1 - (radius / 0.20) ** 2);
      color.copy(bulge).multiplyScalar(0.50 + 0.50 * random());
    } else if (population < 0.94) {
      radius = (random() + random() + random()) / 3;
      if (i % 3 !== 0) angle = (i % 2) * Math.PI + 7.5 * radius + (random() - 0.5) * 1.25;
      thickness = 0.020 + 0.050 * radius ** 2;
      color.copy(disk).lerp(bulge, 0.5 * (1 - radius)).multiplyScalar(0.36 + 0.36 * random());
    } else {
      radius = Math.sqrt(random());
      thickness = 0.36 * Math.sqrt(1 - radius ** 2);
      color.copy(halo).multiplyScalar(0.18 + 0.18 * random());
    }
    positions[i * 3] = Math.cos(angle) * radius * radiusLy;
    positions[i * 3 + 1] = Math.sin(angle) * radius * radiusLy;
    positions[i * 3 + 2] = (random() - random()) * thickness * radiusLy;
    color.toArray(colors, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}
