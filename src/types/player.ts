export interface Track {
  id: string;
  title: string;
  artist: string;
  duration: number;
  kind: 'synth' | 'file';
  url?: string;
  formatLabel: string;
  bpm?: number;
  synthPresetIndex?: number;
}

export type RepeatMode = 'off' | 'all' | 'one';

export interface EqBand {
  frequency: number;
  label: string;
  gain: number; // -12 to +12 dB
}

export interface ElectronAPI {
  isElectron: boolean;
  setSize: (width: number, height: number) => Promise<void>;
  minimize: () => Promise<void>;
  close: () => Promise<void>;
  toggleAlwaysOnTop: () => Promise<boolean>;
  getAlwaysOnTop: () => Promise<boolean>;
  openExternal: (url: string) => Promise<void>;
  onAlwaysOnTopChanged: (callback: (value: boolean) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
