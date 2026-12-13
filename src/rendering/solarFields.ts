import * as T from 'three';
import { eclipticToEquatorial } from '../data/solarSystem';

// Statistical samples in equatorial AU, not individual ephemerides.
export function solarFields() {
  let seed = 7231;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  return (
    [
      ['主小行星带', 2.1, 3.3, 9400, 0xeab887],
      ['柯伊伯带', 30, 50, 13000, 0x92cde5],
      ['奥尔特云（假说）', 2000, 100000, 24000, 0xbecbec],
    ] as const
  ).map(([name, inner, outer, count, color]) => {
    const cloud = inner === 2000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const tint = new T.Color(color);
    for (let i = 0; i < count; i++) {
      let r = cloud ? inner * (outer / inner) ** random() : inner + random() * (outer - inner);
      if (inner === 2.1 && [2.5, 2.82, 2.96, 3.27].some((gap) => Math.abs(r - gap) < 0.019))
        r += 0.035;
      const az = random() * 2 * Math.PI;
      const sine = cloud
        ? 2 * random() - 1
        : (random() - random()) * (random() < 0.85 ? 0.105 : 0.33);
      const planar = r * Math.sqrt(1 - sine * sine);
      positions.set(
        eclipticToEquatorial([planar * Math.cos(az), planar * Math.sin(az), r * sine]),
        i * 3,
      );
      tint
        .clone()
        .multiplyScalar(0.22 + random() * 0.78)
        .toArray(colors, i * 3);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
    const points = new T.Points(
      geometry,
      new T.PointsMaterial({
        vertexColors: true,
        size: 1.4,
        sizeAttenuation: false,
        transparent: true,
        depthWrite: false,
        opacity: cloud ? 0.31 : 0.58,
      }),
    );
    points.name = name;
    return { points, inner, outer };
  });
}

export function gateway(style: 'L' | 'ancient' | 'portal') {
  const gate = new T.Group();
  const tint = style === 'L' ? 0x5ef4fe : style === 'ancient' ? 0xffc171 : 0xbd98ff;
  const rim = new T.Mesh(
    new T.TorusGeometry(0.79, 0.044, 8, 64),
    new T.MeshBasicMaterial({ color: tint }),
  );
  gate.add(rim);
  if (style !== 'portal') {
    const count = style === 'L' ? 3 : 8;
    const blocks = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), count * 5);
    const part = new T.Object3D();
    for (let i = 0; i < count * 5; i++) {
      const main = i % 5 === 0;
      const a = (i * Math.PI * 2) / (count * 5);
      part.rotation.z = a;
      part.position.set(0.93 * Math.cos(a), 0.93 * Math.sin(a), 0);
      part.scale.set(main ? 0.41 : 0.18, 1.04 / count, main ? 0.38 : 0.18);
      part.updateMatrix();
      blocks.setMatrixAt(i, part.matrix);
      blocks.setColorAt(i, new T.Color(main ? tint : i % 2 ? 0x8195a9 : 0x495b72));
    }
    gate.add(blocks);
  }
  gate.add(
    new T.Mesh(
      new T.CircleGeometry(0.77, 64),
      new T.MeshBasicMaterial({
        color: tint,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    ),
  );
  return gate;
}
