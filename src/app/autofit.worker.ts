// Calage automatique hors du fil de l'interface : la fenêtre reste réactive pendant le premier
// appui sur « Auto » (une à deux secondes). Reçoit l'image, renvoie le calage ou null.
import { autoFit, type Fit, type RgbaImage } from '../features/calibration';
import { MAP } from './data';

self.onmessage = (e: MessageEvent<RgbaImage>) => {
  const fit: Fit | null = MAP.ok ? autoFit(e.data, MAP.map) : null;
  self.postMessage(fit);
};
