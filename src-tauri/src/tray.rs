//! Icône de la zone de notification : clic gauche = afficher / masquer ; menu Afficher,
//! Raccourci (choix mémorisé), « Ne pas prendre le focus du jeu », mise à jour (automatique
//! mémorisée, recherche à la demande et son état), Quitter.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::menu::{CheckMenuItem, Menu, MenuEvent, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Wry};
use tauri_plugin_global_shortcut::GlobalShortcutExt;

use crate::{main_window, settings, updater};

const MENU_SHOW: &str = "show";
const MENU_NO_FOCUS: &str = "no-focus";
const MENU_QUIT: &str = "quit";
const MENU_AUTO_UPDATE: &str = "auto-update";
const MENU_CHECK_UPDATE: &str = "check-update";
const SHORTCUT_PREFIX: &str = "shortcut:";

/// Un second clic gauche reçu avant ce délai est ignoré : un double-clic n'affiche pas puis
/// ne remasque pas aussitôt la fenêtre.
const CLICK_DEBOUNCE: Duration = Duration::from_millis(400);
static LAST_CLICK: Mutex<Option<Instant>> = Mutex::new(None);

/// Vrai si un clic à `now` doit agir, le précédent ayant eu lieu à `previous` (pur, testé).
fn accepts_click(previous: Option<Instant>, now: Instant) -> bool {
    previous.is_none_or(|at| now.saturating_duration_since(at) >= CLICK_DEBOUNCE)
}

fn tooltip(shortcut: &str, ok: bool) -> String {
    if ok {
        format!("pi_tool ({shortcut})")
    } else {
        format!("pi_tool (raccourci {shortcut} indisponible)")
    }
}

/// Entrées du menu dont l'état change après sa création.
struct Items {
    shortcuts: Vec<CheckMenuItem<Wry>>,
    no_focus: CheckMenuItem<Wry>,
    auto_update: CheckMenuItem<Wry>,
}

/// Entrée « Rechercher une mise à jour », dont le libellé dit l'état de la recherche.
struct UpdateItem(MenuItem<Wry>);

/// Affiche l'état de la mise à jour dans le menu (et dans l'infobulle pendant l'installation).
pub fn set_update_status(app: &AppHandle, status: &updater::Status) {
    if let Some(item) = app.try_state::<UpdateItem>() {
        let _ = item.0.set_text(updater::label(status));
        let _ = item.0.set_enabled(!matches!(
            status,
            updater::Status::Checking | updater::Status::Installing(_)
        ));
    }
    let Some(tray) = app.tray_by_id("pi-tool") else { return };
    let text = if let updater::Status::Installing(_) = status {
        format!("pi_tool — {}", updater::label(status))
    } else {
        // Infobulle habituelle (raccourci actif ou indisponible).
        let shortcut = app
            .state::<settings::State>()
            .0
            .lock()
            .map(|s| s.shortcut.clone())
            .unwrap_or_default();
        let ok = app.global_shortcut().is_registered(shortcut.as_str());
        tooltip(&shortcut, ok)
    };
    let _ = tray.set_tooltip(Some(text));
}

