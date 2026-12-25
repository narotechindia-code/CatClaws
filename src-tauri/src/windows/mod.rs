use crate::models::MonitorInfo;

#[cfg(windows)]
mod win_impl {
    use super::MonitorInfo;
    use std::ffi::OsString;
    use std::mem::size_of;
    use std::os::windows::ffi::OsStringExt;
    use windows::core::BOOL;
    use windows::Win32::Foundation::{HANDLE, HWND, LPARAM, RECT};
    use windows::Win32::Graphics::Gdi::{
        EnumDisplayMonitors, EnumDisplaySettingsW, GetMonitorInfoW, DEVMODEW, ENUM_CURRENT_SETTINGS,
        HDC, HMONITOR, MONITORINFOEXW,
    };
    use windows::Win32::System::Threading::{
        GetCurrentProcess, OpenProcessToken,
    };
    use windows::Win32::UI::HiDpi::{GetDpiForMonitor, MDT_EFFECTIVE_DPI};
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, HWND_TOPMOST,
        MONITORINFOF_PRIMARY, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
        SWP_SHOWWINDOW, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST,
        WS_EX_TRANSPARENT,
    };

    unsafe extern "system" fn monitor_enum_proc(
        hmonitor: HMONITOR,
        _hdc: HDC,
        _rect: *mut RECT,
        lparam: LPARAM,
    ) -> BOOL {
        let list = &mut *(lparam.0 as *mut Vec<MonitorInfo>);
        let mut info = MONITORINFOEXW::default();
        info.monitorInfo.cbSize = size_of::<MONITORINFOEXW>() as u32;

        if GetMonitorInfoW(hmonitor, &mut info.monitorInfo).as_bool() {
            let len = info
                .szDevice
                .iter()
                .position(|&c| c == 0)
                .unwrap_or(info.szDevice.len());
            let device_name = OsString::from_wide(&info.szDevice[..len])
                .to_string_lossy()
                .to_string();

            let mut dpi_x: u32 = 96;
            let mut dpi_y: u32 = 96;
            let _ = GetDpiForMonitor(hmonitor, MDT_EFFECTIVE_DPI, &mut dpi_x, &mut dpi_y);
            let scale_factor = (dpi_x as f64 / 96.0).max(0.5);

            let mut dev_mode = DEVMODEW::default();
            dev_mode.dmSize = size_of::<DEVMODEW>() as u16;
            let refresh_rate = if EnumDisplaySettingsW(
                windows::core::PCWSTR(info.szDevice.as_ptr()),
                ENUM_CURRENT_SETTINGS,
                &mut dev_mode,
            )
            .as_bool()
            {
                dev_mode.dmDisplayFrequency.max(30)
            } else {
                60
            };

            let r = info.monitorInfo.rcMonitor;
            let w = info.monitorInfo.rcWork;
            let is_primary = (info.monitorInfo.dwFlags & MONITORINFOF_PRIMARY) != 0;
            let clean_id = device_name
                .trim_start_matches("\\\\.\\")
                .replace('\\', "_");
            let friendly_name = if is_primary {
                format!("Display {} (Primary)", list.len() + 1)
            } else {
                format!("Display {}", list.len() + 1)
            };

            list.push(MonitorInfo {
                id: clean_id,
                name: friendly_name,
                x: r.left,
                y: r.top,
                width: (r.right - r.left).max(1) as u32,
                height: (r.bottom - r.top).max(1) as u32,
                work_x: w.left,
                work_y: w.top,
                work_width: (w.right - w.left).max(1) as u32,
                work_height: (w.bottom - w.top).max(1) as u32,
                dpi: dpi_x,
                scale_factor,
                refresh_rate,
                is_primary,
            });
        }
        BOOL(1)
    }

    pub fn enumerate_monitors() -> Vec<MonitorInfo> {
        let mut monitors: Vec<MonitorInfo> = Vec::new();
        unsafe {
            let lparam = LPARAM(&mut monitors as *mut _ as isize);
            let _ = EnumDisplayMonitors(None, None, Some(monitor_enum_proc), lparam);
        }
        if monitors.is_empty() {
            monitors.push(MonitorInfo {
                id: "DISPLAY1".to_string(),
                name: "Display 1 (Primary)".to_string(),
                x: 0,
                y: 0,
                width: 1920,
                height: 1080,
                work_x: 0,
                work_y: 0,
                work_width: 1920,
                work_height: 1080,
                dpi: 96,
                scale_factor: 1.0,
                refresh_rate: 60,
                is_primary: true,
            });
        }
        monitors
    }

    pub fn apply_overlay_ex_style(hwnd_raw: isize, click_through: bool) -> Result<(), String> {
        unsafe {
            let hwnd = HWND(hwnd_raw as *mut core::ffi::c_void);
            let current = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            let mut next = current
                | (WS_EX_LAYERED.0 as isize)
                | (WS_EX_TOPMOST.0 as isize)
                | (WS_EX_TOOLWINDOW.0 as isize);

            if click_through {
                next |= (WS_EX_TRANSPARENT.0 as isize) | (WS_EX_NOACTIVATE.0 as isize);
            } else {
                next &= !(WS_EX_TRANSPARENT.0 as isize);
                next &= !(WS_EX_NOACTIVATE.0 as isize);
            }

            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next);
            SetWindowPos(
                hwnd,
                Some(HWND_TOPMOST),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED | SWP_SHOWWINDOW,
            )
            .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn position_overlay_hwnd(
        hwnd_raw: isize,
        x: i32,
        y: i32,
        width: i32,
        height: i32,
    ) -> Result<(), String> {
        unsafe {
            let hwnd = HWND(hwnd_raw as *mut core::ffi::c_void);
            SetWindowPos(
                hwnd,
                Some(HWND_TOPMOST),
                x,
                y,
                width,
                height,
                SWP_NOACTIVATE | SWP_SHOWWINDOW,
            )
            .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub fn is_process_elevated() -> bool {
        #[repr(C)]
        struct TokenElevation {
            token_is_elevated: u32,
        }
        unsafe {
            let mut token = HANDLE::default();
            const TOKEN_QUERY: u32 = 0x0008;
            if OpenProcessToken(
                GetCurrentProcess(),
                windows::Win32::Security::TOKEN_ACCESS_MASK(TOKEN_QUERY),
                &mut token,
            )
            .is_ok()
            {
                let mut elevation = TokenElevation {
                    token_is_elevated: 0,
                };
                let mut ret_len = 0u32;
                let ok = windows::Win32::Security::GetTokenInformation(
                    token,
                    windows::Win32::Security::TokenElevation,
                    Some(&mut elevation as *mut _ as *mut core::ffi::c_void),
                    size_of::<TokenElevation>() as u32,
                    &mut ret_len,
                )
                .is_ok();
                let _ = windows::Win32::Foundation::CloseHandle(token);
                return ok && elevation.token_is_elevated != 0;
            }
            false
        }
    }
}

#[cfg(windows)]
pub use win_impl::{apply_overlay_ex_style, enumerate_monitors, is_process_elevated, position_overlay_hwnd};

#[cfg(not(windows))]
pub fn enumerate_monitors() -> Vec<MonitorInfo> {
    vec![MonitorInfo {
        id: "DISPLAY1".to_string(),
        name: "Display 1 (Primary)".to_string(),
        x: 0,
        y: 0,
        width: 1920,
        height: 1080,
        work_x: 0,
        work_y: 0,
        work_width: 1920,
        work_height: 1080,
        dpi: 96,
        scale_factor: 1.0,
        refresh_rate: 60,
        is_primary: true,
    }]
}

#[cfg(not(windows))]
pub fn apply_overlay_ex_style(_hwnd_raw: isize, _click_through: bool) -> Result<(), String> {
    Ok(())
}

#[cfg(not(windows))]
pub fn position_overlay_hwnd(_hwnd_raw: isize, _x: i32, _y: i32, _w: i32, _h: i32) -> Result<(), String> {
    Ok(())
}

#[cfg(not(windows))]
pub fn is_process_elevated() -> bool {
    false
}
