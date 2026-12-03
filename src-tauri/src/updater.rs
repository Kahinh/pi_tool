//! Mise à jour automatique (#32), depuis les Releases GitHub du dépôt (`latest.json`, adresse et
//! clé publique dans `tauri.conf.json` > `plugins.updater`). Seule sortie réseau de l'application.
//!
//! Au lancement (réglage « Mise à jour automatique », actif par défaut) ou depuis le menu de
//! notification : recherche ; si une version plus récente existe, téléchargement, vérification de
//! sa signature, installation discrète (barre de progression NSIS, mode `passive`) et relance.
//! Sans réseau ou en cas d'échec : rien ne bloque, rien ne s'affiche au lancement ; seule une
//! recherche demandée à la main dit qu'elle a échoué (libellé du menu).

use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use tauri::AppHandle;
use tauri_plugin_updater::UpdaterExt;
use tauri_plugin_window_state::{AppHandleExt, StateFlags};

use crate::tray;

/// Au-delà, la recherche abandonne (réseau lent, GitHub injoignable). Ne couvre pas le
/// téléchargement (sans délai dans le plugin, pour ne pas couper une connexion lente).
const TIMEOUT: Duration = Duration::from_secs(20);

/// Une seule recherche à la fois (lancement + clic dans le menu).
static RUNNING: AtomicBool = AtomicBool::new(false);
/// Clic dans le menu pendant la recherche du lancement : son résultat sera affiché.
static REPORT: AtomicBool = AtomicBool::new(false);

/// État affiché dans le libellé de l'entrée de menu (logique pure, testée).
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Status {
    Idle,
    Checking,
    UpToDate(String),
    Installing(String),
    /// Build de développement : la version est signalée, jamais installée.
    Available(String),
    Failed,
}

pub fn label(status: &Status) -> String {
    match status {
        Status::Idle => "Rechercher une mise à jour".into(),
        Status::Checking => "Recherche d'une mise à jour…".into(),
        Status::UpToDate(v) => format!("À jour (v{v}) — rechercher à nouveau"),
        Status::Installing(v) => format!("Mise à jour vers v{v}…"),
        Status::Available(v) => format!("v{v} disponible (non installée en développement)"),
        Status::Failed => "Recherche impossible (hors ligne ?) — réessayer".into(),
    }
}

/// Lance une recherche en tâche de fond. `manual` : demandée depuis le menu (l'état s'affiche
/// à chaque étape) ; sinon recherche du lancement, silencieuse sauf si une mise à jour s'installe.
pub fn spawn(app: &AppHandle, manual: bool) {
    if manual {
        REPORT.store(true, Ordering::SeqCst);
        tray::set_update_status(app, &Status::Checking);
    }
    if RUNNING.swap(true, Ordering::SeqCst) {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let status = match check_and_install(&app).await {
            Ok(status) => status,
            Err(e) => {
                eprintln!("Mise à jour impossible : {e}");
                Status::Failed
            }
        };
        // Échec d'une recherche du lancement : rien n'est signalé, le menu et l'infobulle
        // reviennent à l'état de repos (y compris après un téléchargement interrompu).
        let report = REPORT.swap(false, Ordering::SeqCst);
        let shown = if report || status != Status::Failed {
            status
        } else {
            Status::Idle
        };
        tray::set_update_status(&app, &shown);
        RUNNING.store(false, Ordering::SeqCst);
    });
}

async fn check_and_install(app: &AppHandle) -> tauri_plugin_updater::Result<Status> {
    let current = app.package_info().version.to_string();
    let saver = app.clone();
    let updater = app
        .updater_builder()
        .timeout(TIMEOUT)
        // Windows : le plugin lance l'installateur puis quitte sans passer par la sortie normale ;
        // la taille et la position de la fenêtre sont enregistrées avant.
        .on_before_exit(move || {
            let _ = saver.save_window_state(StateFlags::SIZE | StateFlags::POSITION);
        })
        .build()?;
    let Some(update) = updater.check().await? else {
        return Ok(Status::UpToDate(current));
    };
    if cfg!(debug_assertions) {
        // `npm run tauri dev` : l'installateur de la Release remplacerait l'installation.
        return Ok(Status::Available(update.version));
    }
    tray::set_update_status(app, &Status::Installing(update.version.clone()));
    // Signature vérifiée par le plugin avec la clé publique avant toute installation.
    update.download_and_install(|_, _| {}, || {}).await?;
    // Hors Windows seulement (sous Windows, l'installateur a déjà pris la main et relancera).
    app.restart();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn labels_say_what_happens() {
        assert_eq!(label(&Status::Idle), "Rechercher une mise à jour");
        assert!(label(&Status::UpToDate("0.2.0".into())).contains("v0.2.0"));
        assert!(label(&Status::Installing("0.2.1".into())).contains("v0.2.1"));
        assert!(label(&Status::Failed).contains("impossible"));
        assert!(label(&Status::Available("0.2.1".into())).contains("non installée"));
    }
}
