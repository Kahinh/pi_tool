//! Capture de la fenêtre Dofus (invariant 1) : seulement pendant que l'utilisateur a activé
//! « Auto » (une capture par passage, jamais deux en même temps, la page cadence les appels). Copie des pixels de l'ÉCRAN à l'emplacement de la zone client de la fenêtre du jeu :
//! aucun message n'est envoyé au jeu (pas de `PrintWindow`, qui lui demanderait de se dessiner),
//! aucune touche, aucun clic, aucune mémoire lue. La fenêtre pi_tool est exclue des captures
//! (`set_content_protected`, `lib.rs`) : posée par-dessus le jeu, elle n'apparaît pas dans l'image.
//! L'image est renvoyée à la page, analysée en mémoire, jamais enregistrée.
//!
//! Format renvoyé : largeur (u32 LE), hauteur (u32 LE), puis les pixels RGBA ligne par ligne,
//! construits dans un seul tampon (voir `finish`).

use tauri::ipc::Response;

/// Taille de l'en-tête : largeur puis hauteur, en u32 little-endian.
pub const HEADER: usize = 8;

/// Termine sur place la réponse : en-tête écrit dans les `HEADER` premiers octets, pixels BGRA de
/// Windows (alpha non fiable) convertis en RGBA opaques. Un seul tampon de bout en bout : la capture
/// d'une fenêtre 2560 × 1440 pèse 14 Mo (pur, testé).
// Utilisée par la capture Windows seulement (et les tests).
#[cfg_attr(not(windows), allow(dead_code))]
pub fn finish(width: u32, height: u32, buf: &mut [u8]) {
    buf[..4].copy_from_slice(&width.to_le_bytes());
    buf[4..HEADER].copy_from_slice(&height.to_le_bytes());
    for px in buf[HEADER..].chunks_exact_mut(4) {
        px.swap(0, 2);
        px[3] = 255;
    }
}

/// Vrai si l'image est presque entièrement noire (fenêtre réduite, rendu GPU non capturé).
// Utilisée par la capture Windows seulement (et les tests).
#[cfg_attr(not(windows), allow(dead_code))]
pub fn is_black(bgra: &[u8]) -> bool {
    bgra.chunks_exact(4)
        .step_by(97)
        .all(|px| px[0] <= 8 && px[1] <= 8 && px[2] <= 8)
}

/// Fenêtre du jeu : fichier exécutable `Dofus.exe` (pur, testé).
// Utilisée par la capture Windows seulement (et les tests).
#[cfg_attr(not(windows), allow(dead_code))]
pub fn is_dofus_exe(path: &str) -> bool {
    path.rsplit(['\\', '/'])
        .next()
        .is_some_and(|name| name.eq_ignore_ascii_case("dofus.exe"))
}

#[tauri::command]
pub async fn capture_game() -> Result<Response, String> {
    // Hors du fil de l'interface : la capture d'une grande fenêtre prend quelques dizaines de ms.
    tauri::async_runtime::spawn_blocking(platform::capture)
        .await
        .map_err(|e| format!("Capture interrompue : {e}"))?
        .map(Response::new)
}

#[cfg(windows)]
mod platform {
    use std::ffi::c_void;

