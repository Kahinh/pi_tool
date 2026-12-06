import { describe, expect, it } from 'vitest';
import { decodeCapture } from '../src/lib/tauri/capture';

describe('réponse de capture_game', () => {
  it('largeur, hauteur puis RGBA (format de capture.rs)', () => {
    const bytes = new Uint8Array([2, 0, 0, 0, 1, 0, 0, 0, 3, 2, 1, 255, 6, 5, 4, 255]);
    const img = decodeCapture(bytes.buffer);
    expect([img.width, img.height]).toEqual([2, 1]);
    expect(Array.from(img.data)).toEqual([3, 2, 1, 255, 6, 5, 4, 255]);
  });
  it('taille incohérente : refusée', () => {
    expect(() => decodeCapture(new Uint8Array([2, 0, 0, 0, 2, 0, 0, 0, 1, 2, 3, 4]).buffer)).toThrow();
  });
});
