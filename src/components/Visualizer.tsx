import { useEffect, useRef } from 'react';
import type { Player } from '../hooks/usePlayer';
import { accentFor } from '../utils/color';

const WIDTH = 320;
const HEIGHT = 72;

export function Visualizer({ player, hue }: { player: Player; hue: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const mode = player.settings.visualizer;

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    let frame = 0;
    const data = new Uint8Array(128);
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const analyser = player.getAnalyser();
      if (!analyser) return;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.fillStyle = ctx.strokeStyle = accentFor(hue);
      ctx.lineWidth = 2;
      if (mode === 'wave') {
        analyser.getByteTimeDomainData(data);
        ctx.beginPath();
        data.forEach((v, i) => ctx.lineTo((i / 127) * WIDTH, (v / 255) * HEIGHT));
        ctx.stroke();
        return;
      }
      analyser.getByteFrequencyData(data);
      for (let i = 0; i < 48; i++) {
        const level = data[i] / 255;
        if (mode === 'circle') {
          const angle = (i / 48) * Math.PI * 2;
          const radius = 18 + level * 18;
          ctx.beginPath();
          ctx.moveTo(WIDTH / 2 + Math.cos(angle) * 16, HEIGHT / 2 + Math.sin(angle) * 16);
          ctx.lineTo(WIDTH / 2 + Math.cos(angle) * radius, HEIGHT / 2 + Math.sin(angle) * radius);
          ctx.stroke();
        } else {
          const h = Math.max(2, level * HEIGHT);
          ctx.fillRect((i * WIDTH) / 48, HEIGHT - h, WIDTH / 48 - 2, h);
        }
      }
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [mode, hue, player.getAnalyser]);

  return <canvas ref={canvas} width={WIDTH} height={HEIGHT} className="h-16 w-full" />;
}
