use tauri::{window::Color, AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use crate::error::{AppError, AppResult};
use crate::models::{MonitorInfo, OverlayMode};
use crate::state::AppState;
use crate::windows::{apply_overlay_ex_style, enumerate_monitors, position_overlay_hwnd};

fn overlay_label_for(monitor_id: &str) -> String {
    let safe: String = monitor_id
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
        .collect();
    format!("overlay-{}", safe)
}

pub fn ensure_overlay_window(app: &AppHandle, state: &AppState, monitor: &MonitorInfo) -> AppResult<WebviewWindow> {
    let label = overlay_label_for(&monitor.id);
    if let Some(existing) = app.get_webview_window(&label) {
        let mode = *state.overlay_mode.read().unwrap_or_else(|e| e.into_inner());
        let _ = apply_native_properties(&existing, monitor, mode);
        return Ok(existing);
    }

    let url = format!("overlay.html?monitorId={}", monitor.id);
    let win = WebviewWindowBuilder::new(app, &label, WebviewUrl::App(url.into()))
        .title("CatClaws Overlay")
        .decorations(false)
        .transparent(true)
        .background_color(Color(0, 0, 0, 0))
        .shadow(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .focused(false)
        .visible(false)
        .build()
        .map_err(|e| {
            tracing::error!("Failed to build overlay window: {}", e);
            AppError::window("Could not create the overlay window.")
        })?;

    let mode = *state.overlay_mode.read().unwrap_or_else(|e| e.into_inner());
    let _ = apply_native_properties(&win, monitor, mode);

    if let Ok(mut map) = state.overlay_windows.write() {
        map.insert(monitor.id.clone(), label);
    }

    Ok(win)
}

pub fn apply_native_properties(win: &WebviewWindow, monitor: &MonitorInfo, mode: OverlayMode) -> AppResult<()> {
    let click_through = mode == OverlayMode::ClickThrough;
    let _ = win.set_background_color(Some(Color(0, 0, 0, 0)));
    let _ = win.set_ignore_cursor_events(click_through);
    let _ = win.set_always_on_top(true);

    #[cfg(windows)]
    {
        if let Ok(hwnd) = win.hwnd() {
            let hwnd_raw = hwnd.0 as isize;
            if let Err(e) = position_overlay_hwnd(
                hwnd_raw,
                monitor.x,
                monitor.y,
                monitor.width as i32,
                monitor.height as i32,
            ) {
                tracing::warn!("position_overlay_hwnd failed: {}", e);
            }
            if let Err(e) = apply_overlay_ex_style(hwnd_raw, click_through) {
                tracing::warn!("apply_overlay_ex_style failed: {}", e);
            }
        }
    }
    Ok(())
}

pub fn destroy_all_overlay_windows(app: &AppHandle, state: &AppState) {
    let labels: Vec<String> = state
        .overlay_windows
        .write()
        .map(|mut m| m.drain().map(|(_, v)| v).collect())
        .unwrap_or_default();

    for label in labels {
        if let Some(win) = app.get_webview_window(&label) {
            let _ = win.close();
        }
    }
}

pub fn set_overlay_visibility(app: &AppHandle, state: &AppState, visible: bool) -> AppResult<()> {
    let enabled = *state.overlay_enabled.read().unwrap_or_else(|e| e.into_inner());
    let effective_visible = visible && enabled;
    *state.overlay_visible.write().unwrap_or_else(|e| e.into_inner()) = effective_visible;

    if !effective_visible {
        // Fully hide overlay windows so nothing can block the screen
        let labels: Vec<String> = state
            .overlay_windows
            .read()
            .map(|m| m.values().cloned().collect())
            .unwrap_or_default();
        for label in labels {
            if let Some(win) = app.get_webview_window(&label) {
                let _ = win.hide();
            }
        }
        let _ = app.emit("overlay:state-changed", state.runtime_state());
        return Ok(());
    }

    let monitors = state.monitors.read().unwrap_or_else(|e| e.into_inner()).clone();
    let active_id = state.active_monitor_id.read().unwrap_or_else(|e| e.into_inner()).clone();
    let enabled_map = state
        .config
        .read()
        .unwrap_or_else(|e| e.into_inner())
        .preferences
        .overlay_enabled_by_monitor
        .clone();

    for monitor in &monitors {
        let should_show_on_monitor = enabled_map
            .get(&monitor.id)
            .copied()
            .unwrap_or(monitor.id == active_id);

        if should_show_on_monitor {
            let win = ensure_overlay_window(app, state, monitor)?;
            let mode = *state.overlay_mode.read().unwrap_or_else(|e| e.into_inner());
            let _ = apply_native_properties(&win, monitor, mode);
            let _ = win.show();
            let _ = app.emit_to(win.label(), "overlay:mode-changed", state.runtime_state());
        } else if let Some(win) = app.get_webview_window(&overlay_label_for(&monitor.id)) {
            let _ = win.hide();
        }
    }

    let _ = app.emit("overlay:state-changed", state.runtime_state());
    Ok(())
}

pub fn set_overlay_mode(app: &AppHandle, state: &AppState, mode: OverlayMode) -> AppResult<()> {
    *state.overlay_mode.write().unwrap_or_else(|e| e.into_inner()) = mode;
    let monitors = state.monitors.read().unwrap_or_else(|e| e.into_inner()).clone();
    let map = state.overlay_windows.read().unwrap_or_else(|e| e.into_inner()).clone();

    for (monitor_id, label) in map {
        if let Some(win) = app.get_webview_window(&label) {
            if let Some(mon) = monitors.iter().find(|m| m.id == monitor_id) {
                let _ = apply_native_properties(&win, mon, mode);
            }
        }
    }

    let _ = app.emit("overlay:state-changed", state.runtime_state());
    Ok(())
}

pub fn refresh_monitors(app: &AppHandle, state: &AppState) -> Vec<MonitorInfo> {
    let monitors = enumerate_monitors();
    *state.monitors.write().unwrap_or_else(|e| e.into_inner()) = monitors.clone();

    let stale_labels: Vec<(String, String)> = state
        .overlay_windows
        .read()
        .unwrap_or_else(|e| e.into_inner())
        .iter()
        .filter(|(mon_id, _)| !monitors.iter().any(|m| &m.id == *mon_id))
        .map(|(k, v)| (k.clone(), v.clone()))
        .collect();

    for (mon_id, label) in stale_labels {
        if let Some(win) = app.get_webview_window(&label) {
            let _ = win.close();
        }
        if let Ok(mut map) = state.overlay_windows.write() {
            map.remove(&mon_id);
        }
    }

    let current_active = state.active_monitor_id.read().unwrap_or_else(|e| e.into_inner()).clone();
    if !monitors.iter().any(|m| m.id == current_active) {
        if let Some(primary) = monitors.iter().find(|m| m.is_primary).or_else(|| monitors.first()) {
            *state.active_monitor_id.write().unwrap_or_else(|e| e.into_inner()) = primary.id.clone();
        }
    }

    let _ = app.emit("monitors:changed", &monitors);
    monitors
}

/// Periodically re-asserts HWND_TOPMOST on active overlay windows so Borderless
/// Fullscreen games cannot silently bury CatClaws when they gain focus.
pub fn spawn_topmost_watchdog(app: AppHandle) {
    std::thread::Builder::new()
        .name("catclaws-topmost".to_string())
        .spawn(move || loop {
            std::thread::sleep(std::time::Duration::from_millis(500));
            let Some(state) = app.try_state::<AppState>() else {
                continue;
            };
            let visible = *state.overlay_visible.read().unwrap_or_else(|e| e.into_inner());
            let enabled = *state.overlay_enabled.read().unwrap_or_else(|e| e.into_inner());
            if !visible || !enabled {
                continue;
            }
            let labels: Vec<String> = state
                .overlay_windows
                .read()
                .map(|m| m.values().cloned().collect())
                .unwrap_or_default();
            for label in labels {
                if let Some(win) = app.get_webview_window(&label) {
                    #[cfg(windows)]
                    if let Ok(hwnd) = win.hwnd() {
                        unsafe {
                            let h = windows::Win32::Foundation::HWND(hwnd.0 as *mut core::ffi::c_void);
                            let _ = windows::Win32::UI::WindowsAndMessaging::SetWindowPos(
                                h,
                                Some(windows::Win32::UI::WindowsAndMessaging::HWND_TOPMOST),
                                0,
                                0,
                                0,
                                0,
                                windows::Win32::UI::WindowsAndMessaging::SWP_NOMOVE
                                    | windows::Win32::UI::WindowsAndMessaging::SWP_NOSIZE
                                    | windows::Win32::UI::WindowsAndMessaging::SWP_NOACTIVATE
                                    | windows::Win32::UI::WindowsAndMessaging::SWP_SHOWWINDOW,
                            );
                        }
                    }
                }
            }
        })
        .ok();
}
