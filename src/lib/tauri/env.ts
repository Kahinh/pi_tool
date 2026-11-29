// Vrai dans l'application installée (Tauri), faux dans le navigateur (`npm run dev`, tests).
export const IS_TAURI = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
