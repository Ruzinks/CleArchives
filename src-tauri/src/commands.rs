use serde::{Deserialize, Serialize};
use std::fs;
use std::os::windows::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::time::SystemTime;
use tauri::AppHandle;
use tauri::Manager;
use walkdir::WalkDir;

const FILE_ATTRIBUTE_HIDDEN: u32 = 0x2;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub is_hidden: bool,
    pub size: u64,
    pub modified: Option<u64>,
    pub created: Option<u64>,
    pub extension: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiskInfo {
    pub name: String,
    pub mount_point: String,
    pub total_space: u64,
    pub available_space: u64,
    pub is_removable: bool,
    pub fs_type: String,
}

fn system_time_to_ms(t: SystemTime) -> Option<u64> {
    t.duration_since(SystemTime::UNIX_EPOCH)
        .ok()
        .map(|d| d.as_millis() as u64)
}

fn is_hidden_path(path: &Path) -> bool {
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    if name.starts_with('.') {
        return true;
    }
    if let Ok(meta) = fs::metadata(path) {
        return (meta.file_attributes() & FILE_ATTRIBUTE_HIDDEN) != 0;
    }
    false
}

pub fn to_entry(path: &Path) -> Result<FileEntry, String> {
    let meta = fs::metadata(path).map_err(|e| e.to_string())?;
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| path.to_string_lossy().to_string());
    let ext = path
        .extension()
        .map(|e| e.to_string_lossy().to_string());
    Ok(FileEntry {
        name,
        path: path.to_string_lossy().to_string(),
        is_dir: meta.is_dir(),
        is_hidden: is_hidden_path(path),
        size: if meta.is_dir() { 0 } else { meta.len() },
        modified: meta.modified().ok().and_then(system_time_to_ms),
        created: meta.created().ok().and_then(system_time_to_ms),
        extension: ext,
    })
}

fn is_protected(path: &Path) -> bool {
    let s = path.to_string_lossy().to_lowercase();
    // Drive roots
    if path.parent().is_none() {
        return true;
    }
    let protected = [
        "c:\\windows",
        "c:\\program files",
        "c:\\program files (x86)",
        "c:\\programdata",
    ];
    for p in protected.iter() {
        if s == *p || s.starts_with(&format!("{}\\", p)) {
            return true;
        }
    }
    false
}

