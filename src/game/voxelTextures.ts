import * as THREE from 'three';

export interface VoxelTextureSet {
  ground: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  mud: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  wall: THREE.CanvasTexture;
  wallTop: THREE.CanvasTexture;
  pineNeedles: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  particleGlow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeSeeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  nearest = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (nearest) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function drawPixelGrid(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, rng: () => number) => void,
  seed: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, makeSeeded(seed));
  return canvas;
}

/** Generate all procedural pixel-voxel PBR color maps and helper sprites with zero external 404s. */
export function createVoxelTextures(maxAnisotropy: number): VoxelTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // Normal Ground ('.') — mossy moonlit earth with subtle slate pebbles
  const ground = configureTexture(
    drawPixelGrid(
      16,
      (ctx, rng) => {
        const palette = ['#2f4739', '#354f3f', '#2a3f33', '#3b5644', '#2c4138'];
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
            ctx.fillRect(x, y, 1, 1);
            if (rng() < 0.08) {
              ctx.fillStyle = '#485b52';
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }
        // Subtle bevel seam
        ctx.fillStyle = 'rgba(0,0,0,0.16)';
        ctx.fillRect(0, 0, 16, 1);
        ctx.fillRect(0, 0, 1, 16);
      },
      101,
    ),
    aniso,
  );

  // Thick Grass ('h') — deeper emerald/teal-sage voxel tufts
  const grass = configureTexture(
    drawPixelGrid(
      16,
      (ctx, rng) => {
        const palette = ['#1f5942', '#26684d', '#2f7a59', '#1b4b38', '#388a64'];
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
            ctx.fillRect(x, y, 1, 1);
          }
        }
        for (let i = 0; i < 18; i++) {
          const bx = Math.floor(rng() * 15);
          const by = Math.floor(rng() * 14);
          ctx.fillStyle = rng() < 0.5 ? '#4ca374' : '#163f2f';
          ctx.fillRect(bx, by, 1, 2);
        }
      },
      202,
    ),
    aniso,
  );

  // Mud Bog ('b') — rich dark wet umber with glistening puddles
  const mud = configureTexture(
    drawPixelGrid(
      16,
      (ctx, rng) => {
        const palette = ['#4d3626', '#422d1f', '#5a3f2d', '#3a261a', '#634733'];
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
            ctx.fillRect(x, y, 1, 1);
          }
        }
        // Mud puddles
        ctx.fillStyle = '#2d1e14';
        ctx.fillRect(3, 4, 4, 3);
        ctx.fillRect(9, 10, 5, 3);
        ctx.fillStyle = '#705844';
        ctx.fillRect(4, 4, 2, 1);
        ctx.fillRect(10, 10, 2, 1);
      },
      303,
    ),
    aniso,
  );

  // Haunted Water ('~') — moonlit cerulean & deep cyan ripple pixels
  const water = configureTexture(
    drawPixelGrid(
      16,
      (ctx, rng) => {
        const palette = ['#195370', '#1e6282', '#257499', '#14455e', '#2d84ab'];
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
            ctx.fillRect(x, y, 1, 1);
          }
        }
        ctx.fillStyle = '#6ec6e8';
        ctx.fillRect(2, 3, 4, 1);
        ctx.fillRect(9, 7, 5, 1);
        ctx.fillRect(4, 12, 4, 1);
        ctx.fillStyle = '#9fe2f7';
        ctx.fillRect(3, 3, 1, 1);
        ctx.fillRect(11, 7, 1, 1);
      },
      404,
    ),
    aniso,
  );

  // Castle Wall ('#') — gothic indigo-slate cobblestone bricks with moss seams
  const wall = configureTexture(
    drawPixelGrid(
      16,
      (ctx, rng) => {
        ctx.fillStyle = '#1b2233'; // mortar
        ctx.fillRect(0, 0, 16, 16);

        const bricks = ['#354059', '#3e4b68', '#2f384e', '#455474', '#394662'];
        for (let row = 0; row < 4; row++) {
          const y = row * 4;
          const offset = (row % 2) * 4;
          for (let col = -1; col < 3; col++) {
            const x = col * 8 + offset;
            ctx.fillStyle = bricks[Math.floor(rng() * bricks.length)];
            ctx.fillRect(x + 1, y + 1, 7, 3);
            // Highlight top edge
            ctx.fillStyle = 'rgba(180,200,240,0.16)';
            ctx.fillRect(x + 1, y + 1, 7, 1);
            // Subtle shadow lower edge
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(x + 1, y + 3, 7, 1);
          }
        }
        // Creeping moss touches
        for (let i = 0; i < 8; i++) {
          const mx = Math.floor(rng() * 15);
          const my = 11 + Math.floor(rng() * 5);
          ctx.fillStyle = rng() < 0.6 ? '#2d5c48' : '#3d745a';
          ctx.fillRect(mx, my, 1, 1);
        }
      },
      505,
    ),
    aniso,
  );

  // Wall Top Cap — weathered flat castle flagstone
  const wallTop = configureTexture(
    drawPixelGrid(
      16,
      (ctx, rng) => {
        const stones = ['#445270', '#3d4a66', '#4d5d7e', '#38445e'];
        for (let y = 0; y < 16; y += 2) {
          for (let x = 0; x < 16; x += 2) {
            ctx.fillStyle = stones[Math.floor(rng() * stones.length)];
            ctx.fillRect(x, y, 2, 2);
          }
        }
        ctx.fillStyle = '#252f45';
        ctx.fillRect(0, 7, 16, 1);
        ctx.fillRect(7, 0, 1, 16);
        ctx.fillStyle = 'rgba(195,215,250,0.2)';
        ctx.fillRect(0, 0, 16, 1);
        ctx.fillRect(0, 0, 1, 16);
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(0, 15, 16, 1);
        ctx.fillRect(15, 0, 1, 16);
      },
      606,
    ),
    aniso,
  );

  // Pine Needles (perimeter haunted forest)
  const pineNeedles = configureTexture(
    drawPixelGrid(
      16,
      (ctx, rng) => {
        const p = ['#183032', '#1d3c3b', '#14272a', '#244743', '#162f33'];
        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            ctx.fillStyle = p[Math.floor(rng() * p.length)];
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      707,
    ),
    aniso,
  );

  // Bark
  const bark = configureTexture(
    drawPixelGrid(
      16,
      (ctx, rng) => {
        const p = ['#332620', '#2b1f1a', '#3d2d25', '#241a16'];
        for (let x = 0; x < 16; x++) {
          const base = p[Math.floor(rng() * p.length)];
          for (let y = 0; y < 16; y++) {
            ctx.fillStyle = rng() < 0.25 ? p[Math.floor(rng() * p.length)] : base;
            ctx.fillRect(x, y, 1, 1);
          }
        }
      },
      808,
    ),
    aniso,
  );

  // Soft radial contact shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 64;
  const sCtx = shadowCanvas.getContext('2d')!;
  const sGrad = sCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  sGrad.addColorStop(0, 'rgba(3, 6, 15, 0.72)');
  sGrad.addColorStop(0.55, 'rgba(3, 6, 15, 0.34)');
  sGrad.addColorStop(1, 'rgba(3, 6, 15, 0)');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 64, 64);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // Soft glowing particle sprite
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 32;
  glowCanvas.height = 32;
  const gCtx = glowCanvas.getContext('2d')!;
  const gGrad = gCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
  gGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gGrad.addColorStop(0.4, 'rgba(255, 255, 255, 0.55)');
  gGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  gCtx.fillStyle = gGrad;
  gCtx.fillRect(0, 0, 32, 32);
  const particleGlow = new THREE.CanvasTexture(glowCanvas);
  particleGlow.colorSpace = THREE.SRGBColorSpace;

  return {
    ground,
    grass,
    mud,
    water,
    wall,
    wallTop,
    pineNeedles,
    bark,
    contactShadow,
    particleGlow,
    dispose: () => {
      ground.dispose();
      grass.dispose();
      mud.dispose();
      water.dispose();
      wall.dispose();
      wallTop.dispose();
      pineNeedles.dispose();
      bark.dispose();
      contactShadow.dispose();
      particleGlow.dispose();
    },
  };
}
