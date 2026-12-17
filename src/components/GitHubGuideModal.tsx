import { Check, Copy, ExternalLink, Github, Terminal, X } from 'lucide-react';
import { useState } from 'react';

interface GitHubGuideModalProps {
  onClose: () => void;
}

const GIT_COMMANDS = `git init
git add .
git commit -m "G-AMP CyberDeck Windows Electron Player"
git branch -M main
git remote add origin https://github.com/TUO-UTENTE/g-amp-cyberdeck.git
git push -u origin main`;

export function GitHubGuideModal({ onClose }: GitHubGuideModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(GIT_COMMANDS);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-guide-title"
    >
      <div className="relative w-full max-w-xl bg-[#0c101a] border border-cyan-500/40 clip-cyber-chassis p-6 shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 id="github-guide-title" className="font-cyber text-xl font-bold text-white tracking-wide">
              Build automatica .EXE con GitHub Actions
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Il progetto include già Electron, configurazione Installer/Portable e workflow GitHub Actions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra guida GitHub"
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800/80 rounded transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm text-slate-300">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-slate-900/70 border border-slate-800 p-3 rounded">
              <div className="font-semibold text-cyan-300 mb-1">File Electron pronti</div>
              <div className="font-mono-tech text-slate-400 space-y-0.5">
                <div>electron/main.cjs</div>
                <div>electron/preload.cjs</div>
                <div>electron-builder.yml</div>
                <div>electron/assets/icon.png</div>
              </div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 p-3 rounded">
              <div className="font-semibold text-pink-400 mb-1">Workflow automatico Windows</div>
              <div className="font-mono-tech text-slate-400 space-y-0.5">
                <div>.github/workflows/build-windows-exe.yml</div>
                <div className="text-slate-500 pt-1">Output: Installer + Portable .exe</div>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-2 font-medium text-slate-200">
                <Terminal className="w-4 h-4 text-cyan-400" />
                1. Carica il codice su GitHub
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiato' : 'Copia comandi'}
              </button>
            </div>
            <pre className="bg-[#06080f] border border-slate-800 rounded p-3 text-xs font-mono-tech text-cyan-200 overflow-x-auto leading-relaxed">
              {GIT_COMMANDS}
            </pre>
          </div>

          <div className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
            <p>
              <strong className="text-white">2. Compilazione automatica:</strong> ogni push su{' '}
              <code className="text-cyan-300">main</code> avvia automaticamente{' '}
              <code className="text-cyan-300">windows-latest</code> su GitHub Actions.
            </p>
            <p>
              <strong className="text-white">3. Scarica l&apos;.EXE:</strong> apri la tab{' '}
              <strong className="text-cyan-300">Actions</strong> su GitHub, seleziona l&apos;ultima esecuzione e
              scarica l&apos;artifact <strong className="text-white">G-AMP-CyberDeck-Windows-EXE</strong>.
            </p>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <a
            href="https://golookshop.it"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-pink-600 to-cyan-600 hover:from-pink-500 hover:to-cyan-500 clip-cyber-btn transition-all"
          >
            Visita GolookShop.it
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Github className="w-4 h-4" />
              Pronto per il push
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded transition-colors cursor-pointer"
            >
              Chiudi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
