import { useEffect, useRef } from 'react';
import { AdventureSnapshot, TERRAIN_INFO } from '../game/types';

interface MinimapProps {
  snapshot: AdventureSnapshot;
}

export function Minimap({ snapshot }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { maze, playerPos, playerYaw, crystalsRemaining, exitPos, exitUnlocked, ghosts } = snapshot;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 152;
    const cell = size / maze.width;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#090f1e';
    ctx.fillRect(0, 0, size, size);

    // Draw terrain tiles
    for (let z = 0; z < maze.height; z++) {
      for (let x = 0; x < maze.width; x++) {
        const sym = maze.cells[z][x];
        ctx.fillStyle = TERRAIN_INFO[sym].minimapColor;
        ctx.fillRect(x * cell, z * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }

    // Draw exit portal square
    ctx.fillStyle = exitUnlocked ? '#fbbf24' : '#64748b';
    ctx.fillRect(
      exitPos.x * cell - 1,
      exitPos.z * cell - 1,
      cell + 2,
      cell + 2,
    );
    if (exitUnlocked) {
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(exitPos.x * cell - 1.5, exitPos.z * cell - 1.5, cell + 3, cell + 3);
    }

    // Draw remaining crystals as bright cyan diamonds
    for (const c of crystalsRemaining) {
      const cx = (c.x + 0.5) * cell;
      const cz = (c.z + 0.5) * cell;
      const r = Math.max(2.6, cell * 0.36);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(cx, cz - r);
      ctx.lineTo(cx + r, cz);
      ctx.lineTo(cx, cz + r);
      ctx.lineTo(cx - r, cz);
      ctx.closePath();
      ctx.fill();
    }

    // Draw ghosts with distinct algorithm colors
    for (const g of ghosts) {
      const gx = (g.x + 0.5) * cell;
      const gz = (g.z + 0.5) * cell;
      ctx.fillStyle = g.color;
      ctx.beginPath();
      ctx.arc(gx, gz, Math.max(3, cell * 0.42), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090f1e';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Draw player directional arrow
    const px = (playerPos.x + 0.5) * cell;
    const pz = (playerPos.z + 0.5) * cell;
    const r = Math.max(3.6, cell * 0.5);
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-playerYaw + Math.PI);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.1);
    ctx.lineTo(r * 0.78, r * 0.8);
    ctx.lineTo(-r * 0.78, r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [maze, playerPos, playerYaw, crystalsRemaining, exitPos, exitUnlocked, ghosts]);

  return (
    <div className="bg-[#0b1122]/90 border border-white/12 p-2 shadow-2xl rounded-lg">
      <div className="flex items-center justify-between gap-3 mb-1.5 px-0.5">
        <span className="text-[11px] font-medium text-slate-300 tracking-wide">Carte</span>
        <span className="text-[11px] font-mono-tabular text-slate-400">
          {maze.width}×{maze.height}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={152}
        height={152}
        className="block rounded border border-white/10"
      />
      <div className="flex items-center justify-between gap-2 mt-1.5 px-0.5 text-[10px] text-slate-400">
        <span>Cristal</span>
        <span aria-hidden="true">·</span>
        <span className={exitUnlocked ? 'text-amber-300 font-medium' : 'text-slate-400'}>
          {exitUnlocked ? 'Sortie ouverte' : 'Sortie fermée'}
        </span>
      </div>
    </div>
  );
}
