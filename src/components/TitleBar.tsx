import { closeWindow, hideWindow } from '../lib/tauri/window';

/** Barre de titre maison (fenêtre sans décorations) : glisser pour déplacer, masquer, quitter. */
export function TitleBar() {
  return (
    <header className="titlebar" data-tauri-drag-region>
      <span className="titlebar__name" data-tauri-drag-region>
        pi_tool
      </span>
      <div className="titlebar__actions">
        <button type="button" className="titlebar__btn" title="Masquer (raccourci : voir la zone de notification)" onClick={() => void hideWindow()}>
          –
        </button>
        <button type="button" className="titlebar__btn titlebar__btn--close" title="Quitter" onClick={() => void closeWindow()}>
          ×
        </button>
      </div>
    </header>
  );
}
