//! Icône de la zone de notification : clic gauche = afficher / masquer, menu Afficher / Quitter.

use tauri::menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::AppHandle;

use crate::main_window;

const MENU_SHOW: &str = "tray-show";
const MENU_QUIT: &str = "tray-quit";

pub fn init(app: &AppHandle) -> Result<(), String> {
    let err = |e: tauri::Error| format!("Zone de notification impossible : {e}");
    let show = MenuItem::with_id(app, MENU_SHOW, "Afficher", true, None::<&str>).map_err(err)?;
    let sep = PredefinedMenuItem::separator(app).map_err(err)?;
    let quit = MenuItem::with_id(app, MENU_QUIT, "Quitter", true, None::<&str>).map_err(err)?;
    let menu = Menu::with_items(app, &[&show, &sep, &quit]).map_err(err)?;
    let mut builder = TrayIconBuilder::with_id("pi-tool")
        .tooltip("pi_tool")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(on_menu_event)
        .on_tray_icon_event(on_tray_icon_event);
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app).map(|_| ()).map_err(err)
}

fn on_menu_event(app: &AppHandle, event: MenuEvent) {
    match event.id().0.as_str() {
        MENU_SHOW => main_window::show(app),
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
