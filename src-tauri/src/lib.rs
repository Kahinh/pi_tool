//! pi_tool — point d'entrée Tauri.
//!
//! Le Rust ne gère que la fenêtre (toujours au premier plan, position mémorisée), le raccourci
//! global et la zone de notification. Toute la logique (grille, placement, PI) est en
//! TypeScript pur (`src/features/`). Aucune interaction avec le jeu.

mod main_window;
mod tray;

use main_window::MAIN_LABEL;
use tauri::{Manager, RunEvent, WindowEvent};

/// Raccourci global afficher / masquer (observé seulement : aucune touche n'est envoyée).
pub const TOGGLE_SHORTCUT: &str = "Ctrl+Alt+H";

pub fn run() {
    use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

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
            // Un raccourci déjà pris par une autre application n'empêche pas le démarrage.
            if let Err(e) = app.global_shortcut().register(TOGGLE_SHORTCUT) {
                eprintln!("Raccourci {TOGGLE_SHORTCUT} indisponible : {e}");
            }
            if let Err(e) = tray::init(app.handle()) {
                eprintln!("{e}");
            }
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
