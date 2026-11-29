//! pi_tool — point d'entrée Tauri.
//!
//! Le Rust ne gère que la fenêtre (toujours au premier plan, position mémorisée), le raccourci
//! global, la zone de notification et deux réglages (`settings.rs`). Toute la logique (grille,
//! placement, PI, entraînement) est en TypeScript pur (`src/features/`). Aucune interaction avec
//! le jeu : le raccourci est observé, jamais envoyé.

mod main_window;
mod settings;
mod tray;

use std::sync::Mutex;

use main_window::MAIN_LABEL;
use tauri::{AppHandle, Manager, RunEvent, WindowEvent};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

/// Remplace le raccourci afficher / masquer. En cas d'échec (pris par une autre application),
/// l'ancien reste actif et la fonction renvoie `false`.
pub(crate) fn set_toggle_shortcut(app: &AppHandle, key: &str) -> bool {
    let gs = app.global_shortcut();
    let state = app.state::<settings::State>();
    let old = state.0.lock().map(|s| s.shortcut.clone()).unwrap_or_default();
    if old == key && gs.is_registered(key) {
        return true;
    }
    let _ = gs.unregister(old.as_str());
    match gs.register(key) {
        Ok(()) => true,
        Err(e) => {
            eprintln!("Raccourci {key} indisponible : {e}");
            let _ = gs.register(old.as_str());
            false
        }
    }
}

pub fn run() {
    tauri::Builder::default()
        // En premier : un 2e lancement réaffiche la fenêtre existante.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            main_window::show(app)
        }))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        main_window::toggle(app);
                    }
                })
                .build(),
        )
        .on_window_event(|window, event| {
            // Fermer la fenêtre principale quitte l'application (pas de processus sans fenêtre).
            if let WindowEvent::CloseRequested { .. } = event {
                if window.label() == MAIN_LABEL {
                    window.app_handle().exit(0);
                }
            }
        })
        .setup(|app| {
            let handle = app.handle();
            let current = settings::load(handle);
            // Un raccourci déjà pris par une autre application n'empêche pas le démarrage.
            if let Err(e) = app.global_shortcut().register(current.shortcut.as_str()) {
                eprintln!("Raccourci {} indisponible : {e}", current.shortcut);
            }
            if current.no_focus {
                main_window::set_steals_focus(handle, false);
            }
            if let Err(e) = tray::init(handle, &current) {
                eprintln!("{e}");
            }
            app.manage(settings::State(Mutex::new(current)));
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("échec du démarrage de pi_tool")
        .run(|_app, event| {
            // Sortie demandée par le système sans code (plus aucune fenêtre) : refusée.
            if let RunEvent::ExitRequested { code: None, api, .. } = event {
                api.prevent_exit();
            }
        });
}
