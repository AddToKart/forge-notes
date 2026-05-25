use std::sync::Mutex;
use tauri::Manager;

mod notes;

pub struct AppState {
    pub notes_dir: Mutex<Option<std::path::PathBuf>>,
    pub db_path: Mutex<Option<std::path::PathBuf>>,
}

#[tauri::command]
fn get_app_data_dir(app: tauri::AppHandle) -> Result<String, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    Ok(dir.to_string_lossy().to_string())
}

#[tauri::command]
fn get_notes_dir(app: tauri::AppHandle) -> Result<String, String> {
    let state = app.state::<AppState>();
    let dir_opt = state.notes_dir.lock().unwrap();
    if let Some(dir) = dir_opt.as_ref() {
        Ok(dir.to_string_lossy().to_string())
    } else {
        // Default: app data dir / notes
        let app_dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
        let notes_dir = app_dir.join("notes");
        std::fs::create_dir_all(&notes_dir).map_err(|e| e.to_string())?;
        Ok(notes_dir.to_string_lossy().to_string())
    }
}

#[tauri::command]
fn set_notes_dir(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let dir = std::path::PathBuf::from(&path);
    if !dir.exists() {
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    }
    let state = app.state::<AppState>();
    *state.notes_dir.lock().unwrap() = Some(dir);
    Ok(())
}

#[tauri::command]
fn list_notes(app: tauri::AppHandle) -> Result<Vec<notes::NoteMeta>, String> {
    let state = app.state::<AppState>();
    let dir_opt = state.notes_dir.lock().unwrap();
    let dir = dir_opt.clone().unwrap_or_else(|| {
        app.path().app_data_dir()
            .map(|d| d.join("notes"))
            .unwrap_or_else(|_| std::path::PathBuf::from("notes"))
    });
    drop(dir_opt);

    notes::list_notes(&dir)
}

#[tauri::command]
fn read_note(app: tauri::AppHandle, path: String) -> Result<String, String> {
    let state = app.state::<AppState>();
    let dir_opt = state.notes_dir.lock().unwrap();
    let base = dir_opt.clone().unwrap_or_else(|| {
        app.path().app_data_dir()
            .map(|d| d.join("notes"))
            .unwrap_or_else(|_| std::path::PathBuf::from("notes"))
    });
    drop(dir_opt);

    let full_path = base.join(&path);
    // Security: ensure the resolved path is within the notes directory
    let canonical_base = base.canonicalize().map_err(|e| e.to_string())?;
    let canonical_path = full_path.canonicalize().map_err(|e| e.to_string())?;
    if !canonical_path.starts_with(&canonical_base) {
        return Err("Path traversal detected".to_string());
    }

    std::fs::read_to_string(&canonical_path).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_note(app: tauri::AppHandle, path: String, content: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    let dir_opt = state.notes_dir.lock().unwrap();
    let base = dir_opt.clone().unwrap_or_else(|| {
        app.path().app_data_dir()
            .map(|d| d.join("notes"))
            .unwrap_or_else(|_| std::path::PathBuf::from("notes"))
    });
    drop(dir_opt);

    let full_path = base.join(&path);

    // Security: ensure the resolved path is within the notes directory
    let canonical_base = base.canonicalize().map_err(|e| e.to_string())?;
    let canonical_path = full_path.parent().unwrap().canonicalize().map_err(|e| e.to_string())?;
    if !canonical_path.starts_with(&canonical_base) {
        return Err("Path traversal detected".to_string());
    }

    // Create parent directories if needed
    if let Some(parent) = full_path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    std::fs::write(&full_path, &content).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_note(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let state = app.state::<AppState>();
    let dir_opt = state.notes_dir.lock().unwrap();
    let base = dir_opt.clone().unwrap_or_else(|| {
        app.path().app_data_dir()
            .map(|d| d.join("notes"))
            .unwrap_or_else(|_| std::path::PathBuf::from("notes"))
    });
    drop(dir_opt);

    let full_path = base.join(&path);

    // Security: ensure the resolved path is within the notes directory
    let canonical_base = base.canonicalize().map_err(|e| e.to_string())?;
    let canonical_path = full_path.canonicalize().map_err(|e| e.to_string())?;
    if !canonical_path.starts_with(&canonical_base) {
        return Err("Path traversal detected".to_string());
    }

    std::fs::remove_file(&canonical_path).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let app_dir = app.path().app_data_dir().ok();
            let notes_dir = app_dir.as_ref().map(|d| d.join("notes"));

            // Create default notes directory
            if let Some(dir) = &notes_dir {
                let _ = std::fs::create_dir_all(dir);
            }

            app.manage(AppState {
                notes_dir: Mutex::new(notes_dir),
                db_path: Mutex::new(app_dir.map(|d| d.join("notes.db"))),
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_app_data_dir,
            get_notes_dir,
            set_notes_dir,
            list_notes,
            read_note,
            write_note,
            delete_note,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
