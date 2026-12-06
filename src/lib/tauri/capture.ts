// Pont « identification automatique » : capture ponctuelle de la fenêtre Dofus (commande Rust
// `capture_game`, invariant 1). Dans le navigateur (développement), une image choisie à la main
// la remplace. L'image reste en mémoire le temps de l'analyse, jamais enregistrée.
import type { RgbaImage } from '../../features/calibration';
import { IS_TAURI } from './env';

/** Décode la réponse de `capture_game` : largeur, hauteur (u32 LE), puis pixels RGBA. */
export function decodeCapture(buf: ArrayBuffer): RgbaImage {
  const view = new DataView(buf);
  const width = view.getUint32(0, true);
  const height = view.getUint32(4, true);
  const data = new Uint8ClampedArray(buf, 8);
  if (data.length !== width * height * 4) throw new Error('Capture illisible.');
  return { width, height, data };
}

/** Navigateur : choisir une capture d'écran (le sélecteur doit s'ouvrir pendant le clic). */
function pickImage(): Promise<RgbaImage> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.addEventListener('cancel', () => reject(new Error('Aucune image choisie.')));
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return reject(new Error('Aucune image choisie.'));
      try {
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        resolve(ctx.getImageData(0, 0, canvas.width, canvas.height));
      } catch {
        reject(new Error('Image illisible.'));
      }
    };
    input.click();
  });
}

/** Capture de la fenêtre Dofus (application) ou image choisie (navigateur). */
export async function captureGame(): Promise<RgbaImage> {
  if (!IS_TAURI) return pickImage();
  const { invoke } = await import('@tauri-apps/api/core');
  return decodeCapture(await invoke<ArrayBuffer>('capture_game'));
}
