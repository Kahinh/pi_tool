//! Fenêtre principale : afficher, masquer, basculer. Elle est masquée, jamais détruite : l'état
//! de la page (cases placées, slider, zoom) reste en mémoire.

use tauri::{AppHandle, Manager};

/// Libellé de la fenêtre (`tauri.conf.json`, `capabilities/default.json`).
pub const MAIN_LABEL: &str = "main";

pub fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(MAIN_LABEL) {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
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
