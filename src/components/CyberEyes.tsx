import { useEffect, useRef, useState } from 'react';

interface CyberEyesProps {
  isPlaying: boolean;
  isExpanded: boolean;
  bassEnergy: number;
}

interface SingleEyeProps {
  side: 'left' | 'right';
  openAmount: number; // 0 = closed, 1 = fully open
  bassEnergy: number;
  isPlaying: boolean;
}

function SingleCyberEye({ side, openAmount, bassEnergy, isPlaying }: SingleEyeProps) {
  const isLeft = side === 'left';
  const leftPos = isLeft ? '42.65%' : '57.35%';
  const tilt = isLeft ? '5deg' : '-5deg';
  const glowPx = isPlaying ? 10 + bassEnergy * 12 : 8;
  const irisScale = isPlaying ? 1 + bassEnergy * 0.07 : 1;

  const lashY = 42;
  const upperCtrlY = lashY - openAmount * 40;
  const lowerCtrlY = lashY + openAmount * 18;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute w-[10.4%] aspect-[1.5/1]"
      style={{
        left: leftPos,
        top: '53.9%',
        transform: `translate(-50%, -50%) rotate(${tilt})`,
        opacity: openAmount > 0.03 ? Math.min(1, openAmount * 1.55) : 0,
        filter: `drop-shadow(0 0 ${glowPx}px rgba(0, 225, 255, 0.92))`,
      }}
    >
      <svg viewBox="0 0 100 64" className="w-full h-full overflow-visible">
        <defs>
          <clipPath id={`eye-aperture-${side}`}>
            <path
              d={`M 3 ${lashY} Q 50 ${upperCtrlY} 97 ${lashY} Q 50 ${lowerCtrlY} 3 ${lashY} Z`}
            />
          </clipPath>
          <radialGradient id={`azure-iris-${side}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#020814" />
            <stop offset="26%" stopColor="#041529" />
            <stop offset="31%" stopColor="#00E5FF" />
            <stop offset="68%" stopColor="#0EA5E9" />
            <stop offset="93%" stopColor="#0369A1" />
            <stop offset="100%" stopColor="#061326" />
          </radialGradient>
          <linearGradient id={`sclera-grad-${side}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#071324" />
            <stop offset="55%" stopColor="#102b4a" />
            <stop offset="100%" stopColor="#081628" />
          </linearGradient>
        </defs>

        <g clipPath={`url(#eye-aperture-${side})`}>
          <rect x="0" y="0" width="100" height="64" fill={`url(#sclera-grad-${side})`} />

          <g
            style={{
              transformOrigin: '50px 32px',
              transform: `scale(${irisScale})`,
            }}
          >
            <circle cx="50" cy="32" r="21.5" fill={`url(#azure-iris-${side})`} />
            <circle
              cx="50"
              cy="32"
              r="17"
              fill="none"
              stroke="#7DF9FF"
              strokeWidth="1.2"
              strokeDasharray="5 3"
              opacity="0.9"
            />
            <circle
              cx="50"
              cy="32"
              r="11.5"
              fill="none"
              stroke="#00F0FF"
              strokeWidth="0.9"
              opacity="0.78"
            />
            <circle cx="50" cy="32" r="6.5" fill="#030712" />
            <circle cx="43" cy="25" r="3.2" fill="#FFFFFF" opacity="0.98" />
            <circle cx="56.5" cy="37" r="1.6" fill="#BAE6FD" opacity="0.88" />
          </g>

          <path
            d={`M 0 0 L 100 0 L 100 ${lashY} Q 50 ${upperCtrlY + 7} 0 ${lashY} Z`}
            fill="rgba(2, 6, 16, 0.34)"
          />
        </g>

        <path
          d={`M 3 ${lashY} Q 50 ${upperCtrlY} 97 ${lashY}`}
          fill="none"
          stroke="#050811"
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        <path
          d={`M 8 ${lashY} Q 50 ${lowerCtrlY} 92 ${lashY}`}
          fill="none"
          stroke="#0b1628"
          strokeWidth="1.7"
          strokeLinecap="round"
          opacity={openAmount > 0.15 ? 0.9 : 0}
        />
      </svg>
    </div>
  );
}

export function CyberEyes({ isPlaying, isExpanded, bassEnergy }: CyberEyesProps) {
  const [openAmount, setOpenAmount] = useState(0);
  const openRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timeouts: number[] = [];

    const tweenTo = (target: number, durationMs: number, onDone?: () => void) => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      const start = performance.now();
      const initial = openRef.current;

      const frame = (now: number) => {
        if (cancelled) return;
        const t = Math.min(1, (now - start) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        const val = initial + (target - initial) * eased;
        openRef.current = val;
        setOpenAmount(val);
        if (t < 1) {
          rafRef.current = requestAnimationFrame(frame);
        } else {
          rafRef.current = null;
          onDone?.();
        }
      };

      rafRef.current = requestAnimationFrame(frame);
    };

    const scheduleTimeout = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timeouts.push(id);
    };

    if (isPlaying || isExpanded) {
      tweenTo(1, 240);

      const scheduleBlink = () => {
        const waitMs = 2600 + Math.random() * 2400;
        scheduleTimeout(() => {
          if (cancelled) return;
          tweenTo(0, 105, () => {
            if (cancelled) return;
            tweenTo(1, 150, scheduleBlink);
          });
        }, waitMs);
      };
      scheduleBlink();
    } else {
      let isOpen = true;
      tweenTo(1, 320);

      const cycleIdle = () => {
        const waitMs = isOpen ? 2600 + Math.random() * 1400 : 1700 + Math.random() * 1000;
        scheduleTimeout(() => {
          if (cancelled) return;
          isOpen = !isOpen;
          tweenTo(isOpen ? 1 : 0, isOpen ? 260 : 220, cycleIdle);
        }, waitMs);
      };
      cycleIdle();
    }

    return () => {
      cancelled = true;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      for (const id of timeouts) clearTimeout(id);
    };
  }, [isPlaying, isExpanded]);

  return (
    <>
      <SingleCyberEye
        side="left"
        openAmount={openAmount}
        bassEnergy={bassEnergy}
        isPlaying={isPlaying}
      />
      <SingleCyberEye
        side="right"
        openAmount={openAmount}
        bassEnergy={bassEnergy}
        isPlaying={isPlaying}
      />
    </>
  );
}
