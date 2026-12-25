import * as THREE from 'three';
import { AlgorithmId, ALGORITHM_META } from './types';

function makeContactShadowMesh(shadowTex: THREE.CanvasTexture, radius = 0.42): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

export interface ExplorerRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  cape: THREE.Mesh;
  lanternFlame: THREE.Mesh;
}

/**
 * Composite 11-part voxel explorer grounded at bottom-center (y = 0),
 * carrying a warm glowing brass lantern.
 */
export function createExplorerModel(shadowTex: THREE.CanvasTexture): ExplorerRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  group.add(makeContactShadowMesh(shadowTex, 0.36));

  const bootMat = new THREE.MeshStandardMaterial({ color: 0x261d18, roughness: 0.85, metalness: 0.05 });
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0x254b6e, roughness: 0.72, metalness: 0.08 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: 0x3b2c4f, roughness: 0.88, metalness: 0.04 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6c3a5, roughness: 0.65, metalness: 0.02 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75, metalness: 0.05 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a348, roughness: 0.28, metalness: 0.82 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.78, metalness: 0.08 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffd56a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // Legs
  const legGeo = new THREE.BoxGeometry(0.14, 0.28, 0.14);
  const leftLeg = new THREE.Mesh(legGeo, bootMat);
  leftLeg.position.set(-0.09, 0.14, 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, bootMat);
  rightLeg.position.set(0.09, 0.14, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  // Torso tunic
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.2), tunicMat);
  torso.position.set(0, 0.44, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Belt & brass buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.22), leatherMat);
  belt.position.set(0, 0.32, 0);
  bodyGroup.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.24), brassMat);
  buckle.position.set(0, 0.32, 0.01);
  bodyGroup.add(buckle);

  // Scarf accent
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.24), scarfMat);
  scarf.position.set(0, 0.62, 0);
  bodyGroup.add(scarf);

  // Explorer backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.14), leatherMat);
  pack.position.set(0, 0.46, -0.16);
  pack.castShadow = true;
  bodyGroup.add(pack);

  // Flowing cloak
  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.06), cloakMat);
  cape.position.set(0, 0.38, -0.13);
  cape.rotation.x = 0.14;
  cape.castShadow = true;
  bodyGroup.add(cape);

  // Head + hood
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.26), skinMat);
  head.position.set(0, 0.78, 0);
  head.castShadow = true;
  bodyGroup.add(head);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.18, 0.32), cloakMat);
  hood.position.set(0, 0.86, -0.02);
  hood.castShadow = true;
  bodyGroup.add(hood);

  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.38), cloakMat);
  brim.position.set(0, 0.83, 0.02);
  bodyGroup.add(brim);

  // Left arm
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.22, 0.56, 0);
  const leftArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.11), tunicMat);
  leftArmMesh.position.y = -0.11;
  leftArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);
  bodyGroup.add(leftArm);

  // Right arm holding glowing lantern
  const rightArm = new THREE.Group();
  rightArm.position.set(0.22, 0.56, 0);
  const rightArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.11), tunicMat);
  rightArmMesh.position.set(0, -0.08, 0.08);
  rightArmMesh.rotation.x = -0.65;
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);

  const lanternCap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.12), brassMat);
  lanternCap.position.set(0, -0.09, 0.26);
  rightArm.add(lanternCap);

  const lanternFlame = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.09), flameMat);
  lanternFlame.position.set(0, -0.17, 0.26);
  rightArm.add(lanternFlame);

  const lanternBase = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, 0.13), brassMat);
  lanternBase.position.set(0, -0.24, 0.26);
  rightArm.add(lanternBase);

  bodyGroup.add(rightArm);

  return {
    group,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    cape,
    lanternFlame,
  };
}

export interface GhostRig {
  group: THREE.Group;
  floatGroup: THREE.Group;
  accentGroup: THREE.Group;
  id: AlgorithmId;
}

/**
 * Distinct composite voxel ghosts communicating each algorithm's personality:
 * - Red BFS Wraith: aggressive horned crown, sweeping angular shroud
 * - Orange Dijkstra Sentinel: floating golden halo ring, broad armored mantle
 * - Purple A* Mystic: tall mystic spire crown, orbiting rune shards
 */
