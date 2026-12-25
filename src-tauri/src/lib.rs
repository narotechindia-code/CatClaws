pub mod commands;
pub mod error;
pub mod mcp;
pub mod models;
pub mod overlay;
pub mod shortcuts;
pub mod state;
pub mod storage;
pub mod telemetry;
pub mod tray;
pub mod windows;

use tauri::{Manager, WindowEvent};
use tauri_plugin_autostart::MacosLauncher;

use state::AppState;
use storage::StorageManager;
use telemetry::{spawn_telemetry_collector, AppStateRef};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("info")),
        )
        .init();

    let storage = StorageManager::init().expect("Failed to initialize CatClaws storage");
    let config = storage.load_or_default();
    let monitors = windows::enumerate_monitors();
    let app_state = AppState::new(storage, config, monitors);

    let telemetry_ref = AppStateRef {
        config: app_state.config.clone(),
        telemetry_registry: app_state.telemetry_registry.clone(),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(editor) = app.get_webview_window("editor") {
                let _ = editor.show();
                let _ = editor.unminimize();
                let _ = editor.set_focus();
            }
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![
            commands::get_config,
            commands::save_config,
            commands::update_config_live,
            commands::reset_config,
            commands::import_config,
            commands::export_config_to_file,
            commands::get_monitors,
            commands::set_active_monitor,
            commands::get_runtime_state,
            commands::set_overlay_visible_cmd,
            commands::set_overlay_paused_cmd,
            commands::set_overlay_enabled_cmd,
            commands::set_overlay_mode_cmd,
            commands::get_telemetry_snapshot,
            commands::get_shortcut_statuses,
            commands::save_shortcuts,
            commands::allow_media_file,
            commands::hide_editor,
            commands::get_mcp_info,
            commands::open_provider_page,
        ])
        .setup(move |app| {
            let handle = app.handle().clone();
            let state = app.state::<AppState>();

            if let Err(e) = tray::setup_tray(&handle) {
                tracing::warn!("System tray setup warning: {}", e);
            }

            shortcuts::register_all_shortcuts(&handle, &state);
            spawn_telemetry_collector(handle.clone(), telemetry_ref.clone());
            overlay::spawn_topmost_watchdog(handle.clone());
            let _mcp = mcp::McpServerHandle::start(handle.clone());
            app.manage(_mcp);

            let start_overlay = state
                .config
                .read()
                .map(|c| c.preferences.start_overlay_on_launch)
                .unwrap_or(false);
            if start_overlay {
                let _ = overlay::set_overlay_visibility(&handle, &state, true);
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "editor" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    let minimize_to_tray = window
                        .app_handle()
                        .try_state::<AppState>()
                        .map(|s| {
                            s.config
                                .read()
                                .map(|c| c.preferences.minimize_to_tray)
                                .unwrap_or(true)
                        })
                        .unwrap_or(true);

                    if minimize_to_tray {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running CatClaws");
}
