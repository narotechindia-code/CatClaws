use std::collections::HashSet;
use std::str::FromStr;

use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

use crate::error::{AppError, AppResult};
use crate::models::{ShortcutBinding, ShortcutStatus};
use crate::overlay::set_overlay_visibility;
use crate::state::AppState;

pub fn register_all_shortcuts(app: &AppHandle, state: &AppState) -> Vec<ShortcutStatus> {
    let gs = app.global_shortcut();
    let _ = gs.unregister_all();

    let bindings = state
        .config
        .read()
        .unwrap_or_else(|e| e.into_inner())
        .shortcuts
        .clone();

    let mut seen = HashSet::new();
    let mut statuses = Vec::new();

    for binding in bindings {
        if !binding.enabled || binding.accelerator.trim().is_empty() {
            statuses.push(ShortcutStatus {
                action: binding.action,
                accelerator: binding.accelerator,
                registered: false,
                error: None,
            });
            continue;
        }

        let norm = binding.accelerator.trim().to_lowercase();
        if !seen.insert(norm) {
            statuses.push(ShortcutStatus {
                action: binding.action,
                accelerator: binding.accelerator,
                registered: false,
                error: Some("Duplicate shortcut detected.".to_string()),
            });
            continue;
        }

        match Shortcut::from_str(&binding.accelerator) {
            Ok(shortcut) => {
                let action = binding.action.clone();
                let res = gs.on_shortcut(shortcut, move |app_handle, _shortcut, event| {
                    if event.state == ShortcutState::Pressed {
                        handle_shortcut_action(app_handle, &action);
                    }
                });
                match res {
                    Ok(_) => statuses.push(ShortcutStatus {
                        action: binding.action,
                        accelerator: binding.accelerator,
                        registered: true,
                        error: None,
                    }),
                    Err(e) => {
                        tracing::warn!("Shortcut registration failed ({}): {}", binding.accelerator, e);
                        statuses.push(ShortcutStatus {
                            action: binding.action,
                            accelerator: binding.accelerator,
                            registered: false,
                            error: Some("Shortcut is already in use or unavailable.".to_string()),
                        });
                    }
                }
            }
            Err(e) => {
                tracing::warn!("Invalid shortcut ({}): {}", binding.accelerator, e);
                statuses.push(ShortcutStatus {
                    action: binding.action,
                    accelerator: binding.accelerator,
                    registered: false,
                    error: Some("Invalid shortcut format.".to_string()),
                });
            }
        }
    }

    *state.shortcut_statuses.write().unwrap_or_else(|e| e.into_inner()) = statuses.clone();
    let _ = app.emit("shortcuts:status-changed", &statuses);
    statuses
}

pub fn update_shortcuts(
    app: &AppHandle,
    state: &AppState,
    bindings: Vec<ShortcutBinding>,
) -> AppResult<Vec<ShortcutStatus>> {
    if bindings.len() > 20 {
        return Err(AppError::shortcut("Too many shortcuts configured."));
    }
    {
        let mut cfg = state.config.write().unwrap_or_else(|e| e.into_inner());
        cfg.shortcuts = bindings;
        let _ = state.storage.save_atomic(&cfg);
    }
    Ok(register_all_shortcuts(app, state))
}

fn handle_shortcut_action(app: &AppHandle, action: &str) {
    let state = match app.try_state::<AppState>() {
        Some(s) => s,
        None => return,
    };

    match action {
        "toggle_editor" => {
            if let Some(editor) = app.get_webview_window("editor") {
                if editor.is_visible().unwrap_or(false) {
                    let _ = editor.hide();
                } else {
                    let _ = editor.show();
                    let _ = editor.unminimize();
                    let _ = editor.set_focus();
                }
            }
        }
        "toggle_visibility" => {
            let current = *state.overlay_visible.read().unwrap_or_else(|e| e.into_inner());
            let _ = set_overlay_visibility(app, &state, !current);
        }
        "toggle_pause" => {
            let mut paused = state.overlay_paused.write().unwrap_or_else(|e| e.into_inner());
            *paused = !*paused;
            drop(paused);
            let _ = app.emit("overlay:state-changed", state.runtime_state());
        }
        "toggle_disable" => {
            let mut enabled = state.overlay_enabled.write().unwrap_or_else(|e| e.into_inner());
            *enabled = !*enabled;
            let is_enabled = *enabled;
            drop(enabled);
            if !is_enabled {
                let _ = set_overlay_visibility(app, &state, false);
            } else {
                let _ = app.emit("overlay:state-changed", state.runtime_state());
            }
        }
        _ => {}
    }
}