export function createGhostModel(
  id: AlgorithmId,
  shadowTex: THREE.CanvasTexture,
): GhostRig {
  const meta = ALGORITHM_META[id];
  const group = new THREE.Group();
  const floatGroup = new THREE.Group();
  const accentGroup = new THREE.Group();
  group.add(floatGroup);
  floatGroup.add(accentGroup);
  group.add(makeContactShadowMesh(shadowTex, 0.42));

  const mainMat = new THREE.MeshStandardMaterial({
    color: meta.hex,
    emissive: meta.hex,
    emissiveIntensity: 0.42,
    roughness: 0.35,
    metalness: 0.15,
    transparent: true,
    opacity: 0.92,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: id === 'bfs' ? 0x5c1111 : id === 'dijkstra' ? 0x6b2f0b : 0x35145a,
    emissive: meta.hex,
    emissiveIntensity: 0.18,
    roughness: 0.5,
    metalness: 0.35,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff5db,
    emissiveIntensity: 2.0,
    roughness: 0.1,
  });

  // Core spectral torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.36), mainMat);
  torso.position.y = 0.62;
  torso.castShadow = true;
  floatGroup.add(torso);

  // Lower jagged spectral tail wisps (4 staggered blocks)
  const wispGeo = new THREE.BoxGeometry(0.14, 0.24, 0.14);
  const wispOffsets = [
    [-0.14, 0.29, 0.08],
    [0.14, 0.32, 0.08],
    [-0.12, 0.25, -0.1],
    [0.12, 0.27, -0.1],
  ];
  for (const [wx, wy, wz] of wispOffsets) {
    const wisp = new THREE.Mesh(wispGeo, mainMat);
    wisp.position.set(wx, wy, wz);
    floatGroup.add(wisp);
  }

  // Head cube
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.34), mainMat);
  head.position.y = 0.98;
  head.castShadow = true;
  floatGroup.add(head);

  // Glowing expressive eyes
  const eyeGeo = id === 'bfs'
    ? new THREE.BoxGeometry(0.09, 0.05, 0.04)
    : id === 'dijkstra'
      ? new THREE.BoxGeometry(0.08, 0.09, 0.04)
      : new THREE.BoxGeometry(0.07, 0.07, 0.04);

  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.09, 1.0, 0.17);
  if (id === 'bfs') leftEye.rotation.z = -0.25;
  if (id === 'astar') leftEye.rotation.z = Math.PI / 4;
  floatGroup.add(leftEye);

  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.09, 1.0, 0.17);
  if (id === 'bfs') rightEye.rotation.z = 0.25;
  if (id === 'astar') rightEye.rotation.z = Math.PI / 4;
  floatGroup.add(rightEye);

  // Personality-specific silhouette parts
  if (id === 'bfs') {
    // Fierce horned wraith
    const hornGeo = new THREE.ConeGeometry(0.07, 0.26, 4);
    const leftHorn = new THREE.Mesh(hornGeo, darkTrimMat);
    leftHorn.position.set(-0.18, 1.2, 0);
    leftHorn.rotation.z = 0.35;
    floatGroup.add(leftHorn);

    const rightHorn = new THREE.Mesh(hornGeo, darkTrimMat);
    rightHorn.position.set(0.18, 1.2, 0);
    rightHorn.rotation.z = -0.35;
    floatGroup.add(rightHorn);

    // Jagged shoulder blades
    const spikeGeo = new THREE.BoxGeometry(0.16, 0.14, 0.28);
    const ls = new THREE.Mesh(spikeGeo, darkTrimMat);
    ls.position.set(-0.28, 0.78, 0);
    ls.rotation.z = 0.3;
    floatGroup.add(ls);
    const rs = new THREE.Mesh(spikeGeo, darkTrimMat);
    rs.position.set(0.28, 0.78, 0);
    rs.rotation.z = -0.3;
    floatGroup.add(rs);
  } else if (id === 'dijkstra') {
    // Armored Sentinel with floating golden lantern halo
    const mantle = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.42), darkTrimMat);
    mantle.position.y = 0.8;
    floatGroup.add(mantle);

    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xfcd34d,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.85,
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.032, 6, 16), haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.26;
    accentGroup.add(halo);

    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), haloMat);
    chestCore.position.set(0, 0.62, 0.2);
    floatGroup.add(chestCore);
  } else {
    // Purple A* Mystic with crowned spire & orbiting heuristic shards
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.28, 4), darkTrimMat);
    crown.position.y = 1.28;
    crown.rotation.y = Math.PI / 4;
    floatGroup.add(crown);

    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xe9d5ff,
      emissive: 0xc084fc,
      emissiveIntensity: 1.7,
      roughness: 0.2,
      metalness: 0.3,
    });
    const shardGeo = new THREE.OctahedronGeometry(0.075, 0);
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2;
      const shard = new THREE.Mesh(shardGeo, shardMat);
      shard.position.set(Math.cos(angle) * 0.42, 0.82, Math.sin(angle) * 0.42);
      accentGroup.add(shard);
    }
  }

  return { group, floatGroup, accentGroup, id };
}

export interface CrystalRig {
  group: THREE.Group;
  gemGroup: THREE.Group;
  orbitGroup: THREE.Group;
  coreMat: THREE.MeshStandardMaterial;
  collected: boolean;
  collectTimer: number;
}

