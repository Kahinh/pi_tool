// Pont fenêtre : masquer, fermer. Sans effet dans le navigateur.
import { IS_TAURI } from './env';

/** Masque la fenêtre et met sa WebView au repos (commande Rust `hide_main`). */
export async function hideWindow(): Promise<void> {
  if (!IS_TAURI) return;
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('hide_main');
}

/** Fermer = quitter l'application (géré côté Rust, `lib.rs`). */
export async function closeWindow(): Promise<void> {
  if (!IS_TAURI) return;
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  await getCurrentWindow().close();
}

/** Charge le pont Tauri pendant un temps mort : le premier clic sur Masquer est immédiat. */
export function preloadWindowApi(): void {
  if (!IS_TAURI) return;
  const load = () => void Promise.all([import('@tauri-apps/api/core'), import('@tauri-apps/api/window')]);
  if ('requestIdleCallback' in window) window.requestIdleCallback(load);
  else setTimeout(load, 500);
}
