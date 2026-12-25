use std::path::PathBuf;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::error::{AppError, AppResult};
use crate::models::{
    CatClawsConfig, MonitorInfo, OverlayMode, OverlayRuntimeState, ShortcutBinding, ShortcutStatus,
};
use crate::overlay::{refresh_monitors, set_overlay_mode, set_overlay_visibility};
use crate::shortcuts::update_shortcuts;
use crate::state::AppState;
use crate::storage::{is_safe_media_path, validate_config};
use crate::telemetry::registry::TelemetrySnapshot;

#[tauri::command]
pub fn get_config(state: State<'_, AppState>) -> CatClawsConfig {
    state.config.read().unwrap_or_else(|e| e.into_inner()).clone()
}

#[tauri::command]
pub fn save_config(app: AppHandle, state: State<'_, AppState>, config: CatClawsConfig) -> AppResult<()> {
    validate_config(&config)?;
    state.storage.save_atomic(&config)?;
    *state.config.write().unwrap_or_else(|e| e.into_inner()) = config.clone();
    let _ = app.emit("overlay:config-updated", &config);
    Ok(())
}

#[tauri::command]
pub fn update_config_live(
    app: AppHandle,
    state: State<'_, AppState>,
    config: CatClawsConfig,
) -> AppResult<()> {
    validate_config(&config)?;
    *state.config.write().unwrap_or_else(|e| e.into_inner()) = config.clone();
    let _ = app.emit("overlay:config-updated", &config);
    Ok(())
}

#[tauri::command]
pub fn reset_config(app: AppHandle, state: State<'_, AppState>) -> AppResult<CatClawsConfig> {
    let default_cfg = CatClawsConfig::default();
    state.storage.save_atomic(&default_cfg)?;
    *state.config.write().unwrap_or_else(|e| e.into_inner()) = default_cfg.clone();
    let _ = app.emit("overlay:config-updated", &default_cfg);
    Ok(default_cfg)
}

#[tauri::command]
pub fn import_config(
    app: AppHandle,
    state: State<'_, AppState>,
    raw_json: String,
) -> AppResult<CatClawsConfig> {
    let cfg = state.storage.parse_and_validate_json(&raw_json)?;
    state.storage.save_atomic(&cfg)?;
    *state.config.write().unwrap_or_else(|e| e.into_inner()) = cfg.clone();
    let _ = app.emit("overlay:config-updated", &cfg);
    Ok(cfg)
}

#[tauri::command]
pub fn export_config_to_file(state: State<'_, AppState>, file_path: String) -> AppResult<()> {
    if !is_safe_media_path(&file_path) {
        return Err(AppError::invalid_input("Invalid export path."));
    }
    let cfg = state.config.read().unwrap_or_else(|e| e.into_inner()).clone();
    state.storage.export_to_path(&cfg, &PathBuf::from(file_path))
}

#[tauri::command]
pub fn get_monitors(app: AppHandle, state: State<'_, AppState>) -> Vec<MonitorInfo> {
    refresh_monitors(&app, &state)
}

#[tauri::command]
pub async fn set_active_monitor(
    app: AppHandle,
    state: State<'_, AppState>,
    monitor_id: String,
) -> AppResult<OverlayRuntimeState> {
    let exists = state
        .monitors
        .read()
        .unwrap_or_else(|e| e.into_inner())
        .iter()
        .any(|m| m.id == monitor_id);
    if !exists {
        return Err(AppError::invalid_input("Selected display was not found."));
    }
    *state.active_monitor_id.write().unwrap_or_else(|e| e.into_inner()) = monitor_id.clone();
    {
        let mut cfg = state.config.write().unwrap_or_else(|e| e.into_inner());
        cfg.preferences.last_monitor_id = Some(monitor_id);
    }
    let visible = *state.overlay_visible.read().unwrap_or_else(|e| e.into_inner());
    if visible {
        set_overlay_visibility(&app, &state, true)?;
    }
    Ok(state.runtime_state())
}

#[tauri::command]
pub fn get_runtime_state(state: State<'_, AppState>) -> OverlayRuntimeState {
    state.runtime_state()
}

#[tauri::command]
pub async fn set_overlay_visible_cmd(
    app: AppHandle,
    state: State<'_, AppState>,
    visible: bool,
) -> AppResult<OverlayRuntimeState> {
    set_overlay_visibility(&app, &state, visible)?;
    Ok(state.runtime_state())
}

