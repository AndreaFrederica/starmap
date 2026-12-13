import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stationSpec } from '../data/fictionStations';
import { computeSafeBoundingSphere } from './geometrySafety';

const steel = 0x8394a6,
  white = 0xe2e6e7,
  dark = 0x303d50,
  gold = 0xd79a51;
const glass = 0x6ee4ed,
  copper = 0xa56139;
const sides = [-1, 1];

export function createStationModel(id: string, color: string) {
  const spec = stationSpec(id);
  const hull = new T.Color(spec.color ?? color).getHex();
  const parts: T.BufferGeometry[] = [];
  function put(g: T.BufferGeometry, paint: number, x: number, y: number, z: number) {
    const rgb = new T.Color(paint);
    const data = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < data.length; i += 3) rgb.toArray(data, i);
    g.setAttribute('color', new T.BufferAttribute(data, 3));
    parts.push(g.translate(x, y, z));
  }
  function box(c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    put(new T.BoxGeometry(w, h, d), c, x, y, z);
  }
  function tube(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    length: number,
    axis = 'y',
    base = r,
  ) {
    const g = new T.CylinderGeometry(r, base, length, 16);
    if (axis === 'x') g.rotateZ(-Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    put(g, c, x, y, z);
  }
  function hoop(c: number, r: number, t: number, y = 0, x = 0) {
    put(new T.TorusGeometry(r, t, 8, 48).rotateX(Math.PI / 2), c, x, y, 0);
  }
  function radial(n: number, build: (i: number) => void) {
    for (let i = 0; i < n; i++) {
      const start = parts.length;
      build(i);
      for (let j = start; j < parts.length; j++) parts[j]!.rotateY((i * Math.PI * 2) / n);
    }
  }
  function wing(x: number, z: number, w: number, d: number, cells = 0x284f91) {
    box(gold, x, 0, z, w, 0.009, d);
    for (const s of sides)
      for (let i = 0; i < 8; i++) {
        box(
          i % 2 ? cells : new T.Color(cells).multiplyScalar(0.75).getHex(),
          x + s * w * 0.247,
          0,
          z + ((i - 3.5) * d) / 8,
          w * 0.46,
          0.014,
          d * 0.119,
        );
      }
  }
  function moduleZ(z: number, r: number, length: number, y = 0) {
    tube(white, 0, y, z, r, length, 'z');
    for (const s of sides) {
      tube(steel, 0, y, z + s * length * 0.43, r * 1.045, 0.016, 'z');
      tube(dark, 0, y, z + s * length * 0.52, r * 0.72, 0.032, 'z');
    }
  }
  function dish(y: number, r: number, x = 0) {
    tube(steel, x, y - 0.17, 0, 0.033, 0.36);
    const section = Array.from(
      { length: 9 },
      (_, i) => new T.Vector2((r * i) / 8, r * 0.42 * (i / 8) ** 2),
    );
    put(new T.LatheGeometry(section, 32), white, x, y, 0);
    hoop(gold, r, 0.012, y + r * 0.42, x);
    tube(dark, x, y + r * 0.34, 0, 0.012, r * 0.7);
    tube(gold, x, y + r * 0.7, 0, 0.036, 0.05);
  }
  function wheel(r: number, y: number, n: number) {
    hoop(dark, r, 0.067, y);
    hoop(gold, r, 0.015, y + 0.065);
    radial(n, () => {
      box(steel, r / 2, y, 0, r, 0.034, 0.052);
      box(hull, r, y, 0, 0.16, 0.17, 0.23);
      box(glass, r + 0.081, y, 0, 0.006, 0.019, 0.18);
    });
  }

  if (id === 'dijiang-endfield') {
    // Exterior proportions from the O.M.V. basic data orthographic and orbital artwork.
    const armor = 0xb9bfc5, frame = 0x474b52, obsidian = 0x211c24, amber = 0xc68e49;
    const rod = (c: number, a: [number, number, number], b: [number, number, number], w: number, d = w) => {
      const from = new T.Vector3(...a), to = new T.Vector3(...b);
      const dir = to.clone().sub(from);
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), dir.clone().normalize());
      const mid = from.lerp(to, 0.5);
      put(new T.BoxGeometry(w, d, dir.length()).applyQuaternion(q), c, mid.x, mid.y, mid.z);
    };
    tube(frame, 0, 0, .42, .145, .81, 'z', .19);
    tube(armor, 0, 0, .92, .018, .36, 'z', .126);
    box(0xee432c, 0, 0, 1.105, .025, .024, .018);
    for (const [z, r] of [[.68, .17], [.2, .225]] as const) {
      put(new T.CylinderGeometry(r, r*.91, .195, 8).rotateX(Math.PI/2), frame, 0, 0, z);
      for (let j = 0; j < 4; j++) {
        const a = j * Math.PI / 2 + Math.PI / 4;
        for (let k = 0; k < 3; k++) {
          const g = new T.BoxGeometry(r*.71, r*.51, .047).rotateZ(a);
          put(g, k === 0 ? white : armor, Math.cos(a)*r, Math.sin(a)*r, z + (k-1)*.059);
        }
      }
    }
    rod(armor, [0,.13,.44], [0,.36,.41], .072, .112);
    box(armor, 0, .363, .41, .089, .014, .119);
    tube(frame, 0, .407, .41, .004, .08);
    for (const s of sides) {
      rod(armor, [0,s*.145,.19], [0,s*.075,-.94], .083, .038);
      for (let i=0; i<12; i++) {
        const z = .13-i*.093, y = s*(.141-i*.0057);
        rod(frame, [-.03,y,z], [.03,y-s*.008,z-.086], .011);
        if (i%2===0) box(0xff5940,.042,y,z,.014,.014,.018);
      }
    }
    for (const [z,r] of [[.01,.153],[-.27,.134],[-.55,.112],[-.79,.091]] as const) {
      put(new T.TorusGeometry(r,.009,6,40), frame, 0, 0, z);
      put(new T.TorusGeometry(r-.008,.004,6,40), amber, 0, 0, z+.007);
      for (const s of sides) rod(steel, [s*r,0,z], [0,s*r,z], .009);
    }
    for (let i=0; i<12; i++) {
      const r=.115-i*.008, z=.08-i*.095;
      const g=new T.CylinderGeometry(r*.87,r,.112,5).rotateX(Math.PI/2).rotateZ(i*.58);
      put(g, i%3===0 ? 0x4d352f : obsidian, Math.sin(i*6)*.014, Math.cos(i*6)*.014, z);
    }
    for (const x of [-.05,.05]) for (const y of [-.045,.045]) {
      rod(frame,[x,y,.13],[x*.4,y*.5,-.99],.006);
    }
  } else if (id === 'iss') {
    // NASA ISS Facts and Figures: 94 m truss, 109 m span, 73 m across opposed wings.
    for (const s of sides) {
      box(white, 0, s * 0.037, 0, 1.725, 0.014, 0.06);
      for (const x of [0.545, 0.855]) {
        tube(steel, s * x, 0, 0, 0.055, 0.13, 'x');
        for (const t of sides) wing(s * x, t * 0.352, 0.289, 0.636, 0x514571);
      }
      for (let j = 0; j < 3; j++) {
        const x = s * (0.214 + j * 0.061);
        box(steel, x, 0, -0.224, 0.059, 0.012, 0.45);
        for (let i = 0; i < 7; i++) box(white, x, 0, -0.064 - i * 0.059, 0.055, 0.016, 0.055);
      }
      tube(white, s * 0.107, -0.08, 0.21, 0.041, s > 0 ? 0.21 : 0.15, 'x');
      tube(steel, s * 0.056, -0.08, 0.21, 0.045, 0.022, 'x');
    }
    for (let i = 0; i < 30; i++)
      put(
        new T.BoxGeometry(0.012, 0.095, 0.012).rotateZ(i % 2 ? 0.66 : -0.66),
        steel,
        (i - 14.5) * 0.057,
        0,
        0,
      );
    for (const z of [-0.32, -0.16, 0, 0.16, 0.32]) moduleZ(z, z === 0 ? 0.061 : 0.044, 0.14, -0.08);
    tube(white, 0, -0.14, -0.14, 0.037, 0.16);
    dish(0.08, 0.064, 0.14);
  } else if (id === 'css') {
    moduleZ(0.24, 0.085, 0.34);
    moduleZ(0.51, 0.062, 0.18);
    put(new T.SphereGeometry(0.095, 16, 12), white, 0, 0, 0);
    tube(dark, 0, 0, -0.1, 0.047, 0.07, 'z');
    tube(steel, 0, 0.087, 0, 0.049, 0.075);
    for (const s of sides) {
      tube(white, s * 0.32, 0, 0, 0.079, 0.49, 'x');
      for (const x of [0.135, 0.4, 0.53]) tube(steel, s * x, 0, 0, 0.082, 0.021, 'x');
      tube(gold, s * 0.62, 0, 0, 0.051, 0.14, 'x');
      tube(dark, s * 0.71, 0, 0, 0.031, 0.11, 'x');
      for (const t of sides) {
        wing(s * 0.735, t * 0.51, 0.163, 0.97);
        wing(s * 0.573, t * 0.327, 0.118, 0.59);
      }
    }
  } else if (id === 'stranger-ow') {
    for (const s of sides) hoop(copper, 0.8, 0.064, s * 0.19);
    radial(32, (i) => {
      box(dark, 0.805, 0, 0, 0.09, 0.38, 0.16);
      box(i % 5 ? 0x77935d : 0x529ca7, 0.75, 0, 0, 0.028, 0.32, 0.15);
      if (!(i % 4)) box(gold, 0.89, 0, 0, 0.13, 0.52, 0.085);
    });
  } else if (id === 'sun-station-ow') {
    box(copper, 0, 0, 0, 1.45, 0.05, 0.11);
    for (const s of sides) {
      const r = s > 0 ? 0.34 : 0.24;
      tube(steel, 0.69 * s, 0, 0, r, 0.25, 'y', r * 0.71);
      hoop(gold, r, 0.034, 0.12, 0.69 * s);
      tube(dark, 0.69 * s, 0.18, 0, r * 0.45, 0.12);
      tube(glass, 0.69 * s, 0.25, 0, r * 0.29, 0.03);
    }
  } else if (id === 'sevastopol-alien') {
    box(dark, 0, 0.04, 0, 1.36, 0.14, 0.18);
    for (const x of [-0.62, 0, 0.62]) {
      const y = x ? 0 : 0.21;
      tube(steel, x, y, 0, 0.106, 1.55);
      for (let i = 0; i < 6; i++) {
        const h = y + 0.49 - i * 0.16;
        const r = [0.14, 0.22, 0.27, 0.23, 0.165, 0.145][i]!;
        tube(hull, x, h, 0, r, 0.132, 'y', r * 0.83);
        hoop(i % 2 ? gold : white, r, 0.009, h + 0.064, x);
      }
      tube(white, x, y + 0.82, 0, 0.018, 0.36);
    }
  } else if (spec.model === 'relay') {
    put(new T.SphereGeometry(0.215, 24, 16), glass, -0.48, 0, 0);
    for (const s of sides) {
      put(new T.TorusGeometry(0.3, 0.041, 8, 40).rotateY(s * 0.6), steel, -0.48, 0, 0);
      for (let j = 0; j < 9; j++) {
        const x = -0.62 + j * 0.19,
          y = s * (0.31 - j * 0.016);
        box(j % 2 ? steel : dark, x, y, 0, 0.195, 0.18 - j * 0.016, 0.21 - j * 0.017);
        box(glass, x, y, 0.11 - j * 0.0085, 0.16, 0.016, 0.012);
      }
    }
  } else if (spec.model === 'satellite') {
    tube(hull, 0, 0, 0, 0.32, 1.12);
    for (const s of sides) {
      tube(dark, 0, s * 0.65, 0, s > 0 ? 0.09 : 0.32, 0.2, 'y', s > 0 ? 0.32 : 0.09);
      hoop(steel, 0.32, 0.014, s * 0.45);
    }
    radial(6, () => box(dark, 0.32, 0, 0, 0.03, 0.81, 0.075));
  } else if (spec.model === 'cannon') {
    for (const y of [-0.52, 0, 0.52]) hoop(gold, 0.38, 0.044, y);
    radial(3, () => {
      box(copper, 0.38, 0, 0, 0.061, 1.65, 0.09);
      tube(steel, 0.38, -0.43, 0, 0.165, 0.38);
      hoop(glass, 0.166, 0.013, -0.42, 0.38);
    });
  } else if (spec.model === 'dish') {
    box(copper, 0, -0.1, 0, 0.48, 0.39, 0.38);
    if (id === 'skyshutter-ow') {
      tube(dark, 0, 0.17, 0, 0.16, 0.24);
      tube(glass, 0, 0.3, 0, 0.132, 0.04);
      hoop(gold, 0.15, 0.018, 0.31);
    } else dish(0.21, 0.42);
    for (const s of sides) wing(s * 0.55, 0, 0.64, 0.44);
  } else if (spec.model === 'torus' || spec.model === 'spindle') {
    const tall = spec.model === 'spindle';
    tube(steel, 0, 0, 0, 0.135, tall ? 1.94 : 0.77);
    const n = id === 'white-hole-station-ow' ? 3 : id === 'eye-signal-blocker-ow' ? 5 : 8;
    wheel(tall ? 0.49 : 0.8, 0, n);
    if (tall) wheel(id === 'everus-harbor' ? 0.63 : 0.32, 0.53, 6);
    if (id === 'the-eye') dish(0.41, 0.34);
    if (id === 'eye-signal-blocker-ow') radial(5, () => box(gold, 0.8, 0.29, 0, 0.046, 0.55, 0.09));
    if (spec.dish) dish(0.48, 0.24);
    if (spec.panels) radial(spec.panels, () => wing(tall ? 0.69 : 0.99, 0, 0.31, 0.38));
  } else {
    const yard = spec.model === 'shipyard';
    const block = spec.model === 'box';
    const bays = yard ? 5 : block ? 3 : 4;
    box(steel, 0, 0, 0, 1.95, 0.12, 0.15);
    for (let i = 0; i < bays; i++) {
      const x = ((i - (bays - 1) / 2) * 1.65) / bays;
      const h = block ? 0.53 - 0.12 * (i % 2) : 0.21;
      box(hull, x, 0, 0, 1.47 / bays, h, block ? 0.57 : 0.31);
      box(gold, x, h / 2, 0, 0.063, 0.02, block ? 0.57 : 0.31);
      for (const s of sides) {
        if (yard) box(white, x, 0.21, s * 0.37, 0.065, 0.51, 0.076);
        tube(dark, x, 0, s * 0.21, 0.084, 0.36, 'z');
        tube(steel, x, 0, s * 0.39, 0.104, 0.042, 'z');
      }
    }
    for (const s of sides)
      for (let i = 0; i < spec.panels / 2; i++) wing(s * (0.86 - i * 0.36), s * 0.466, 0.257, 0.86);
    if (id === 'ruin-station') dish(0.47, 0.19, -0.55);
    if (id === 'ins-reilly') wheel(0.45, 0, 4);
    if (id === 'victory-station-sw') tube(steel, 0, 0.34, 0, 0.165, 0.36, 'y', 0.29);
  }
  // Bake paint and transforms together so the whole station rotates as one mesh.
  const geometry = mergeGeometries(parts);
  geometry.center();
  computeSafeBoundingSphere(geometry, `station:${id}`);
  const size = 1 / geometry.boundingSphere!.radius;
  geometry.scale(size, size, size);
  const mesh = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.28,
      roughness: 0.58,
      side: T.DoubleSide,
    }),
  );
  mesh.name = id;
  return mesh;
}