pub fn init(app: &AppHandle, current: &settings::Settings, shortcut_ok: bool) -> Result<(), String> {
    let err = |e: tauri::Error| format!("Zone de notification impossible : {e}");
    let show = MenuItem::with_id(app, MENU_SHOW, "Afficher", true, None::<&str>).map_err(err)?;
    let shortcut_items = settings::SHORTCUTS
        .iter()
        .map(|k| {
            let id = format!("{SHORTCUT_PREFIX}{k}");
            CheckMenuItem::with_id(app, id, *k, true, shortcut_ok && *k == current.shortcut, None::<&str>)
        })
        .collect::<Result<Vec<_>, _>>()
        .map_err(err)?;
    let refs: Vec<&dyn tauri::menu::IsMenuItem<Wry>> = shortcut_items
        .iter()
        .map(|i| i as &dyn tauri::menu::IsMenuItem<Wry>)
        .collect();
    let shortcuts = Submenu::with_items(app, "Raccourci afficher / masquer", true, &refs).map_err(err)?;
    let no_focus = CheckMenuItem::with_id(
        app,
        MENU_NO_FOCUS,
        "Ne pas prendre le focus du jeu",
        true,
        current.no_focus,
        None::<&str>,
    )
    .map_err(err)?;
    let auto_update = CheckMenuItem::with_id(
        app,
        MENU_AUTO_UPDATE,
        "Mise à jour automatique au lancement",
        true,
        current.auto_update,
        None::<&str>,
    )
    .map_err(err)?;
    let check_update = MenuItem::with_id(
        app,
        MENU_CHECK_UPDATE,
        updater::label(&updater::Status::Idle),
        true,
        None::<&str>,
    )
    .map_err(err)?;
    let sep = PredefinedMenuItem::separator(app).map_err(err)?;
    let sep2 = PredefinedMenuItem::separator(app).map_err(err)?;
    let quit = MenuItem::with_id(app, MENU_QUIT, "Quitter", true, None::<&str>).map_err(err)?;
    let menu = Menu::with_items(
        app,
        &[
            &show,
            &shortcuts,
            &no_focus,
            &sep,
            &auto_update,
            &check_update,
            &sep2,
            &quit,
        ],
    )
    .map_err(err)?;
    app.manage(UpdateItem(check_update));
    let items = Items {
        shortcuts: shortcut_items,
        no_focus,
        auto_update,
    };

    let mut builder = TrayIconBuilder::with_id("pi-tool")
        .tooltip(tooltip(&current.shortcut, shortcut_ok))
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| on_menu_event(app, &event, &items))
        .on_tray_icon_event(on_tray_icon_event);
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app).map(|_| ()).map_err(err)
}

fn on_menu_event(app: &AppHandle, event: &MenuEvent, items: &Items) {
    let id = event.id().0.as_str();
    match id {
        MENU_SHOW => main_window::show(app),
        MENU_QUIT => app.exit(0),
        // La case est déjà basculée par le menu : on applique et on mémorise son nouvel état.
        MENU_NO_FOCUS => {
            let checked = items.no_focus.is_checked().unwrap_or(false);
            main_window::set_steals_focus(app, !checked);
            update(app, |s| s.no_focus = checked);
        }
        MENU_AUTO_UPDATE => {
            let checked = items.auto_update.is_checked().unwrap_or(true);
            update(app, |s| s.auto_update = checked);
        }
        MENU_CHECK_UPDATE => updater::spawn(app, true),
        _ => {
            let Some(key) = id.strip_prefix(SHORTCUT_PREFIX) else {
                return;
            };
            let applied = crate::set_toggle_shortcut(app, key);
            if applied {
                update(app, |s| s.shortcut = key.to_string());
                if let Some(tray) = app.tray_by_id("pi-tool") {
                    let _ = tray.set_tooltip(Some(tooltip(key, true)));
                }
            }
            // Une seule case cochée : celle du raccourci réellement actif.
            let active = app
                .state::<settings::State>()
                .0
                .lock()
                .map(|s| s.shortcut.clone())
                .unwrap_or_default();
            for item in &items.shortcuts {
                let _ = item.set_checked(item.id().0.strip_prefix(SHORTCUT_PREFIX) == Some(active.as_str()));
            }
        }
    }
}

fn update(app: &AppHandle, change: impl FnOnce(&mut settings::Settings)) {
    let state = app.state::<settings::State>();
    let Ok(mut s) = state.0.lock() else { return };
    change(&mut s);
    settings::save(app, &s);
}

fn on_tray_icon_event(tray: &TrayIcon, event: TrayIconEvent) {
    if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        ..
    } = event
    {
        let now = Instant::now();
        let Ok(mut last) = LAST_CLICK.lock() else { return };
        let accepted = accepts_click(*last, now);
        *last = Some(now);
        drop(last);
        if accepted {
            main_window::toggle(tray.app_handle());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn quick_second_click_is_ignored() {
        let t = Instant::now();
        assert!(accepts_click(None, t));
        assert!(!accepts_click(Some(t), t + Duration::from_millis(200)));
        assert!(accepts_click(Some(t), t + CLICK_DEBOUNCE));
    }

    #[test]
    fn tooltip_says_when_shortcut_is_unavailable() {
        assert_eq!(tooltip("F9", true), "pi_tool (F9)");
        assert!(tooltip("F9", false).contains("indisponible"));
    }
}
