import * as THREE from 'three';

export interface CycloramaOptions {
  width?: number;
  depth?: number;
  floorFront?: number;
  radius?: number;
  wallHeight?: number;
  color?: THREE.ColorRepresentation;
}

/**
 * Builds a studio cyclorama (infinity wall) as a single seamless mesh.
 * Profile path: floor → quarter-circle curve → vertical back wall,
 * extruded along X for the given width.
 */
export function createCyclorama(options: CycloramaOptions = {}): THREE.Group {
  const {
    width = 8,
    depth = 5,
    floorFront = 4,
    radius = 4,
    wallHeight = 6,
    color = 0xf5f5f0,
  } = options;

  const group = new THREE.Group();
  const hw = width / 2;
  const curveSegments = 64;

  // --- Build a 2-D profile in the YZ plane ---
  // Each point: { y, z }
  //   floor:     y = 0 from z = 0  → z = -depth
  //   curve:     quarter-circle center at (radius, -depth)
  //   back wall: z = -depth - radius from y = radius → y = radius + wallHeight

  const profile: { y: number; z: number }[] = [];

  // Floor front edge (extends toward the camera)
  profile.push({ y: 0, z: floorFront });
  // Floor back edge (where curve begins)
  profile.push({ y: 0, z: -depth });

  // Quarter-circle curve (skip i=0, that's the floor back edge we already added)
  for (let i = 1; i <= curveSegments; i++) {
    const angle = (i / curveSegments) * (Math.PI / 2);
    profile.push({
      y: radius * (1 - Math.cos(angle)),
      z: -depth - radius * Math.sin(angle),
    });
  }

  // Back wall top edge
  profile.push({ y: radius + wallHeight, z: -depth - radius });

  // --- Build the BufferGeometry (extrude profile along X) ---

  const vertCount = profile.length * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  // Path lengths for UV-v coordinate
  let totalLen = 0;
  const cumLen = [0];
  for (let i = 1; i < profile.length; i++) {
    const dy = profile[i].y - profile[i - 1].y;
    const dz = profile[i].z - profile[i - 1].z;
    totalLen += Math.sqrt(dy * dy + dz * dz);
    cumLen.push(totalLen);
  }

  for (let i = 0; i < profile.length; i++) {
    const { y, z } = profile[i];
    const v = cumLen[i] / totalLen;

    // Left vertex
    const li = i * 2;
    positions[li * 3] = -hw;
    positions[li * 3 + 1] = y;
    positions[li * 3 + 2] = z;
    uvs[li * 2] = 0;
    uvs[li * 2 + 1] = v;

    // Right vertex
    const ri = li + 1;
    positions[ri * 3] = hw;
    positions[ri * 3 + 1] = y;
    positions[ri * 3 + 2] = z;
    uvs[ri * 2] = 1;
    uvs[ri * 2 + 1] = v;
  }

  const indices: number[] = [];
  for (let i = 0; i < profile.length - 1; i++) {
    const a = i * 2;       // left current
    const b = i * 2 + 1;   // right current
    const c = (i + 1) * 2; // left next
    const d = c + 1;        // right next
    indices.push(a, b, c);
    indices.push(b, d, c);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.95,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  group.add(mesh);

  return group;
}
