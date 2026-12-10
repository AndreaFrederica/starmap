import * as THREE from 'three';

export const aberrationGlsl = /* glsl */ `
  uniform float uAberrationBeta;

  // The cockpit looks along the velocity vector (view-space -Z).
  vec3 aberrateRay(vec3 ray, float beta, out float doppler) {
    float distance = length(ray);
    doppler = 1.0;
    if (beta == 0.0 || distance == 0.0) return ray;

    vec3 n = ray / distance;
    float cosine = -n.z;
    float deficit = 1.0 - abs(beta);
    // Compute 1 ± cos from the transverse component near the pole to avoid
    // losing the angular separation between rays at extreme speeds.
    float along = sign(beta) * cosine;
    float onePlusAlong = along < 0.0 ? dot(n.xy, n.xy) / (1.0 - along) : 1.0 + along;
    float denominator = deficit + abs(beta) * onePlusAlong;
    doppler = denominator * inversesqrt(deficit * (1.0 + abs(beta)));
    return distance * vec3(n.xy / doppler, -sign(beta) * (onePlusAlong - deficit) / denominator);
  }
`;

export const dopplerColorGlsl = /* glsl */ `
  vec3 dopplerColor(vec3 color, float doppler) {
    float shift = log(max(0.0001, doppler));
    vec3 tint = shift > 0.0 ? vec3(0.58, 0.86, 1.0) : vec3(1.0, 0.25, 0.08);
    return mix(color, tint * max(color.r, max(color.g, color.b)), min(abs(shift) * 0.45, 0.85))
      * clamp(pow(doppler, 0.3), 0.25, 3.0);
  }
`;

export class CockpitAberration {
  readonly beta = { value: 0 };

  /** Change the observed direction, preserving the radial distance used by the map. */
  observe(position: THREE.Vector3, camera: THREE.Camera): void {
    const beta = this.beta.value;
    if (beta === 0) return;
    position.applyMatrix4(camera.matrixWorldInverse);
    const distance = position.length();
    if (distance > 0) {
      const cosine = -position.z / distance;
      const denominator = 1 + beta * cosine;
      const transverse = Math.sqrt((1 - beta) * (1 + beta)) / denominator;
      position.set(
        position.x * transverse,
        position.y * transverse,
        -distance * (cosine + beta) / denominator,
      );
    }
    position.applyMatrix4(camera.matrixWorld);
  }

  /** Attach to ordinary Three.js meshes, sprites, points and lines, and to atmospheric rims. */
  attach(root: THREE.Object3D): void {
    root.traverse((object) => {
      if (!('material' in object)) return;
      // Three.js tests the unwarped bounding volume before the vertex shader runs.
      // The map already handles the visibility and LOD of these layers.
      object.frustumCulled = false;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!(material instanceof THREE.Material)) continue;
        if (material instanceof THREE.ShaderMaterial) {
          // The atmospheric Fresnel shader keeps its original lighting and warps its projection.
          material.uniforms.uAberrationBeta = this.beta;
          material.vertexShader = aberrationGlsl + 'varying float vDoppler;\n' +
            material.vertexShader.replace('gl_Position = projectionMatrix * mvPos;', `
              mvPos.xyz = aberrateRay(mvPos.xyz, uAberrationBeta, vDoppler);
              gl_Position = projectionMatrix * mvPos;
            `);
          material.fragmentShader = dopplerColorGlsl + 'varying float vDoppler;\n' +
            material.fragmentShader.replace('vec4(uColor, glow)', 'vec4(dopplerColor(uColor, vDoppler), glow)');
          continue;
        }
        material.onBeforeCompile = (shader) => {
          shader.uniforms.uAberrationBeta = this.beta;
          shader.vertexShader = aberrationGlsl + 'varying float vDoppler;\n' + shader.vertexShader
            .replace('#include <project_vertex>', THREE.ShaderChunk.project_vertex)
            .replace('gl_Position = projectionMatrix * mvPosition;', `
              vec3 apparentPosition = aberrateRay(mvPosition.xyz, uAberrationBeta, vDoppler);
              gl_Position = projectionMatrix * vec4(apparentPosition, mvPosition.w);
            `);
          shader.fragmentShader = dopplerColorGlsl + 'varying float vDoppler;\n' + shader.fragmentShader
            .replace('#include <opaque_fragment>', `
              outgoingLight = dopplerColor(outgoingLight, vDoppler);
              #include <opaque_fragment>
            `);
        };
      }
    });
  }

  /** Sample the original sky in the inverse-aberrated direction for each pixel. */
  attachSky(material: THREE.MeshBasicMaterial): void {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uAberrationBeta = this.beta;
      shader.vertexShader = 'varying vec3 vSkyRay;\nvarying mat3 vSkyBasis;\n' + shader.vertexShader
        .replace('#include <project_vertex>', `
          #include <project_vertex>
          vSkyRay = mvPosition.xyz;
          vSkyBasis = mat3(modelViewMatrix);
        `);
      shader.fragmentShader = aberrationGlsl + dopplerColorGlsl +
        'varying vec3 vSkyRay;\nvarying mat3 vSkyBasis;\n' + shader.fragmentShader
        .replace('#include <map_fragment>', `
          #ifdef USE_MAP
            vec2 skyUv = vMapUv;
            float inverseDoppler = 1.0;
            if (uAberrationBeta > 0.0) {
              vec3 ray = aberrateRay(vSkyRay, -uAberrationBeta, inverseDoppler);
              vec3 n = normalize(transpose(vSkyBasis) * ray);
              skyUv = vec2(fract(atan(n.z, -n.x) / (2.0 * PI)), 1.0 - acos(clamp(n.y, -1.0, 1.0)) / PI);
            }
            vec4 sky = texture2D(map, skyUv);
            diffuseColor *= vec4(dopplerColor(sky.rgb, 1.0 / inverseDoppler), sky.a);
          #endif
        `);
    };
  }
}