    use windows::core::{BOOL, PWSTR};
    use windows::Win32::Foundation::{CloseHandle, HWND, LPARAM, POINT, RECT};
    use windows::Win32::Graphics::Gdi::{
        BitBlt, ClientToScreen, CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits,
        ReleaseDC, SelectObject, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, SRCCOPY,
    };
    use windows::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32, PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetClientRect, GetWindowThreadProcessId, IsIconic, IsWindowVisible,
    };

    /// Plus petite zone client retenue : écarte les fenêtres annexes de Dofus (popups).
    const MIN_W: i32 = 320;
    const MIN_H: i32 = 240;

    fn exe_path(hwnd: HWND) -> Option<String> {
        let mut pid = 0u32;
        // SAFETY : `hwnd` vient d'EnumWindows ; `pid` est un u32 valide.
        unsafe { GetWindowThreadProcessId(hwnd, Some(&mut pid)) };
        if pid == 0 {
            return None;
        }
        // SAFETY : droits minimaux de lecture du nom ; le handle est fermé ci-dessous.
        let process = unsafe { OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) }.ok()?;
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        // SAFETY : `buf` et `len` décrivent un tampon valide de `len` caractères.
        let ok = unsafe { QueryFullProcessImageNameW(process, PROCESS_NAME_WIN32, PWSTR(buf.as_mut_ptr()), &mut len) };
        // SAFETY : handle ouvert par OpenProcess ci-dessus.
        unsafe {
            let _ = CloseHandle(process);
        }
        ok.ok()?;
        Some(String::from_utf16_lossy(&buf[..len as usize]))
    }

    /// Zone client de la fenêtre, en pixels physiques de l'écran.
    fn client_rect_on_screen(hwnd: HWND) -> Option<(i32, i32, i32, i32)> {
        let mut rect = RECT::default();
        // SAFETY : `hwnd` est une fenêtre énumérée ; `rect` est un RECT valide.
        unsafe { GetClientRect(hwnd, &mut rect) }.ok()?;
        let mut origin = POINT::default();
        // SAFETY : idem ; `origin` est un POINT valide.
        if !unsafe { ClientToScreen(hwnd, &mut origin) }.as_bool() {
            return None;
        }
        Some((origin.x, origin.y, rect.right - rect.left, rect.bottom - rect.top))
    }

    unsafe extern "system" fn collect(hwnd: HWND, lparam: LPARAM) -> BOOL {
        // SAFETY : `lparam` pointe sur le Vec passé par `find_dofus`, vivant pendant EnumWindows.
        let found = unsafe { &mut *(lparam.0 as *mut Vec<HWND>) };
        // SAFETY : simples lectures d'état sur une fenêtre énumérée.
        let visible = unsafe { IsWindowVisible(hwnd).as_bool() && !IsIconic(hwnd).as_bool() };
        let big_enough = client_rect_on_screen(hwnd).is_some_and(|(_, _, w, h)| w >= MIN_W && h >= MIN_H);
        if visible && big_enough && exe_path(hwnd).is_some_and(|p| super::is_dofus_exe(&p)) {
            found.push(hwnd);
        }
        true.into()
    }

    /// Fenêtres de jeu Dofus visibles, de la plus en avant à la plus en arrière (ordre
    /// d'EnumWindows) : avec plusieurs comptes, la dernière fenêtre de jeu utilisée vient en premier.
    fn find_dofus() -> Option<HWND> {
        let mut found: Vec<HWND> = Vec::new();
        // SAFETY : rappel `collect` ci-dessus ; `found` vit jusqu'au retour d'EnumWindows.
        let _ = unsafe { EnumWindows(Some(collect), LPARAM(&mut found as *mut _ as isize)) };
        found.first().copied()
    }

    pub fn capture() -> Result<Vec<u8>, String> {
        let hwnd = find_dofus().ok_or("Fenêtre Dofus introuvable (lancée, non réduite ?).")?;
        let (x, y, w, h) = client_rect_on_screen(hwnd).ok_or("Position de la fenêtre Dofus illisible.")?;
        let len = (w as usize)
            .checked_mul(h as usize)
            .and_then(|n| n.checked_mul(4))
            .ok_or("Fenêtre Dofus trop grande.")?;
        // En-tête et pixels dans le même tampon : aucune copie après la capture.
        let mut buf = vec![0u8; super::HEADER + len];
        let bgra = &mut buf[super::HEADER..];
        // SAFETY : objets GDI créés ici, vérifiés, puis libérés dans l'ordre inverse ; le bitmap est
        // désélectionné avant GetDIBits ; `bgra` fait exactement w × h × 4 octets, décrits par `info`
        // (32 bits, lignes de haut en bas). Lecture de l'écran seulement : rien n'est envoyé au jeu.
        let copied = unsafe {
            let screen = GetDC(None);
            if screen.is_invalid() {
                return Err("Écran inaccessible pour la capture.".into());
            }
            let mem = CreateCompatibleDC(Some(screen));
            let bitmap = CreateCompatibleBitmap(screen, w, h);
            let ok = if mem.is_invalid() || bitmap.is_invalid() {
                false
            } else {
                let old = SelectObject(mem, bitmap.into());
                let blit = BitBlt(mem, 0, 0, w, h, Some(screen), x, y, SRCCOPY).is_ok();
                SelectObject(mem, old);
                let mut info = BITMAPINFO {
                    bmiHeader: BITMAPINFOHEADER {
                        biSize: size_of::<BITMAPINFOHEADER>() as u32,
                        biWidth: w,
                        biHeight: -h,
                        biPlanes: 1,
                        biBitCount: 32,
                        biCompression: BI_RGB.0,
                        ..Default::default()
                    },
                    ..Default::default()
                };
                let lines = GetDIBits(
                    mem,
                    bitmap,
                    0,
                    h as u32,
                    Some(bgra.as_mut_ptr() as *mut c_void),
                    &mut info,
                    DIB_RGB_COLORS,
                );
                blit && lines == h
            };
            if !bitmap.is_invalid() {
                let _ = DeleteObject(bitmap.into());
            }
            if !mem.is_invalid() {
                let _ = DeleteDC(mem);
            }
            ReleaseDC(None, screen);
            ok
        };
        if !copied {
            return Err("Copie de l'écran impossible (mémoire graphique ?).".into());
        }
        if super::is_black(bgra) {
            return Err("Capture noire : mettre Dofus en mode fenêtré ou plein écran fenêtré.".into());
        }
        super::finish(w as u32, h as u32, &mut buf);
        Ok(buf)
    }
}

#[cfg(not(windows))]
mod platform {
    pub fn capture() -> Result<Vec<u8>, String> {
        Err("Capture disponible seulement sous Windows.".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finish_writes_size_then_rgba_in_place() {
        let mut buf = vec![0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 0, 4, 5, 6, 9];
        finish(2, 1, &mut buf);
        assert_eq!(buf, vec![2, 0, 0, 0, 1, 0, 0, 0, 3, 2, 1, 255, 6, 5, 4, 255]);
    }

    #[test]
    fn black_frames_are_rejected() {
        assert!(is_black(&[0; 4000]));
        let mut img = vec![0u8; 4000];
        img[0] = 200;
        assert!(!is_black(&img));
    }

    #[test]
    fn dofus_exe_only() {
        assert!(is_dofus_exe(r"C:\Program Files\Ankama\Dofus\Dofus.exe"));
        assert!(is_dofus_exe("D:/Games/DOFUS.EXE"));
        assert!(!is_dofus_exe(r"C:\Ankama\Ankama Launcher.exe"));
        assert!(!is_dofus_exe(r"C:\pi_tool\PiTool.exe"));
    }
}
