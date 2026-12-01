mod commands;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_log::Builder::default().level(log::LevelFilter::Info).build())
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_opener::init())
    .plugin(tauri_plugin_shell::init())
    .plugin(tauri_plugin_store::Builder::default().build())
    .setup(|app| {
      // Ensure app data dir exists
      let _ = app.path().app_data_dir();
      Ok(())
    })
    .invoke_handler(tauri::generate_handler![
      commands::get_home_dir,
      commands::list_directory,
      commands::get_file_info,
      commands::get_drives,
      commands::create_folder,
      commands::create_file,
      commands::rename_item,
      commands::copy_items,
      commands::move_items,
      commands::delete_items,
      commands::open_path,
      commands::search_files,
    ])
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}