//! Réglages de l'application (raccourci, focus, mise à jour automatique), dans `settings.json` du dossier de
//! configuration (`%APPDATA%\app.pitool.harebourg\`). Lecture tolérante : une valeur absente ou
//! invalide prend sa valeur par défaut ; une écriture ratée est journalisée, jamais bloquante.

use std::path::PathBuf;
use std::sync::Mutex;

use serde_json::{json, Value};
use tauri::{AppHandle, Manager};

/// Raccourcis proposés dans le menu de notification. Le premier est le défaut.
pub const SHORTCUTS: &[&str] = &["Ctrl+Alt+H", "Ctrl+Shift+H", "Alt+H", "F8", "F9", "F10"];

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Settings {
    /// Raccourci global afficher / masquer (une entrée de `SHORTCUTS`).
    pub shortcut: String,
    /// Vrai : la fenêtre ne prend pas le focus du jeu (Windows : `WS_EX_NOACTIVATE`).
    pub no_focus: bool,
    /// Vrai (défaut) : recherche et installe une mise à jour au lancement (#32). Faux : seulement
    /// depuis le menu de notification (« Rechercher une mise à jour »).
    pub auto_update: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            shortcut: SHORTCUTS[0].to_string(),
            no_focus: false,
            auto_update: true,
        }
    }
}

impl Settings {
    /// Lecture tolérante d'un JSON (logique pure, testée).
    pub fn from_json(value: &Value) -> Self {
        let mut s = Self::default();
        if let Some(k) = value.get("shortcut").and_then(Value::as_str) {
            if SHORTCUTS.contains(&k) {
                s.shortcut = k.to_string();
            }
        }
        if let Some(b) = value.get("noFocus").and_then(Value::as_bool) {
            s.no_focus = b;
        }
        if let Some(b) = value.get("autoUpdate").and_then(Value::as_bool) {
            s.auto_update = b;
        }
        s
    }

    pub fn to_json(&self) -> Value {
        json!({ "shortcut": self.shortcut, "noFocus": self.no_focus, "autoUpdate": self.auto_update })
    }
}

/// Réglages courants, partagés par le menu et le raccourci.
pub struct State(pub Mutex<Settings>);

fn path(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("settings.json"))
}

pub fn load(app: &AppHandle) -> Settings {
    path(app)
        .and_then(|p| std::fs::read_to_string(p).ok())
        .and_then(|t| serde_json::from_str::<Value>(&t).ok())
        .map(|v| Settings::from_json(&v))
        .unwrap_or_default()
}

pub fn save(app: &AppHandle, s: &Settings) {
    let Some(p) = path(app) else { return };
    let write = || -> std::io::Result<()> {
        if let Some(dir) = p.parent() {
            std::fs::create_dir_all(dir)?;
        }
        // Écriture dans un fichier temporaire puis renommage : jamais de fichier à moitié écrit.
        let tmp = p.with_extension("json.tmp");
        std::fs::write(&tmp, serde_json::to_vec_pretty(&s.to_json()).unwrap_or_default())?;
        std::fs::rename(&tmp, &p)
    };
    if let Err(e) = write() {
        eprintln!("Réglages non enregistrés : {e}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_when_missing_or_invalid() {
        assert_eq!(Settings::from_json(&json!({})), Settings::default());
        assert_eq!(Settings::from_json(&json!(null)), Settings::default());
        let bad = Settings::from_json(&json!({ "shortcut": "Ctrl+Q", "noFocus": "oui", "autoUpdate": 0 }));
        assert_eq!(bad, Settings::default());
    }

    #[test]
    fn round_trip() {
        let s = Settings {
            shortcut: "F9".into(),
            no_focus: true,
            auto_update: false,
        };
        assert_eq!(Settings::from_json(&s.to_json()), s);
    }

    #[test]
    fn auto_update_is_on_by_default() {
        assert!(Settings::default().auto_update);
        // Réglages écrits par une version sans mise à jour automatique : elle s'active.
        assert!(Settings::from_json(&json!({ "shortcut": "F9", "noFocus": true })).auto_update);
    }

    #[test]
    fn default_is_first_preset() {
        assert_eq!(Settings::default().shortcut, SHORTCUTS[0]);
    }
}