/** Multi-part glowing collectible crystal perched on a small rune pedestal. */
export function createCrystalModel(shadowTex: THREE.CanvasTexture): CrystalRig {
  const group = new THREE.Group();
  group.add(makeContactShadowMesh(shadowTex, 0.34));

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x384359, roughness: 0.88, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x5c7296, roughness: 0.42, metalness: 0.55 });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.5,
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.94,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xe9d5ff,
    emissive: 0xc084fc,
    emissiveIntensity: 1.9,
    roughness: 0.1,
    metalness: 0.15,
  });

  // Pedestal base
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.46), stoneMat);
  base.position.y = 0.05;
  base.receiveShadow = true;
  group.add(base);

  const ring = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.32), rimMat);
  ring.position.y = 0.125;
  group.add(ring);

  // Floating faceted crystal assembly
  const gemGroup = new THREE.Group();
  gemGroup.position.y = 0.58;
  group.add(gemGroup);

  const spire = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), coreMat);
  spire.scale.set(0.78, 1.55, 0.78);
  spire.castShadow = true;
  gemGroup.add(spire);

  const sideA = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), innerMat);
  sideA.scale.set(0.7, 1.5, 0.7);
  sideA.position.set(0.16, -0.06, 0.06);
  sideA.rotation.z = -0.35;
  gemGroup.add(sideA);

  const sideB = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), innerMat);
  sideB.scale.set(0.7, 1.4, 0.7);
  sideB.position.set(-0.15, -0.1, -0.05);
  sideB.rotation.z = 0.42;
  gemGroup.add(sideB);

  const orbitGroup = new THREE.Group();
  gemGroup.add(orbitGroup);
  const microGeo = new THREE.OctahedronGeometry(0.05, 0);
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(microGeo, innerMat);
    m.position.set(i === 0 ? 0.34 : -0.34, i === 0 ? 0.12 : -0.12, 0);
    orbitGroup.add(m);
  }

  return {
    group,
    gemGroup,
    orbitGroup,
    coreMat,
    collected: false,
    collectTimer: 0,
  };
}

export interface ExitPortalRig {
  group: THREE.Group;
  portalMat: THREE.MeshStandardMaterial;
  barsGroup: THREE.Group;
  light: THREE.PointLight;
  setUnlocked: (unlocked: boolean) => void;
}

/** Gothic voxel exit archway that visually shifts from sealed iron bars to a glowing golden-teal beacon. */
export function createExitPortalModel(isSoftwareGl: boolean): ExitPortalRig {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b4863, roughness: 0.88, metalness: 0.08 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x6b7c9c, roughness: 0.45, metalness: 0.45 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e2536, roughness: 0.38, metalness: 0.85 });
  const portalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0x334155,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.4,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });

  // Raised stone dais
  const dais = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.98), stoneMat);
  dais.position.y = 0.06;
  dais.receiveShadow = true;
  group.add(dais);

  // Twin gothic pillars
  const pillarGeo = new THREE.BoxGeometry(0.24, 1.38, 0.32);
  const leftPillar = new THREE.Mesh(pillarGeo, stoneMat);
  leftPillar.position.set(-0.36, 0.75, 0);
  leftPillar.castShadow = !isSoftwareGl;
  group.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, stoneMat);
  rightPillar.position.set(0.36, 0.75, 0);
  rightPillar.castShadow = !isSoftwareGl;
  group.add(rightPillar);

  // Lintel + keystone
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 0.38), trimMat);
  lintel.position.set(0, 1.5, 0);
  lintel.castShadow = !isSoftwareGl;
  group.add(lintel);

  const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.42), trimMat);
  keystone.position.set(0, 1.56, 0);
  group.add(keystone);

  // Portal energy pane
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 1.28), portalMat);
  pane.position.set(0, 0.76, 0);
  group.add(pane);

  // Iron seal bars (retract upward when unlocked)
  const barsGroup = new THREE.Group();
  for (const bx of [-0.14, 0, 0.14]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.26, 0.05), ironMat);
    bar.position.set(bx, 0.75, 0.02);
    barsGroup.add(bar);
  }
  const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.045, 0.06), ironMat);
  crossBar.position.set(0, 0.68, 0.02);
  barsGroup.add(crossBar);
  group.add(barsGroup);

  const light = new THREE.PointLight(0x64748b, 1.2, 6, 1.6);
  light.position.set(0, 1.0, 0.35);
  group.add(light);

  const setUnlocked = (unlocked: boolean) => {
    if (unlocked) {
      portalMat.color.setHex(0x5eead4);
      portalMat.emissive.setHex(0xf59e0b);
      portalMat.emissiveIntensity = 1.6;
      portalMat.opacity = 0.85;
      light.color.setHex(0xfbbf24);
      light.intensity = 4.2;
      barsGroup.visible = false;
    } else {
      portalMat.color.setHex(0x1e293b);
      portalMat.emissive.setHex(0x334155);
      portalMat.emissiveIntensity = 0.35;
      portalMat.opacity = 0.72;
      light.color.setHex(0x64748b);
      light.intensity = 1.0;
      barsGroup.visible = true;
    }
  };

  return { group, portalMat, barsGroup, light, setUnlocked };
}

/** Small voxel torch sconce mounted on walls for warm amber lighting contrast. */
export function createTorchSconce(): { group: THREE.Group; flame: THREE.Mesh } {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.9, metalness: 0.05 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262d3d, roughness: 0.4, metalness: 0.8 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.8,
    roughness: 0.15,
  });

  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.1), ironMat);
  group.add(bracket);

  const stick = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), woodMat);
  stick.position.set(0, 0.1, 0.06);
  stick.rotation.x = 0.28;
  group.add(stick);

  const flame = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.11), flameMat);
  flame.position.set(0, 0.28, 0.1);
  group.add(flame);

  return { group, flame };
}
