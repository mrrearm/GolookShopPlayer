import { useEffect, useRef } from 'react';
import type { CyberAudioEngine } from '../audio/cyberAudioEngine';

interface SpectrumCanvasProps {
  engine: CyberAudioEngine;
  isPlaying: boolean;
  heightClass?: string;
}

export function SpectrumCanvas({
  engine,
  isPlaying,
  heightClass = 'h-10',
}: SpectrumCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peaksRef = useRef<number[]>(new Array(24).fill(0));
  const phaseRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const freqData = new Uint8Array(128);
    const timeData = new Uint8Array(128);
    let rafId = 0;

    const render = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (width > 0 && height > 0) {
        if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
          canvas.width = width * dpr;
          canvas.height = height * dpr;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const hasAudio = engine.getFrequencyData(freqData);
        engine.getTimeDomainData(timeData);

        const barCount = 24;
        const gap = 2.5;
        const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);

        phaseRef.current += isPlaying ? 0.08 : 0.025;

        for (let i = 0; i < barCount; i++) {
          let normalized = 0;
          if (hasAudio && isPlaying) {
            const binIdx = Math.floor((i / barCount) * 44) + 1;
            normalized = freqData[binIdx] / 255;
          } else {
            normalized = 0.08 + 0.05 * Math.sin(phaseRef.current + i * 0.45);
          }

          const maxBarH = height - 4;
          const barH = Math.max(2, normalized * maxBarH);
          const x = i * (barWidth + gap);
          const y = height - barH;

          if (barH > peaksRef.current[i]) {
            peaksRef.current[i] = barH;
          } else {
            peaksRef.current[i] = Math.max(2, peaksRef.current[i] - 0.7);
          }

          const grad = ctx.createLinearGradient(0, height, 0, y);
          grad.addColorStop(0, '#00F0FF');
          grad.addColorStop(0.6, '#38BDF8');
          grad.addColorStop(1, '#FF2A6D');

          ctx.fillStyle = isPlaying ? grad : 'rgba(0, 240, 255, 0.28)';
          ctx.fillRect(x, y, barWidth, barH);

          if (isPlaying) {
            ctx.fillStyle = '#FFE600';
            ctx.fillRect(x, height - peaksRef.current[i] - 1.5, barWidth, 1.5);
          }
        }

        if (hasAudio && isPlaying) {
          ctx.beginPath();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.lineWidth = 1;
          const slice = width / timeData.length;
          for (let i = 0; i < timeData.length; i++) {
            const v = timeData[i] / 128.0;
            const wy = (v * height) / 2;
            const wx = i * slice;
            if (i === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [engine, isPlaying]);

  return (
    <canvas
      ref={canvasRef}
      className={`w-full ${heightClass} block`}
      aria-label="Analizzatore spettro audio in tempo reale"
    />
  );
}
