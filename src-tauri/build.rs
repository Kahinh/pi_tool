// Aucune commande d'application pour l'instant : la fenêtre n'utilise que des permissions de
// base (capabilities/default.json). Quand une commande est ajoutée, la déclarer ici
// (`AppManifest::commands`) et dans `generate_handler!` (src/lib.rs).
fn main() {
    tauri_build::build()
}