#[tauri::command]
pub fn set_overlay_paused_cmd(
    app: AppHandle,
    state: State<'_, AppState>,
    paused: bool,
) -> AppResult<OverlayRuntimeState> {
    *state.overlay_paused.write().unwrap_or_else(|e| e.into_inner()) = paused;
    let runtime = state.runtime_state();
    let _ = app.emit("overlay:state-changed", &runtime);
    Ok(runtime)
}

#[tauri::command]
pub async fn set_overlay_enabled_cmd(
    app: AppHandle,
    state: State<'_, AppState>,
    enabled: bool,
) -> AppResult<OverlayRuntimeState> {
    *state.overlay_enabled.write().unwrap_or_else(|e| e.into_inner()) = enabled;
    if !enabled {
        let _ = set_overlay_visibility(&app, &state, false);
    }
    let runtime = state.runtime_state();
    let _ = app.emit("overlay:state-changed", &runtime);
    Ok(runtime)
}

#[tauri::command]
pub async fn set_overlay_mode_cmd(
    app: AppHandle,
    state: State<'_, AppState>,
    mode: OverlayMode,
) -> AppResult<OverlayRuntimeState> {
    set_overlay_mode(&app, &state, mode)?;
    Ok(state.runtime_state())
}

#[tauri::command]
pub fn get_telemetry_snapshot(state: State<'_, AppState>) -> TelemetrySnapshot {
    state
        .telemetry_registry
        .read()
        .unwrap_or_else(|e| e.into_inner())
        .snapshot()
}

#[tauri::command]
pub fn get_shortcut_statuses(state: State<'_, AppState>) -> Vec<ShortcutStatus> {
    state
        .shortcut_statuses
        .read()
        .unwrap_or_else(|e| e.into_inner())
        .clone()
}

#[tauri::command]
pub fn save_shortcuts(
    app: AppHandle,
    state: State<'_, AppState>,
    shortcuts: Vec<ShortcutBinding>,
) -> AppResult<Vec<ShortcutStatus>> {
    update_shortcuts(&app, &state, shortcuts)
}

#[tauri::command]
pub fn allow_media_file(app: AppHandle, file_path: String) -> AppResult<String> {
    if !is_safe_media_path(&file_path) {
        return Err(AppError::invalid_input("Unsupported or unsafe media file path."));
    }
    let path = PathBuf::from(&file_path);
    if !path.is_file() {
        return Err(AppError::invalid_input("Selected media file does not exist."));
    }
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();
    let allowed = [
        "png", "jpg", "jpeg", "webp", "svg", "mp4", "webm", "mov", "mkv", "mp3", "wav", "ogg",
        "flac", "m4a",
    ];
    if !allowed.contains(&ext.as_str()) {
        return Err(AppError::invalid_input("Unsupported media file extension."));
    }
    let _ = app
        .asset_protocol_scope()
        .allow_file(&path)
        .map_err(|e| {
            tracing::error!("Failed to allow media file: {}", e);
            AppError::io("Could not grant access to the selected media file.")
        });
    Ok(file_path)
}

#[tauri::command]
pub fn hide_editor(app: AppHandle) {
    if let Some(editor) = app.get_webview_window("editor") {
        let _ = editor.hide();
    }
}

#[tauri::command]
pub fn get_mcp_info() -> serde_json::Value {
    serde_json::json!({
        "enabled": true,
        "endpoint": format!("http://127.0.0.1:{}/mcp", crate::mcp::MCP_PORT),
        "healthUrl": format!("http://127.0.0.1:{}/health", crate::mcp::MCP_PORT),
        "toolsCount": 11
    })
}

#[tauri::command]
pub fn open_provider_page(provider_id: String) -> AppResult<String> {
    let url = match provider_id.as_str() {
        "rtss" => "https://www.guru3d.com/download/rtss-rivatuner-statistics-server-download/",
        "hwinfo" => "https://www.hwinfo.com/download/",
        "amd_adlx" => "https://www.amd.com/en/support/download/drivers.html",
        "nvidia_nvapi" => "https://www.nvidia.com/en-us/drivers/",
        _ => return Err(AppError::invalid_input("No external installer page for this provider.")),
    };

    #[cfg(windows)]
    {
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", url])
            .spawn()
            .map_err(|_| AppError::io("Could not open your browser."))?;
    }

    Ok(url.to_string())
}
