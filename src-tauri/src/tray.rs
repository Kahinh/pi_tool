//! Icône de la zone de notification : clic gauche = afficher / masquer ; menu Afficher,
//! « Ne pas prendre le focus du jeu » (case à cocher), Quitter.

use tauri::menu::{CheckMenuItem, Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::AppHandle;

use crate::main_window;

const MENU_SHOW: &str = "tray-show";
const MENU_NO_FOCUS: &str = "tray-no-focus";
const MENU_QUIT: &str = "tray-quit";

pub fn init(app: &AppHandle) -> Result<(), String> {
    let err = |e: tauri::Error| format!("Zone de notification impossible : {e}");
    let show = MenuItem::with_id(app, MENU_SHOW, "Afficher", true, None::<&str>).map_err(err)?;
    // Option expérimentale, désactivée par défaut (non mémorisée) : à valider sous Windows avant
    // d'en faire le comportement normal (docs/recette.md).
    let no_focus = CheckMenuItem::with_id(
        app,
        MENU_NO_FOCUS,
        "Ne pas prendre le focus du jeu (expérimental)",
        true,
        false,
        None::<&str>,
    )
    .map_err(err)?;
    let sep = PredefinedMenuItem::separator(app).map_err(err)?;
    let quit = MenuItem::with_id(app, MENU_QUIT, "Quitter", true, None::<&str>).map_err(err)?;
    let menu = Menu::with_items(app, &[&show, &no_focus, &sep, &quit]).map_err(err)?;
    let no_focus_item = no_focus.clone();
    let mut builder = TrayIconBuilder::with_id("pi-tool")
        .tooltip("pi_tool")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| on_menu_event(app, event, &no_focus_item))
        .on_tray_icon_event(on_tray_icon_event);
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app).map(|_| ()).map_err(err)
}

fn on_menu_event(app: &AppHandle, event: MenuEvent, no_focus: &CheckMenuItem<tauri::Wry>) {
    match event.id().0.as_str() {
        MENU_SHOW => main_window::show(app),
        // La case est déjà basculée par le menu : on applique son nouvel état.
        MENU_NO_FOCUS => main_window::set_steals_focus(app, !no_focus.is_checked().unwrap_or(false)),
        MENU_QUIT => app.exit(0),
        _ => {}
    }
}

fn on_tray_icon_event(tray: &TrayIcon, event: TrayIconEvent) {
    if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        ..
    } = event
    {
        main_window::toggle(tray.app_handle());
    }
}
