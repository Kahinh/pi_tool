import { memo } from '../lib/memo';
import { closeWindow, hideWindow } from '../lib/tauri/window';

export type Mode = 'helper' | 'practice';

interface Props {
  mode: Mode;
  onMode: (mode: Mode) => void;
  /** Faux si la carte ou la règle ne sont pas utilisables : l'onglet Practice est grisé. */
  practiceAvailable: boolean;
  /** Mémo des PI ouvert (#38). */
  memoOpen: boolean;
  onMemo: () => void;
}

const TABS: { mode: Mode; label: string }[] = [
  { mode: 'helper', label: 'Combat' },
  { mode: 'practice', label: 'Practice' },
];

/** Barre de titre maison (fenêtre sans décorations) : glisser pour déplacer, onglets, masquer, quitter. */
export const TitleBar = memo(function TitleBar({ mode, onMode, practiceAvailable, memoOpen, onMemo }: Props) {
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
            className={t.mode === mode ? 'btn tabs__tab tabs__tab--active' : 'btn tabs__tab'}
            aria-pressed={t.mode === mode}
            disabled={t.mode === 'practice' && !practiceAvailable}
            onClick={() => onMode(t.mode)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <span className="titlebar__spacer" data-tauri-drag-region />
      <button
        type="button"
        className="btn titlebar__memo"
        aria-pressed={memoOpen}
        aria-expanded={memoOpen}
        disabled={mode !== 'helper'}
        title={mode === 'helper' ? 'Mémo : où taper selon ses PV' : 'Mémo indisponible en Practice'}
        onClick={onMemo}
      >
        Mémo
        <svg className="titlebar__chevron" width="9" height="6" viewBox="0 0 9 6" aria-hidden="true">
          <path d={memoOpen ? 'M1 5L4.5 1.5L8 5' : 'M1 1L4.5 4.5L8 1'} />
        </svg>
      </button>
      <div className="titlebar__actions">
        <button
          type="button"
          className="titlebar__btn"
          aria-label="Masquer"
          title="Masquer (raccourci : voir la zone de notification)"
          onClick={() => void hideWindow()}
        >
          –
        </button>
        <button type="button" className="titlebar__btn titlebar__btn--close" aria-label="Quitter" title="Quitter" onClick={() => void closeWindow()}>
          ×
        </button>
      </div>
    </header>
  );
});
