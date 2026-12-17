# G-AMP CyberDeck — Floating Windows Amp Player

Riproduttore musicale **stile amplificatore cyberpunk** trasparente e fluttuante per Windows (Electron + React + Web Audio API).

## Caratteristiche principali
- **Finestra fluttuante senza sfondo**: su Windows appare esclusivamente la scocca dell'amplificatore con trasparenza reale (`transparent: true`, `frame: false`).
- **Attivazione dalla "G" frontale**: all'avvio mostra il modulo compatto con la **G** illuminata al centro; premendo sulla **G** si aprono con animazione cyberpunk tutti i comandi del player.
- **Motore Audio reale (Web Audio API)**:
  - Spettro di frequenza FFT a 32 bande in tempo reale + oscilloscopio
  - Equalizzatore grafico a 5 bande (`60Hz`, `230Hz`, `910Hz`, `3.6kHz`, `14kHz`) + `Bass Boost`
  - Supporto Drag & Drop e caricamento file audio locali (`MP3`, `WAV`, `OGG`, `FLAC`, `M4A`)
  - 4 tracce synthwave cyberpunk integrate pronte all'ascolto immediato
- **Pulsante diretto GolookShop.it**: integrato sul pannello frontale per aprire `https://golookshop.it`.
- **Sempre in primo piano (Pin)**, minimizzazione nella System Tray di Windows e trascinamento libero sullo schermo.

---

## Come ottenere il file `.exe` automaticamente con GitHub Actions

1. **Carica questo progetto su GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: G-AMP CyberDeck"
   git branch -M main
   git remote add origin https://github.com/<TUO-UTENTE>/<TUO-REPO>.git
   git push -u origin main
   ```
2. **Avvio automatico della build**:
   - Appena fai push su `main` (oppure dalla tab **Actions** su GitHub cliccando **"Run workflow"**), GitHub Actions eseguirà il workflow `.github/workflows/build-windows-exe.yml` su Windows.
3. **Scarica l'`.exe`**:
   - Vai nella tab **Actions** del tuo repository su GitHub, apri l'ultima run completata e scarica l'artifact **`G-AMP-CyberDeck-Windows-EXE`** contenente sia:
     - `G-AMP-CyberDeck-Portable-1.0.0-x64.exe` (eseguibile portatile immediato senza installazione)
     - `G-AMP-CyberDeck-1.0.0-x64-win.exe` (installer Windows NSIS con collegamento Desktop)
   - Opzionale: se fai push di un tag (`git tag v1.0.0 && git push origin v1.0.0`), GitHub creerà automaticamente una **Release** pubblica con i file `.exe` allegati.

---

## Sviluppo locale su Windows
```bash
npm install
npm run build
npm run electron:dev
```
Per generare l'`.exe` localmente su Windows:
```bash
npm run electron:build
```
L'eseguibile verrà salvato nella cartella `release/`.
