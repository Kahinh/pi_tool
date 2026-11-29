/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

// Configuration adaptée à Tauri 2 : port fixe, pas d'écran d'erreur masquant les logs Rust.
export default defineConfig({
  // Preact natif : JSX compilé vers preact (jsxImportSource dans tsconfig.json), sans couche
  // de compatibilité React.
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  build: {
    target: 'chrome105',
    sourcemap: false,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
