import { memo } from '../lib/memo';
import { closeWindow, hideWindow } from '../lib/tauri/window';

export type Mode = 'helper' | 'practice';

interface Props {
  mode: Mode;
  onMode: (mode: Mode) => void;
  /** Faux si la carte ou la règle ne sont pas utilisables : l'onglet Practice est grisé. */
  practiceAvailable: boolean;
}

const TABS: { mode: Mode; label: string }[] = [
  { mode: 'helper', label: 'Combat' },
  { mode: 'practice', label: 'Practice' },
];

/** Barre de titre maison (fenêtre sans décorations) : glisser pour déplacer, onglets, masquer, quitter. */
export const TitleBar = memo(function TitleBar({ mode, onMode, practiceAvailable }: Props) {
  return (
    <header className="titlebar" data-tauri-drag-region>
      <span className="titlebar__name" data-tauri-drag-region>
        pi_tool
      </span>
      <nav className="tabs" data-tauri-drag-region>
        {TABS.map((t) => (
          <button
            key={t.mode}
            type="button"
            className={t.mode === mode ? 'tabs__tab tabs__tab--active' : 'tabs__tab'}
            aria-pressed={t.mode === mode}
            disabled={t.mode === 'practice' && !practiceAvailable}
            onClick={() => onMode(t.mode)}
          >
            {t.label}
          </button>
        ))}
      </nav>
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
});
