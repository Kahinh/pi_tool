//! Fenêtre principale : afficher, masquer, basculer, focus. Elle est masquée, jamais détruite :
//! l'état de la page (cases placées, slider, zoom) reste en mémoire. Masquée, sa WebView est
//! mise au repos (Windows) : plus de rendu, minuteurs ralentis, page `hidden`.

use tauri::{AppHandle, Manager, WebviewWindow};

/// Libellé de la fenêtre (`tauri.conf.json`, `capabilities/default.json`).
pub const MAIN_LABEL: &str = "main";

/// Met la WebView au repos (ou la réveille avant d'afficher) : WebView2 cesse de peindre et
/// ralentit les minuteurs d'une page invisible. Repris de Map Traveller. Sans objet hors Windows.
#[cfg(windows)]
fn set_webview_visible(window: &WebviewWindow, visible: bool) {
    let result = window.with_webview(move |webview| {
        // SAFETY : appel COM sur le contrôleur WebView2 de cette fenêtre, exécuté par Tauri sur le
        // fil de l'interface, propriétaire du contrôleur.
        if let Err(e) = unsafe { webview.controller().SetIsVisible(visible) } {
            eprintln!("Visibilité de la WebView non modifiée : {e}");
        }
    });
    if let Err(e) = result {
        eprintln!("WebView inaccessible : {e}");
    }
}

#[cfg(not(windows))]
fn set_webview_visible(_window: &WebviewWindow, _visible: bool) {}

/// Affiche la fenêtre. Pas de `set_focus()` : sous Windows, son repli envoie une touche Alt
/// synthétique au premier plan (le jeu) — interdit (invariant 1). `show()` active déjà la
/// fenêtre quand Windows l'autorise (et pas du tout si elle n'est pas focusable).
pub fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(MAIN_LABEL) {
        set_webview_visible(&w, true);
        let _ = w.unminimize();
        let _ = w.show();
    }
}

pub fn hide(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(MAIN_LABEL) {
        let _ = w.hide();
        set_webview_visible(&w, false);
    }
}

pub fn toggle(app: &AppHandle) {
    let Some(w) = app.get_webview_window(MAIN_LABEL) else {
        return;
    };
    let visible = w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(false);
    if visible {
        hide(app);
    } else {
        show(app);
    }
}

/// `false` : la fenêtre reçoit les clics sans devenir active (Windows : `WS_EX_NOACTIVATE`),
/// le clavier reste au jeu. `true` : fenêtre normale (défaut).
pub fn set_steals_focus(app: &AppHandle, steals: bool) {
    if let Some(w) = app.get_webview_window(MAIN_LABEL) {
        if let Err(e) = w.set_focusable(steals) {
            eprintln!("Réglage du focus impossible : {e}");
        }
    }
}

/// Bouton « Masquer » de la barre de titre : même chemin que le raccourci (mise au repos).
#[tauri::command]
pub fn hide_main(app: AppHandle) {
    hide(&app);
}
