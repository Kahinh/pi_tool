//! Fenêtre principale : afficher, masquer, basculer. Elle est masquée, jamais détruite : l'état
//! de la page (cases placées, slider, zoom) reste en mémoire.

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Manager};

/// Libellé de la fenêtre (`tauri.conf.json`, `capabilities/default.json`).
pub const MAIN_LABEL: &str = "main";

/// Faux quand la fenêtre est réglée « ne pas prendre le focus » (menu de notification).
static STEALS_FOCUS: AtomicBool = AtomicBool::new(true);

pub fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(MAIN_LABEL) {
        let _ = w.unminimize();
        let _ = w.show();
        // Fenêtre non activable : l'afficher sans prendre le focus du jeu.
        if STEALS_FOCUS.load(Ordering::Relaxed) {
            let _ = w.set_focus();
        }
    }
}

/// `false` : la fenêtre reçoit les clics sans devenir active (Windows : `WS_EX_NOACTIVATE`),
/// le clavier reste au jeu. `true` : fenêtre normale (défaut).
pub fn set_steals_focus(app: &AppHandle, steals: bool) {
    if let Some(w) = app.get_webview_window(MAIN_LABEL) {
        match w.set_focusable(steals) {
            Ok(()) => STEALS_FOCUS.store(steals, Ordering::Relaxed),
            Err(e) => eprintln!("Réglage du focus impossible : {e}"),
        }
    }
}

pub fn toggle(app: &AppHandle) {
    let Some(w) = app.get_webview_window(MAIN_LABEL) else {
        return;
    };
    let visible = w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(false);
    if visible {
        let _ = w.hide();
    } else {
        show(app);
    }
}
