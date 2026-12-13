import * as T from 'three';

// Original equirectangular artwork. Fields are sampled on the unit sphere to join at the meridian.
export function talosSurface(id: string) {
  const giant = id === 'talos-giant-endfield';
  const life = id === 'talos-ii-endfield';
  const broken = id === 'talos-v-endfield';
  const w = giant || life ? 1024 : 512, h = w / 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(w, h);
  let seed = 83;
  for (const c of id) seed = Math.imul(seed, 31) + c.charCodeAt(0);
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const grid = Float32Array.from({ length: 65536 }, () => rand() - .5);
  function noise(x: number, y: number, z: number) {
    let v = 0;
    for (let f = 3, a = 1; f < 400; f *= 2, a *= .55) {
      const u = (x + z * .63) * f + 900, t = (y - z * .49) * f + 900;
      const i = Math.floor(u), j = Math.floor(t), p = u-i, q = t-j;
      const k = i + 251*j;
      v += a * ((1-q)*((1-p)*grid[k&65535]! + p*grid[(k+1)&65535]!) + q*((1-p)*grid[(k+251)&65535]! + p*grid[(k+252)&65535]!));
      [x,y,z] = [z,x,y];
    }
    return v;
  }
  for (let j = 0; j < h; j++) {
    const lat = Math.PI*(.5-j/(h-1)), y = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const lon = Math.PI*2*i/(w-1), x = Math.cos(lat)*Math.cos(lon), z = Math.cos(lat)*Math.sin(lon);
      const n = noise(x,y,z), m = noise(z+3,x,y*1.8);
      let rgb: number[];
      if (giant) {
        const b = y + .083*n + .053*Math.sin(x*7+z*3);
        const l = 21*Math.sin(b*23) + 8*Math.sin(b*102) + m*31;
        const rose = Math.exp(-((y+.32)**2*24+(z+.28)**2*7))*Math.max(0,x);
        rgb = [192+l+rose*32, 209+l-rose*9, 222+l*.82+rose*11];
      } else if (life) {
        rgb = n < .15 ? [21,56,88] : n < .19 ? [37,92,111] : m > .16 ? [116,113,100] : [63,89,83];
        const polarAngle = lon + 12*(1-y) + n*.6;
        const cloud = T.MathUtils.clamp((noise(x*2+z*y,z*2,y*5)+.06)*2,0,.91);
        const storm = y > .58 ? Math.exp(-(((y-.86)*5)**2))*(.33+.3*Math.cos(polarAngle*3)) : 0;
        const cloudCover = T.MathUtils.clamp(cloud+storm,0,.97);
        rgb = rgb.map(c => T.MathUtils.lerp(c + m*38, 242, cloudCover));
        const aurora = y > .66 ? Math.exp(-(((y-.78-.08*Math.sin(lon*3)-.06*n)*35)**2)) : 0;
        rgb[0]! += 53*aurora;
        rgb[1]! += 16*aurora;
        rgb[2]! += 85*aurora;
      } else {
        const l = 128+n*98+m*46;
        rgb = broken ? [l*1.12,l*.87,l*.8] : id.includes('1-') ? [l,l*.84,l*.73] : [l*.87,l,l*1.09];
        if (broken && Math.abs(x+.21*n+.05*m)<.035) rgb = [41,28,40];
      }
      image.data.set([...rgb,255], (j*w+i)*4);
    }
  }
  ctx.putImageData(image,0,0);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.name = id;
  return texture;
}

export function talosDetails(id: string, sphere: T.Mesh) {
  if (id === 'talos-giant-endfield') {
    for (const [a,b,opacity] of [[1.22,1.4,.25],[1.41,1.78,.65],[1.82,1.94,.51],[1.96,2.05,.19]] as const) {
      const ring = new T.Mesh(new T.RingGeometry(a,b,160), new T.MeshBasicMaterial({color:0xc5e2ef,transparent:true,opacity,side:T.DoubleSide,depthWrite:false}));
      ring.rotation.x = -Math.PI/2;
      sphere.add(ring);
    }
  } else if (id === 'talos-v-endfield') {
    const chips = new T.InstancedMesh(new T.DodecahedronGeometry(1), new T.MeshStandardMaterial({color:0xb09485}), 54);
    const part = new T.Object3D();
    for (let i=0; i<chips.count; i++) {
      const a=i*2.4, r=1.06+.24*Math.sin(i*4)**2;
      part.position.set(.11*Math.sin(i),r*Math.cos(a),r*Math.sin(a));
      part.scale.setScalar(.012+.061*Math.cos(i*5)**6);
      part.rotation.set(a,0,i);
      part.updateMatrix();
      chips.setMatrixAt(i,part.matrix);
    }
    sphere.add(chips);
  }
}
