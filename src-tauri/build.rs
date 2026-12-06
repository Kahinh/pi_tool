// Commandes de l'application déclarées à Tauri : chacune reçoit une permission `allow-<commande>`
// accordée par `capabilities/default.json`. Doit rester identique à `generate_handler!` (src/lib.rs).
const COMMANDS: &[&str] = &["hide_main", "capture_game"];

fn main() {
    let manifest = tauri_build::AppManifest::new().commands(COMMANDS);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest))
        .expect("échec de la préparation du build Tauri");
}
