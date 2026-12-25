use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager};

use crate::error::{AppError, AppResult};
use crate::overlay::set_overlay_visibility;
use crate::state::AppState;

pub fn setup_tray(app: &AppHandle) -> AppResult<()> {
    let open_item = MenuItem::with_id(app, "tray_open", "Open CatClaws", true, None::<&str>)
        .map_err(|e| AppError::window(e.to_string()))?;
    let sep1 = PredefinedMenuItem::separator(app).map_err(|e| AppError::window(e.to_string()))?;
    let show_overlay = MenuItem::with_id(app, "tray_show_overlay", "Show Overlay", true, None::<&str>)
        .map_err(|e| AppError::window(e.to_string()))?;
    let hide_overlay = MenuItem::with_id(app, "tray_hide_overlay", "Hide Overlay", true, None::<&str>)
        .map_err(|e| AppError::window(e.to_string()))?;
    let pause_overlay = MenuItem::with_id(app, "tray_pause_overlay", "Pause Overlay", true, None::<&str>)
        .map_err(|e| AppError::window(e.to_string()))?;
    let resume_overlay = MenuItem::with_id(app, "tray_resume_overlay", "Resume Overlay", true, None::<&str>)
        .map_err(|e| AppError::window(e.to_string()))?;
    let sep2 = PredefinedMenuItem::separator(app).map_err(|e| AppError::window(e.to_string()))?;
    let settings_item = MenuItem::with_id(app, "tray_settings", "Settings", true, None::<&str>)
        .map_err(|e| AppError::window(e.to_string()))?;
    let exit_item = MenuItem::with_id(app, "tray_exit", "Exit CatClaws", true, None::<&str>)
        .map_err(|e| AppError::window(e.to_string()))?;

    let menu = Menu::with_items(
        app,
        &[
            &open_item,
            &sep1,
            &show_overlay,
            &hide_overlay,
            &pause_overlay,
            &resume_overlay,
            &sep2,
            &settings_item,
            &exit_item,
        ],
    )
    .map_err(|e| AppError::window(e.to_string()))?;

    let mut builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("CatClaws")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| {
            let state = app.try_state::<AppState>();
            match event.id().as_ref() {
                "tray_open" => {
                    if let Some(editor) = app.get_webview_window("editor") {
                        let _ = editor.show();
                        let _ = editor.unminimize();
                        let _ = editor.set_focus();
                    }
                }
                "tray_show_overlay" => {
                    if let Some(s) = state {
                        let _ = set_overlay_visibility(app, &s, true);
                    }
                }
                "tray_hide_overlay" => {
                    if let Some(s) = state {
                        let _ = set_overlay_visibility(app, &s, false);
                    }
                }
                "tray_pause_overlay" => {
                    if let Some(s) = state {
                        *s.overlay_paused.write().unwrap_or_else(|e| e.into_inner()) = true;
                        let _ = app.emit("overlay:state-changed", s.runtime_state());
                    }
                }
                "tray_resume_overlay" => {
                    if let Some(s) = state {
                        *s.overlay_paused.write().unwrap_or_else(|e| e.into_inner()) = false;
                        let _ = app.emit("overlay:state-changed", s.runtime_state());
                    }
                }
                "tray_settings" => {
                    if let Some(editor) = app.get_webview_window("editor") {
                        let _ = editor.show();
                        let _ = editor.unminimize();
                        let _ = editor.set_focus();
                        let _ = app.emit_to("editor", "editor:open-settings", ());
                    }
                }
                "tray_exit" => {
                    app.exit(0);
                }
                _ => {}
            }
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(editor) = app.get_webview_window("editor") {
                    let _ = editor.show();
                    let _ = editor.unminimize();
                    let _ = editor.set_focus();
                }
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder
        .build(app)
        .map_err(|e| AppError::window(e.to_string()))?;

    Ok(())
}
