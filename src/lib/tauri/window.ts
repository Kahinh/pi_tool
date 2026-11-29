// Pont fenêtre : masquer, fermer. Sans effet dans le navigateur.
import { IS_TAURI } from './env';

async function current() {
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  return getCurrentWindow();
}

/** Masque la fenêtre (le raccourci global ou l'icône de notification la réaffichent). */
export async function hideWindow(): Promise<void> {
  if (IS_TAURI) await (await current()).hide();
}

/** Fermer = quitter l'application (géré côté Rust, `lib.rs`). */
export async function closeWindow(): Promise<void> {
  if (IS_TAURI) await (await current()).close();
}
