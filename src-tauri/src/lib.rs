//! pi_tool — point d'entrée Tauri.
//!
//! Le Rust ne gère que la fenêtre (toujours au premier plan, position mémorisée), le raccourci
//! global, la zone de notification, la mise à jour automatique (`updater.rs`, seule sortie réseau),
//! la capture ponctuelle de la fenêtre Dofus (`capture.rs`, à la demande) et trois réglages
//! (`settings.rs`). Toute la logique (grille,
//! placement, PI, entraînement) est en TypeScript pur (`src/features/`). Aucune action sur
//! le jeu : le raccourci est observé, jamais envoyé.

mod capture;
mod main_window;
mod settings;
mod tray;
mod updater;

use std::sync::Mutex;

use main_window::MAIN_LABEL;
use tauri::{AppHandle, Manager, RunEvent, WindowEvent};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use tauri_plugin_window_state::StateFlags;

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
        // Taille et position seulement : la visibilité est décidée par `setup` (jamais une fenêtre
        // restée invisible si l'on a quitté pendant qu'elle était masquée), et le plugin ne
        // prend pas le focus lui-même.
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION)
                .build(),
        )
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        main_window::toggle(app);
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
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
            // Un raccourci déjà pris par une autre application n'empêche pas le démarrage : l'infobulle
            // de l'icône le signale.
            let shortcut_ok = match app.global_shortcut().register(current.shortcut.as_str()) {
                Ok(()) => true,
                Err(e) => {
                    eprintln!("Raccourci {} indisponible : {e}", current.shortcut);
                    false
                }
            };
            if current.no_focus {
                main_window::set_steals_focus(handle, false);
            }
            if let Err(e) = tray::init(handle, &current, shortcut_ok) {
                eprintln!("{e}");
            }
            let current_auto_update = current.auto_update;
            app.manage(settings::State(Mutex::new(current)));
            // Exclue des captures d'écran (Windows : WDA_EXCLUDEFROMCAPTURE) : posée par-dessus le jeu,
            // elle n'apparaît pas dans la capture de l'identification automatique (capture.rs).
            if let Some(w) = app.get_webview_window(MAIN_LABEL) {
                if let Err(e) = w.set_content_protected(true) {
                    eprintln!("Exclusion des captures impossible : {e}");
                }
            }
            // Fenêtre créée invisible (tauri.conf.json) : affichée une fois position et focus réglés.
            main_window::show(handle);
            // Recherche de mise à jour au lancement, en tâche de fond (jamais en développement :
            // `npm run tauri dev` n'a pas d'installateur à remplacer).
            if current_auto_update && !cfg!(debug_assertions) {
                updater::spawn(handle, false);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![main_window::hide_main, capture::capture_game])
        .build(tauri::generate_context!())
        .expect("échec du démarrage de pi_tool")
        .run(|_app, event| {
            // Sortie demandée par le système sans code (plus aucune fenêtre) : refusée.
            if let RunEvent::ExitRequested { code: None, api, .. } = event {
                api.prevent_exit();
            }
        });
}