#[tauri::command]
pub fn get_home_dir(app: AppHandle) -> Result<String, String> {
    app
        .path()
        .home_dir()
        .map(|p| p.to_string_lossy().to_string())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn list_directory(path: String, show_hidden: bool) -> Result<Vec<FileEntry>, String> {
    let dir = PathBuf::from(&path);
    if !dir.exists() {
        return Err("La ruta no existe".into());
    }
    if !dir.is_dir() {
        return Err("La ruta no es un directorio".into());
    }
    let mut entries = Vec::new();
    let read = fs::read_dir(&dir).map_err(|e| e.to_string())?;
    for item in read.flatten() {
        let p = item.path();
        let entry = match to_entry(&p) {
            Ok(e) => e,
            Err(_) => continue,
        };
        if !show_hidden && entry.is_hidden {
            continue;
        }
        entries.push(entry);
    }
    Ok(entries)
}

#[tauri::command]
pub fn get_file_info(path: String) -> Result<FileEntry, String> {
    to_entry(Path::new(&path))
}

#[tauri::command]
pub fn get_drives() -> Result<Vec<DiskInfo>, String> {
    use sysinfo::Disks;
    let mut disks = Disks::new().map_err(|e| e.to_string())?;
    disks.refresh(true);
    let mut out = Vec::new();
    for d in &disks {
        let mount = d.mount_point().to_string_lossy().to_string();
        let name = d.name().to_string_lossy().to_string();
        let fs_type = d.file_system().to_string_lossy().to_string();
        out.push(DiskInfo {
            name: if name.is_empty() { mount.clone() } else { name },
            mount_point: mount,
            total_space: d.total_space(),
            available_space: d.available_space(),
            is_removable: d.is_removable(),
            fs_type,
        });
    }
    // Ensure at least C: if sysinfo returns empty
    if out.is_empty() {
        out.push(DiskInfo {
            name: "C:".into(),
            mount_point: "C:\\".into(),
            total_space: 0,
            available_space: 0,
            is_removable: false,
            fs_type: "NTFS".into(),
        });
    }
    Ok(out)
}

#[tauri::command]
pub fn create_folder(parent: String, name: String) -> Result<String, String> {
    let name = name.trim();
    if name.is_empty() || name.contains(['/', '\\', ':', '*', '?', '"', '<', '>', '|']) {
        return Err("Nombre de carpeta inválido".into());
    }
    let path = PathBuf::from(parent).join(name);
    if path.exists() {
        return Err("Ya existe un elemento con ese nombre".into());
    }
    fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn create_file(parent: String, name: String) -> Result<String, String> {
    let name = name.trim();
    if name.is_empty() || name.contains(['/', '\\', ':', '*', '?', '"', '<', '>', '|']) {
        return Err("Nombre de archivo inválido".into());
    }
    let path = PathBuf::from(parent).join(name);
    if path.exists() {
        return Err("Ya existe un elemento con ese nombre".into());
    }
    fs::write(&path, b"").map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn rename_item(path: String, new_name: String) -> Result<String, String> {
    let src = PathBuf::from(&path);
    if !src.exists() {
        return Err("El elemento no existe".into());
    }
    if is_protected(&src) {
        return Err("No se puede renombrar un elemento protegido".into());
    }
    let new_name = new_name.trim();
    if new_name.is_empty()
        || new_name.contains(['/', '\\', ':', '*', '?', '"', '<', '>', '|'])
    {
        return Err("Nombre inválido".into());
    }
    let parent = src.parent().ok_or("Sin directorio padre")?;
    let dest = parent.join(new_name);
    if dest.exists() {
        return Err("Ya existe un elemento con ese nombre".into());
    }
    fs::rename(&src, &dest).map_err(|e| e.to_string())?;
    Ok(dest.to_string_lossy().to_string())
}

fn copy_recursive(src: &Path, dest: &Path) -> Result<(), String> {
    if src.is_dir() {
        fs::create_dir_all(dest).map_err(|e| e.to_string())?;
        for entry in fs::read_dir(src).map_err(|e| e.to_string())? {
            let entry = entry.map_err(|e| e.to_string())?;
            let child_src = entry.path();
            let child_dest = dest.join(entry.file_name());
            copy_recursive(&child_src, &child_dest)?;
        }
    } else {
        if let Some(parent) = dest.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        fs::copy(src, dest).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn move_recursive(src: &Path, dest: &Path) -> Result<(), String> {
    // Try rename first (same filesystem)
    if fs::rename(src, dest).is_ok() {
        return Ok(());
    }
    // Fallback copy + delete
    copy_recursive(src, dest)?;
    if src.is_dir() {
        fs::remove_dir_all(src).map_err(|e| e.to_string())?;
    } else {
        fs::remove_file(src).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn copy_items(sources: Vec<String>, destination: String) -> Result<(), String> {
    let dest_root = PathBuf::from(&destination);
    if !dest_root.is_dir() {
        return Err("El destino no es un directorio".into());
    }
    for s in sources {
        let src = PathBuf::from(&s);
        if !src.exists() {
            continue;
        }
        let name = src.file_name().ok_or("Nombre inválido")?;
        let target = dest_root.join(name);
        if target.exists() {
            return Err(format!("Ya existe: {}", target.display()));
        }
        copy_recursive(&src, &target)?;
    }
    Ok(())
}

#[tauri::command]
pub fn move_items(sources: Vec<String>, destination: String) -> Result<(), String> {
    let dest_root = PathBuf::from(&destination);
    if !dest_root.is_dir() {
        return Err("El destino no es un directorio".into());
    }
    for s in sources {
        let src = PathBuf::from(&s);
        if !src.exists() {
            continue;
        }
        if is_protected(&src) {
            return Err("No se puede mover un elemento protegido".into());
        }
        let name = src.file_name().ok_or("Nombre inválido")?;
        let target = dest_root.join(name);
        if target.exists() {
            return Err(format!("Ya existe: {}", target.display()));
        }
        // Prevent moving into itself
        if target.starts_with(&src) {
            return Err("No se puede mover una carpeta dentro de sí misma".into());
        }
        move_recursive(&src, &target)?;
    }
    Ok(())
}

#[tauri::command]
pub fn delete_items(paths: Vec<String>, use_trash: bool) -> Result<(), String> {
    for p in paths {
        let path = PathBuf::from(&p);
        if !path.exists() {
            continue;
        }
        if is_protected(&path) {
            return Err(format!("No se puede eliminar elemento protegido: {}", p));
        }
        if use_trash {
            trash::delete(&path).map_err(|e| e.to_string())?;
        } else {
            if path.is_dir() {
                fs::remove_dir_all(&path).map_err(|e| e.to_string())?;
            } else {
                fs::remove_file(&path).map_err(|e| e.to_string())?;
            }
        }
    }
    Ok(())
}

#[tauri::command]
pub fn open_path(path: String) -> Result<(), String> {
    open::that(&path).map_err(|e| e.to_string())
}

#[derive(Deserialize)]
pub struct SearchFilter {
    pub query: String,
    pub extension: Option<String>,
    pub kind: Option<String>, // "file" | "folder" | "all"
    pub show_hidden: Option<bool>,
}

#[tauri::command]
pub fn search_files(root: String, filter: SearchFilter) -> Result<Vec<FileEntry>, String> {
    let root_path = PathBuf::from(&root);
    if !root_path.exists() || !root_path.is_dir() {
        return Err("Raíz inválida".into());
    }
    let q = filter.query.to_lowercase();
    let ext_filter = filter.extension.clone().unwrap_or_default().to_lowercase();
    let kind = filter.kind.clone().unwrap_or_else(|| "all".into());
    let show_hidden = filter.show_hidden.unwrap_or(false);

    let mut results = Vec::new();
    let max_results = 2000usize;
    for entry in WalkDir::new(&root_path)
        .follow_links(false)
        .max_depth(10)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        if results.len() >= max_results {
            break;
        }
        let path = entry.path();
        if path == root_path {
            continue;
        }
        let meta = match fs::metadata(path) {
            Ok(m) => m,
            Err(_) => continue,
        };
        let name = path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();
        if name.is_empty() {
            continue;
        }
        let hidden = is_hidden_path(path);
        if !show_hidden && hidden {
            continue;
        }
        if !q.is_empty() && !name.to_lowercase().contains(&q) {
            continue;
        }
        let is_dir = meta.is_dir();
        if kind == "file" && is_dir {
            continue;
        }
        if kind == "folder" && !is_dir {
            continue;
        }
        if !ext_filter.is_empty() && !is_dir {
            let ext = path
                .extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_default();
            if ext != ext_filter {
                continue;
            }
        }
        if let Ok(e) = to_entry(path) {
            results.push(e);
        }
    }
    Ok(results)
}