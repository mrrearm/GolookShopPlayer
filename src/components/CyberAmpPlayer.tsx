import {
  ExternalLink,
  FolderOpen,
  Github,
  ListMusic,
  Minus,
  Pause,
  Pin,
  PinOff,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BUILTIN_SYNTH_TRACKS,
  CyberAudioEngine,
  DEFAULT_EQ_BANDS,
  EQ_PRESETS,
} from '../audio/cyberAudioEngine';
import type { EqBand, RepeatMode, Track } from '../types/player';
import { CyberEyes } from './CyberEyes';
import { SpectrumCanvas } from './SpectrumCanvas';

interface CyberAmpPlayerProps {
  isElectron: boolean;
  onDragDelta?: (dx: number, dy: number) => void;
  onOpenGitHubGuide?: () => void;
}

type DrawerTab = 'playlist' | 'eq' | null;

const SKIN_SRC = './assets/aistudio/golookshop_cyberpunk_HD_trasparente_bbfeef22.png';

const SPEAKER_COORDS: Array<{ left: string; top: string; size: string; side: 'L' | 'R' }> = [
  { left: '24.5%', top: '32.2%', size: 'w-[5.2%]', side: 'L' },
  { left: '25.0%', top: '40.8%', size: 'w-[4.6%]', side: 'L' },
  { left: '25.8%', top: '48.4%', size: 'w-[4.2%]', side: 'L' },
  { left: '75.5%', top: '32.2%', size: 'w-[5.2%]', side: 'R' },
  { left: '75.0%', top: '40.8%', size: 'w-[4.6%]', side: 'R' },
  { left: '74.2%', top: '48.4%', size: 'w-[4.2%]', side: 'R' },
];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CyberAmpPlayer({
  isElectron,
  onDragDelta,
  onOpenGitHubGuide,
}: CyberAmpPlayerProps) {
  const engineRef = useRef<CyberAudioEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new CyberAudioEngine();
  }
  const engine = engineRef.current;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number } | null>(null);

  const [isExpanded, setIsExpanded] = useState(false);
  const [glitching, setGlitching] = useState(false);
  const [tracks, setTracks] = useState<Track[]>(BUILTIN_SYNTH_TRACKS);
  const [currentTrackId, setCurrentTrackId] = useState<string>(BUILTIN_SYNTH_TRACKS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(BUILTIN_SYNTH_TRACKS[0].duration);
  const [volume, setVolume] = useState(0.78);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('all');
  const [bassBoost, setBassBoost] = useState(true);
  const [eqBands, setEqBands] = useState<EqBand[]>(DEFAULT_EQ_BANDS);
  const [activePreset, setActivePreset] = useState<string>('Cyber Bass');
  const [drawerTab, setDrawerTab] = useState<DrawerTab>(null);
  const [alwaysOnTop, setAlwaysOnTop] = useState(true);
  const [bassEnergy, setBassEnergy] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);

  const currentTrack = tracks.find((t) => t.id === currentTrackId) ?? tracks[0];

  // Ensure Electron window uses the 5:4 head skin dimensions
  useEffect(() => {
    if (isElectron && window.electronAPI) {
      void window.electronAPI.setSize(660, 528);
    }
  }, [isElectron]);

  useEffect(() => {
    if (!isElectron || !window.electronAPI) return;
    void window.electronAPI.getAlwaysOnTop().then(setAlwaysOnTop);
    return window.electronAPI.onAlwaysOnTopChanged(setAlwaysOnTop);
  }, [isElectron]);

  useEffect(() => {
    void engine.loadTrack(BUILTIN_SYNTH_TRACKS[0], false);
    return () => {
      engine.dispose();
    };
  }, [engine]);

  // Real-time bass energy polling for pulsing ear speakers & G visor
  useEffect(() => {
    if (!isPlaying) {
      setBassEnergy(0);
      return;
    }
    let raf = 0;
    const poll = () => {
      setBassEnergy(engine.getBassEnergy());
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, [engine, isPlaying]);

  const selectAndPlayTrack = useCallback(
    async (track: Track, autoPlay = true) => {
      setCurrentTrackId(track.id);
      setCurrentTime(0);
      setDuration(track.duration);
      await engine.loadTrack(track, autoPlay);
      setIsPlaying(autoPlay);
    },
    [engine]
  );

  const handleNext = useCallback(() => {
    if (tracks.length === 0) return;
    const currentIndex = tracks.findIndex((t) => t.id === currentTrackId);
    if (repeat === 'one') {
      void selectAndPlayTrack(tracks[Math.max(0, currentIndex)], true);
      return;
    }
    let nextIndex = 0;
    if (shuffle && tracks.length > 1) {
      do {
        nextIndex = Math.floor(Math.random() * tracks.length);
      } while (nextIndex === currentIndex);
    } else {
      nextIndex = currentIndex + 1;
      if (nextIndex >= tracks.length) {
        if (repeat === 'all') {
          nextIndex = 0;
        } else {
          engine.stop();
          setIsPlaying(false);
          setCurrentTime(0);
          return;
        }
      }
    }
    void selectAndPlayTrack(tracks[nextIndex], true);
  }, [currentTrackId, engine, repeat, selectAndPlayTrack, shuffle, tracks]);

  const handlePrev = useCallback(() => {
    if (tracks.length === 0) return;
    if (currentTime > 3) {
      engine.seek(0);
      setCurrentTime(0);
      return;
    }
    const currentIndex = tracks.findIndex((t) => t.id === currentTrackId);
    const prevIndex = currentIndex <= 0 ? tracks.length - 1 : currentIndex - 1;
    void selectAndPlayTrack(tracks[prevIndex], true);
  }, [currentTime, currentTrackId, engine, selectAndPlayTrack, tracks]);

  useEffect(() => {
    engine.setCallbacks(
      (time, dur) => {
        setCurrentTime(time);
        if (dur > 0) setDuration(dur);
      },
      () => {
        handleNext();
      }
    );
  }, [engine, handleNext]);

  const handleToggleFrontG = () => {
    setGlitching(true);
    setTimeout(() => setGlitching(false), 360);
    setIsExpanded((prev) => {
      const next = !prev;
      if (!next) setDrawerTab(null);
      return next;
    });
  };

  const handleTogglePlay = async () => {
    if (isPlaying) {
      engine.pause();
      setIsPlaying(false);
    } else {
      await engine.play();
      setIsPlaying(true);
    }
  };

  const handleStop = () => {
    engine.stop();
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleSeek = (val: number) => {
    engine.seek(val);
    setCurrentTime(val);
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    engine.setVolume(val);
    if (val > 0 && isMuted) {
      setIsMuted(false);
      engine.setMuted(false);
    }
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    engine.setMuted(next);
  };

  const handleToggleBassBoost = () => {
    const next = !bassBoost;
    setBassBoost(next);
    engine.setBassBoost(next);
  };

  const handleEqChange = (index: number, gain: number) => {
    setActivePreset('Custom');
    setEqBands((prev) => prev.map((b, i) => (i === index ? { ...b, gain } : b)));
    engine.setEqBand(index, gain);
  };

  const handleApplyPreset = (presetName: string) => {
    const gains = EQ_PRESETS[presetName];
    if (!gains) return;
    setActivePreset(presetName);
    setEqBands((prev) =>
      prev.map((band, idx) => {
        const gain = gains[idx] ?? 0;
        engine.setEqBand(idx, gain);
        return { ...band, gain };
      })
    );
  };

  const handleAddFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const added: Track[] = [];
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|flac|m4a|aac|webm)$/i.test(file.name)) {
        continue;
      }
      const url = URL.createObjectURL(file);
      const ext = file.name.split('.').pop()?.toUpperCase() || 'AUDIO';
      const cleanTitle = file.name.replace(/\.[^/.]+$/, '');

      const probedDuration = await new Promise<number>((resolve) => {
        const probe = new Audio();
        probe.src = url;
        probe.addEventListener('loadedmetadata', () => {
          resolve(Number.isFinite(probe.duration) ? probe.duration : 180);
        });
        probe.addEventListener('error', () => resolve(180));
      });

      added.push({
        id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle,
        artist: 'File Locale',
        duration: probedDuration,
        kind: 'file',
        url,
        formatLabel: `${ext} · LOCAL`,
      });
    }

    if (added.length > 0) {
      setTracks((prev) => [...prev, ...added]);
      setIsExpanded(true);
      setDrawerTab('playlist');
      void selectAndPlayTrack(added[0], true);
    }
  };

  const handleRemoveTrack = (id: string) => {
    setTracks((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target?.kind === 'file' && target.url) {
        URL.revokeObjectURL(target.url);
      }
      const next = prev.filter((t) => t.id !== id);
      if (id === currentTrackId && next.length > 0) {
        void selectAndPlayTrack(next[0], false);
      }
      return next;
    });
  };

  const handleOpenGolookShop = (e: React.MouseEvent) => {
    if (isElectron && window.electronAPI) {
      e.preventDefault();
      void window.electronAPI.openExternal('https://golookshop.it');
    }
  };

  const handleToggleAlwaysOnTop = async () => {
    if (isElectron && window.electronAPI) {
      const next = await window.electronAPI.toggleAlwaysOnTop();
      setAlwaysOnTop(next);
    } else {
      setAlwaysOnTop((prev) => !prev);
    }
  };

  const handlePointerDownDrag = (e: React.PointerEvent) => {
    if (isElectron || !onDragDelta) return;
    if ((e.target as HTMLElement).closest('.electron-no-drag')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMoveDrag = (e: React.PointerEvent) => {
    if (isElectron || !onDragDelta || !dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    dragOriginRef.current = { x: e.clientX, y: e.clientY };
    onDragDelta(dx, dy);
  };

  const handlePointerUpDrag = () => {
    dragOriginRef.current = null;
  };

  // ============================================================================
  // THE HEAD SKIN ITSELF IS THE FLOATING PLAYER (No separate box underneath!)
  // ============================================================================
  return (
    <div
      onPointerDown={handlePointerDownDrag}
      onPointerMove={handlePointerMoveDrag}
      onPointerUp={handlePointerUpDrag}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        void handleAddFiles(e.dataTransfer.files);
      }}
      className={`electron-drag relative w-[min(640px,calc(100vw-16px),calc((100vh-16px)*2804/2244))] aspect-[2804/2244] cursor-grab active:cursor-grabbing ${
        glitching ? 'animate-cyber-glitch' : ''
      }`}
    >
      {/* 1. HD TRANSPARENT CYBERPUNK HEAD + GPU + KEYBOARD SKIN */}
      <img
        src={SKIN_SRC}
        alt="GolookShop Cyberpunk Head Player"
        draggable={false}
        className="w-full h-full object-fill pointer-events-none select-none transition-[filter] duration-150"
        style={{
          filter: isDragOver
            ? 'drop-shadow(0 0 22px rgba(0, 240, 255, 0.9))'
            : isPlaying
              ? `drop-shadow(0 0 ${10 + bassEnergy * 18}px rgba(0, 240, 255, 0.55)) drop-shadow(0 0 ${8 + bassEnergy * 14}px rgba(255, 42, 109, 0.35))`
              : 'drop-shadow(0 14px 28px rgba(0, 0, 0, 0.75))',
        }}
      />

      {/* 2. ANIMATED GLOWING AZURE EYES (Open & Close) */}
      <CyberEyes isPlaying={isPlaying} isExpanded={isExpanded} bassEnergy={bassEnergy} />

      {/* 3. ANTENNA BEACON SPARKS */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-[28.8%] top-[2.1%] -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-cyan-300 blur-[3px] animate-cyber-beacon"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-[70.8%] top-[2.1%] -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-pink-400 blur-[3px] animate-cyber-beacon"
      />

      {/* 3. AUDIO-REACTIVE EAR SPEAKER CONES (3 left + 3 right) */}
      {SPEAKER_COORDS.map((spk, idx) => (
        <span
          key={idx}
          aria-hidden="true"
          className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 ${spk.size} aspect-square rounded-full border transition-transform duration-75`}
          style={{
            left: spk.left,
            top: spk.top,
            borderColor: spk.side === 'L' ? 'rgba(0, 240, 255, 0.75)' : 'rgba(255, 42, 109, 0.75)',
            opacity: isPlaying ? 0.35 + bassEnergy * 0.65 : 0.12,
            transform: `translate(-50%, -50%) scale(${isPlaying ? 0.92 + bassEnergy * 0.34 : 0.95})`,
            boxShadow: isPlaying
              ? `0 0 ${8 + bassEnergy * 14}px ${
                  spk.side === 'L' ? 'rgba(0, 240, 255, 0.7)' : 'rgba(255, 42, 109, 0.7)'
                }`
              : 'none',
          }}
        />
      ))}

      {/* 4. SPINNING GPU COOLING FAN OVERLAY (bottom-left GPU card) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[35.3%] top-[77.3%] -translate-x-1/2 -translate-y-1/2 w-[14.2%] aspect-square rounded-full overflow-hidden opacity-75"
      >
        <svg
          viewBox="0 0 100 100"
          className={`w-full h-full ${isPlaying ? 'animate-cyber-spin-fast' : 'animate-cyber-spin-idle'}`}
        >
          <defs>
            <linearGradient id="fanSweep" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(0,240,255,0.5)" />
              <stop offset="50%" stopColor="rgba(0,240,255,0)" />
              <stop offset="100%" stopColor="rgba(255,42,109,0.4)" />
            </linearGradient>
          </defs>
          <path d="M50 50 L50 4 A46 46 0 0 1 90 28 Z" fill="url(#fanSweep)" />
          <path d="M50 50 L50 96 A46 46 0 0 1 10 72 Z" fill="url(#fanSweep)" />
        </svg>
      </div>

      {/* 5. CLICKABLE GOLOOKSHOP.IT HOTSPOT ON BOTTOM-LEFT GPU MODULE */}
      <a
        href="https://golookshop.it"
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleOpenGolookShop}
        title="Visita GolookShop.it"
        aria-label="Apri il sito GolookShop.it"
        className="electron-no-drag group absolute left-[5.5%] top-[67%] w-[24%] h-[23.5%] rounded-lg cursor-pointer flex items-end justify-center pb-1 transition-all focus-visible:outline-2 focus-visible:outline-cyan-400"
      >
        <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-150 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/85 border border-cyan-400/70 text-[10px] font-cyber font-bold text-cyan-200 shadow-[0_0_12px_rgba(0,240,255,0.65)]">
          <span>APRI GOLOOKSHOP.IT</span>
          <ExternalLink className="w-2.5 h-2.5" />
        </span>
      </a>

      {/* 6. FRONT FOREHEAD "G" INTERACTIVE CORE HOTSPOT (toggles all player buttons!) */}
      <button
        type="button"
        onClick={handleToggleFrontG}
        aria-expanded={isExpanded}
        aria-label={
          isExpanded
            ? 'Nascondi i pulsanti del player premendo sulla G frontale'
            : 'Mostra tutti i pulsanti del player premendo sulla G frontale'
        }
        title={isExpanded ? 'Premi la G per nascondere i pulsanti' : 'Premi la G per aprire i pulsanti del player'}
        className="electron-no-drag group absolute left-[50%] top-[26.6%] -translate-x-1/2 -translate-y-1/2 w-[14.2%] aspect-square rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
      >
        {/* Rotating holographic ring right around the G */}
        <svg
          viewBox="0 0 120 120"
          aria-hidden="true"
          className={`w-full h-full pointer-events-none transition-transform duration-150 group-hover:scale-105 ${
            isPlaying ? 'animate-cyber-spin' : ''
          }`}
          style={{
            filter: isExpanded
              ? 'drop-shadow(0 0 12px rgba(0, 240, 255, 0.9))'
              : 'drop-shadow(0 0 6px rgba(0, 240, 255, 0.55))',
          }}
        >
          <circle
            cx="60"
            cy="60"
            r="55"
            fill="none"
            stroke="#00F0FF"
            strokeWidth="2.5"
            strokeDasharray="18 8 5 8"
            opacity={isExpanded || isPlaying ? 0.95 : 0.65}
          />
          <circle
            cx="60"
            cy="60"
            r="49"
            fill="none"
            stroke="#FF2A6D"
            strokeWidth="1.5"
            strokeDasharray="8 14"
            opacity={isExpanded ? 0.9 : 0.45}
          />
        </svg>

        {/* Bass pulse glow inside G ring */}
        <span
          aria-hidden="true"
          className="absolute inset-1 rounded-full pointer-events-none transition-transform duration-75"
          style={{
            transform: `scale(${isPlaying ? 1 + bassEnergy * 0.14 : 1})`,
            boxShadow: isPlaying
              ? `inset 0 0 ${14 + bassEnergy * 18}px rgba(0, 240, 255, 0.55), 0 0 ${12 + bassEnergy * 20}px rgba(255, 42, 109, 0.45)`
              : 'none',
          }}
        />
      </button>

      {/* ========================================================================
          7. EXPANDED PLAYER CONTROLS (Sprout directly ON the head skin on G press!)
         ======================================================================== */}
      {isExpanded && (
        <>
          {/* A. TOP-LEFT HOLOGRAPHIC WING: Track Info + Real-Time FFT Spectrum + Seek */}
          <div className="electron-no-drag animate-cyber-wing-left absolute left-[1.2%] top-[3%] w-[32.5%] clip-cyber-hud p-[1.5px] bg-gradient-to-br from-cyan-400/80 via-sky-500/40 to-pink-500/70 shadow-[0_10px_28px_rgba(0,0,0,0.8)]">
            <div className="relative clip-cyber-hud bg-[#060912]/90 backdrop-blur-md px-3 py-2 overflow-hidden">
              <div aria-hidden="true" className="absolute inset-0 cyber-scanlines pointer-events-none" />

              <div className="relative flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-cyber text-xs font-bold text-white truncate">
                    {currentTrack?.title ?? 'Nessuna traccia'}
                  </div>
                  <div className="text-[10px] text-cyan-300/85 truncate">
                    {currentTrack?.artist} · {currentTrack?.formatLabel}
                  </div>
                </div>
                <div className="font-mono-tech text-[10px] text-cyan-300 shrink-0 text-right leading-tight">
                  <div>{formatTime(currentTime)}</div>
                  <div className="text-slate-400">{formatTime(duration)}</div>
                </div>
              </div>

              <div className="relative my-1">
                <SpectrumCanvas engine={engine} isPlaying={isPlaying} heightClass="h-9" />
              </div>

              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                step={0.1}
                value={Math.min(currentTime, Math.max(1, duration))}
                onChange={(e) => handleSeek(Number(e.target.value))}
                aria-label="Posizione riproduzione"
                className="cyber-range relative w-full"
              />
            </div>
          </div>

          {/* B. TOP-RIGHT HOLOGRAPHIC WING: Volume, Bass+, Playlist/EQ, MP3 & Window Controls */}
          <div className="electron-no-drag animate-cyber-wing-right absolute right-[1.2%] top-[3%] w-[32.5%] clip-cyber-hud p-[1.5px] bg-gradient-to-bl from-pink-500/80 via-purple-500/40 to-cyan-400/80 shadow-[0_10px_28px_rgba(0,0,0,0.8)]">
            <div className="relative clip-cyber-hud bg-[#060912]/90 backdrop-blur-md px-3 py-2 space-y-2 overflow-hidden">
              <div aria-hidden="true" className="absolute inset-0 cyber-scanlines pointer-events-none" />

              {/* Top row: Bass+ & Window Pin/Minimize/Close */}
              <div className="relative flex items-center justify-between gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleBassBoost}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-cyber font-bold rounded border transition-colors cursor-pointer ${
                    bassBoost
                      ? 'bg-pink-500/25 border-pink-400/70 text-pink-200 shadow-[0_0_8px_rgba(255,42,109,0.4)]'
                      : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  BASS+
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleToggleAlwaysOnTop}
                    title={alwaysOnTop ? 'Sempre in primo piano: ON' : 'Sempre in primo piano: OFF'}
                    aria-label="Sempre in primo piano"
                    className={`p-1 rounded border transition-colors cursor-pointer ${
                      alwaysOnTop
                        ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-300'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    {alwaysOnTop ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                  </button>

                  {isElectron && window.electronAPI ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void window.electronAPI?.minimize()}
                        title="Minimizza"
                        aria-label="Minimizza"
                        className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void window.electronAPI?.close()}
                        title="Chiudi"
                        aria-label="Chiudi"
                        className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-pink-300 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </>
                  ) : (
                    <>
                      {onOpenGitHubGuide && (
                        <button
                          type="button"
                          onClick={onOpenGitHubGuide}
                          title="Istruzioni GitHub & Build .EXE"
                          aria-label="Istruzioni GitHub e Build EXE"
                          className="p-1 rounded bg-slate-900 border border-slate-700 text-cyan-300 hover:border-cyan-400 cursor-pointer"
                        >
                          <Github className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleToggleFrontG}
                        title="Chiudi pannelli HUD"
                        aria-label="Chiudi pannelli HUD"
                        className="p-1 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-cyan-300 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Middle row: Volume fader */}
              <div className="relative flex items-center gap-2 bg-slate-900/75 border border-slate-800 rounded px-2 py-1">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? 'Riattiva audio' : 'Silenzia'}
                  className="text-slate-300 hover:text-cyan-300 cursor-pointer shrink-0"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5 text-pink-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label="Volume"
                  className="cyber-range w-full"
                />
                <span className="font-mono-tech text-[10px] text-cyan-200 w-7 text-right shrink-0">
                  {Math.round((isMuted ? 0 : volume) * 100)}%
                </span>
              </div>

              {/* Bottom row: Playlist / EQ / Load MP3 */}
              <div className="relative grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setDrawerTab((t) => (t === 'playlist' ? null : 'playlist'))}
                  className={`inline-flex items-center justify-center gap-1 py-1 text-[10px] font-medium rounded border transition-colors cursor-pointer ${
                    drawerTab === 'playlist'
                      ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                      : 'bg-slate-900/90 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  <ListMusic className="w-3 h-3" />
                  Brani
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab((t) => (t === 'eq' ? null : 'eq'))}
                  className={`inline-flex items-center justify-center gap-1 py-1 text-[10px] font-medium rounded border transition-colors cursor-pointer ${
                    drawerTab === 'eq'
                      ? 'bg-pink-500/25 border-pink-400 text-pink-200'
                      : 'bg-slate-900/90 border-slate-700 text-slate-300 hover:text-white'
                  }`}
                >
                  <Sliders className="w-3 h-3" />
                  EQ
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1 py-1 text-[10px] font-medium rounded bg-slate-900/90 border border-slate-700 text-cyan-200 hover:border-cyan-400 transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-3 h-3" />
                  MP3
                </button>
              </div>
            </div>
          </div>

          {/* C. CENTER VISOR HOLOGRAPHIC TRANSPORT BAR (Play, Pause, Stop, Prev, Next, Shuffle, Repeat) */}
          <div className="electron-no-drag animate-cyber-panel absolute left-1/2 top-[41.2%] -translate-x-1/2 -translate-y-1/2 p-[1.5px] clip-cyber-btn bg-gradient-to-r from-cyan-400 via-pink-500 to-cyan-400 shadow-[0_0_24px_rgba(0,240,255,0.45)]">
            <div className="flex items-center gap-1 px-2 py-1.5 clip-cyber-btn bg-[#060913]/92 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setShuffle((s) => !s)}
                title="Casuale"
                aria-label="Casuale"
                className={`p-1.5 rounded transition-colors cursor-pointer ${
                  shuffle ? 'bg-cyan-500/25 text-cyan-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handlePrev}
                title="Precedente"
                aria-label="Traccia precedente"
                className="p-1.5 rounded text-slate-200 hover:text-cyan-300 hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => void handleTogglePlay()}
                title={isPlaying ? 'Pausa' : 'Riproduci'}
                aria-label={isPlaying ? 'Pausa' : 'Riproduci'}
                className="px-3 py-1.5 clip-cyber-btn bg-gradient-to-r from-cyan-400 to-sky-500 hover:from-cyan-300 hover:to-sky-400 text-slate-950 font-cyber font-bold text-xs flex items-center gap-1 shadow-[0_0_12px_rgba(0,240,255,0.65)] cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                <span>{isPlaying ? 'PAUSA' : 'PLAY'}</span>
              </button>

              <button
                type="button"
                onClick={handleStop}
                title="Stop"
                aria-label="Stop"
                className="p-1.5 rounded text-slate-200 hover:text-pink-400 hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>

              <button
                type="button"
                onClick={handleNext}
                title="Successiva"
                aria-label="Traccia successiva"
                className="p-1.5 rounded text-slate-200 hover:text-cyan-300 hover:bg-slate-800/70 transition-colors cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))}
                title={`Ripeti: ${repeat}`}
                aria-label="Modalità ripetizione"
                className={`p-1.5 rounded transition-colors cursor-pointer ${
                  repeat !== 'off' ? 'bg-cyan-500/25 text-cyan-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                {repeat === 'one' ? <Repeat1 className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* D. HOLOGRAPHIC PLAYLIST / 5-BAND EQ DRAWER OVER THE RGB KEYBOARD */}
          {drawerTab && (
            <div className="electron-no-drag animate-cyber-panel absolute right-[2%] bottom-[4%] w-[47%] clip-cyber-hud p-[1.5px] bg-gradient-to-br from-cyan-400/85 via-slate-700 to-pink-500/85 shadow-[0_14px_34px_rgba(0,0,0,0.9)]">
              <div className="clip-cyber-hud bg-[#060913]/94 backdrop-blur-md p-2.5">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-800">
                  <span className="font-cyber text-[11px] font-bold text-cyan-300 tracking-wide">
                    {drawerTab === 'playlist' ? `PLAYLIST (${tracks.length})` : 'EQUALIZZATORE 5-BANDE'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrawerTab(null)}
                    aria-label="Chiudi pannello"
                    className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {drawerTab === 'playlist' ? (
                  <div className="mt-1.5 h-28 overflow-y-auto cyber-scroll pr-1 space-y-1">
                    {tracks.map((track, idx) => {
                      const active = track.id === currentTrackId;
                      return (
                        <div
                          key={track.id}
                          className={`group flex items-center justify-between gap-1.5 px-2 py-1 rounded text-[11px] ${
                            active
                              ? 'bg-cyan-500/20 border border-cyan-400/50 text-white'
                              : 'hover:bg-slate-800/70 text-slate-300'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => void selectAndPlayTrack(track, true)}
                            className="flex-1 min-w-0 flex items-center gap-1.5 text-left cursor-pointer"
                          >
                            <span className="font-mono-tech text-[10px] text-slate-500">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="truncate font-medium">{track.title}</span>
                          </button>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono-tech text-[10px] text-slate-400">
                              {formatTime(track.duration)}
                            </span>
                            {track.kind === 'file' && (
                              <button
                                type="button"
                                onClick={() => handleRemoveTrack(track.id)}
                                aria-label={`Rimuovi ${track.title}`}
                                className="text-slate-500 hover:text-pink-400 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-2 h-28 flex flex-col justify-between">
                    <div className="flex flex-wrap gap-1">
                      {Object.keys(EQ_PRESETS).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleApplyPreset(preset)}
                          className={`px-2 py-0.5 text-[10px] rounded border cursor-pointer ${
                            activePreset === preset
                              ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                              : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {eqBands.map((band, idx) => (
                        <div
                          key={band.label}
                          className="flex flex-col items-center gap-1 bg-slate-900/80 border border-slate-800 rounded py-1.5 px-1"
                        >
                          <span className="font-mono-tech text-[9px] text-cyan-300">
                            {band.gain > 0 ? `+${band.gain}` : band.gain}
                          </span>
                          <input
                            type="range"
                            min={-12}
                            max={12}
                            step={1}
                            value={band.gain}
                            onChange={(e) => handleEqChange(idx, Number(e.target.value))}
                            aria-label={`EQ ${band.label}`}
                            className="cyber-range w-full"
                          />
                          <span className="font-mono-tech text-[9px] text-slate-400">{band.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          void handleAddFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}
