// Pont « identification automatique » : capture de la fenêtre Dofus (commande Rust `capture_game`,
// invariant 1), une par passage tant que « Auto » est activé. Dans le navigateur (développement),
// une image choisie à la main la remplace, puis est réutilisée aux passages suivants (repli de
// développement seulement). Dans l'application, l'image reste en mémoire le temps de l'analyse,
// jamais conservée ni enregistrée.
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

/** Navigateur : image choisie au premier passage, réutilisée tant que « Auto » reste activé. */
let devImage: RgbaImage | null = null;

/**
 * Capture de la fenêtre Dofus (application) ou image choisie (navigateur). `first` : premier
 * passage depuis l'activation (le navigateur redemande une image).
 */
export async function captureGame(first: boolean): Promise<RgbaImage> {
  if (!IS_TAURI) {
    if (first || !devImage) devImage = await pickImage();
    return devImage;
  }
  const { invoke } = await import('@tauri-apps/api/core');
  return decodeCapture(await invoke<ArrayBuffer>('capture_game'));
}
