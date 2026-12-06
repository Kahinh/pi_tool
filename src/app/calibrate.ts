// Lance le calage automatique dans un Worker ; repli sur le fil principal si le Worker ne peut
// pas démarrer (navigateur ancien, politique de sécurité).
import { autoFit, type Fit, type RgbaImage } from '../features/calibration';
import type { ArenaMap } from '../features/map';

export function calibrate(img: RgbaImage, map: ArenaMap): Promise<Fit | null> {
  let worker: Worker;
  try {
    worker = new Worker(new URL('./autofit.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return Promise.resolve(autoFit(img, map));
  }
  return new Promise((resolve) => {
    const done = (fit: Fit | null) => {
      worker.terminate();
      resolve(fit);
    };
    worker.onmessage = (e: MessageEvent<Fit | null>) => done(e.data);
    worker.onerror = () => done(autoFit(img, map));
    // Copie des pixels (l'image n'est plus utile ici, mais `data` peut être une vue partagée).
    worker.postMessage({ width: img.width, height: img.height, data: Uint8ClampedArray.from(img.data) });
  });
}
