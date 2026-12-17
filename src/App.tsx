import { useCallback, useEffect, useState } from 'react';
import { CyberAmpPlayer } from './components/CyberAmpPlayer';
import { GitHubGuideModal } from './components/GitHubGuideModal';

export default function App() {
  const isElectron = Boolean(window.electronAPI?.isElectron);

  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [showGitHubModal, setShowGitHubModal] = useState(false);

  useEffect(() => {
    if (isElectron) {
      document.body.classList.add('is-electron');
    } else {
      document.body.classList.remove('is-electron');
    }
  }, [isElectron]);

  const handleDragDelta = useCallback((dx: number, dy: number) => {
    setOffset((prev) => ({
      x: Math.max(-420, Math.min(420, prev.x + dx)),
      y: Math.max(-240, Math.min(240, prev.y + dy)),
    }));
  }, []);

  if (isElectron) {
    return (
      <main className="w-full h-full flex items-center justify-center bg-transparent">
        <CyberAmpPlayer isElectron={true} />
      </main>
    );
  }

  return (
    <main className="relative w-full h-full flex items-center justify-center preview-studio-bg overflow-hidden">
      <div
        className="relative z-10 transition-transform duration-75"
        style={{
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        }}
      >
        <CyberAmpPlayer
          isElectron={false}
          onDragDelta={handleDragDelta}
          onOpenGitHubGuide={() => setShowGitHubModal(true)}
        />
      </div>

      {showGitHubModal && <GitHubGuideModal onClose={() => setShowGitHubModal(false)} />}
    </main>
  );
}
