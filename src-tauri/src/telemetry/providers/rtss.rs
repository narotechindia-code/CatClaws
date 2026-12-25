use crate::telemetry::registry::{MetricSample, ProviderId, ProviderStatusInfo};

pub struct RtssProvider;

impl RtssProvider {
    pub fn new() -> Self {
        Self
    }

    pub fn poll(&self, enabled: bool) -> (ProviderStatusInfo, Vec<MetricSample>) {
        if !enabled {
            return (
                ProviderStatusInfo {
                    id: ProviderId::Rtss,
                    display_name: "RTSS (Shared Memory v2)".to_string(),
                    enabled: false,
                    available: false,
                    status: "disabled".to_string(),
                    detail: "Disabled by user settings.".to_string(),
                    last_updated_ms: None,
                },
                vec![],
            );
        }

        let now_ms = chrono::Utc::now().timestamp_millis();

        #[cfg(windows)]
        {
            match read_rtss_shared_memory(now_ms) {
                Ok((fps, frametime_ms, version_str)) => {
                    let fps_valid = fps.is_some();
                    let ft_valid = frametime_ms.is_some();
                    let samples = vec![
                        MetricSample {
                            id: "gaming.fps".to_string(),
                            display_name: "FPS".to_string(),
                            value: fps.map(|f| (f * 10.0).round() / 10.0),
                            unit: "FPS".to_string(),
                            source_provider: ProviderId::Rtss,
                            source_label: "RTSS".to_string(),
                            hardware_id: "Foreground App".to_string(),
                            timestamp_ms: now_ms,
                            available: fps_valid,
                            valid: fps_valid,
                            is_stale: !fps_valid,
                            history: vec![],
                        },
                        MetricSample {
                            id: "gaming.frametime".to_string(),
                            display_name: "Frame Time".to_string(),
                            value: frametime_ms.map(|ft| (ft * 100.0).round() / 100.0),
                            unit: "ms".to_string(),
                            source_provider: ProviderId::Rtss,
                            source_label: "RTSS".to_string(),
                            hardware_id: "Foreground App".to_string(),
                            timestamp_ms: now_ms,
                            available: ft_valid,
                            valid: ft_valid,
                            is_stale: !ft_valid,
                            history: vec![],
                        },
                    ];
                    let detail = if fps_valid {
                        format!("Connected to RTSSSharedMemoryV2 ({})", version_str)
                    } else {
                        format!("Connected ({}) — waiting for an active 3D game frame.", version_str)
                    };
                    return (
                        ProviderStatusInfo {
                            id: ProviderId::Rtss,
                            display_name: "RTSS (Shared Memory v2)".to_string(),
                            enabled: true,
                            available: true,
                            status: "connected".to_string(),
                            detail,
                            last_updated_ms: Some(now_ms),
                        },
                        samples,
                    );
                }
                Err(reason) => {
                    return (
                        ProviderStatusInfo {
                            id: ProviderId::Rtss,
                            display_name: "RTSS (Shared Memory v2)".to_string(),
                            enabled: true,
                            available: false,
                            status: "unavailable".to_string(),
                            detail: reason,
                            last_updated_ms: None,
                        },
                        vec![],
                    );
                }
            }
        }

        #[cfg(not(windows))]
        (
            ProviderStatusInfo {
                id: ProviderId::Rtss,
                display_name: "RTSS (Shared Memory v2)".to_string(),
                enabled: true,
                available: false,
                status: "unavailable".to_string(),
                detail: "RTSS is Windows-only.".to_string(),
                last_updated_ms: None,
            },
            vec![],
        )
    }
}

#[cfg(windows)]
fn read_rtss_shared_memory(_now_ms: i64) -> Result<(Option<f64>, Option<f64>, String), String> {
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Memory::{
        MapViewOfFile, OpenFileMappingW, UnmapViewOfFile, FILE_MAP_READ,
    };

    const RTSS_SIGNATURE: u32 = 0x52545353; // 'RTSS'
    const FILE_MAP_READ_U32: u32 = FILE_MAP_READ.0;

    unsafe {
        // RTSS creates its mapping as "RTSSSharedMemoryV2" (session local);
        // some configurations use "Global\RTSSSharedMemoryV2". Try both!
        let mut handle_opt = None;
        for candidate in ["RTSSSharedMemoryV2\0", "Global\\RTSSSharedMemoryV2\0"] {
            let name: Vec<u16> = candidate.encode_utf16().collect();
            if let Ok(h) = OpenFileMappingW(FILE_MAP_READ_U32, false, PCWSTR(name.as_ptr())) {
                handle_opt = Some(h);
                break;
            }
        }
        let handle = handle_opt.ok_or_else(|| "RivaTuner Statistics Server shared memory not found (is RTSS running?).".to_string())?;
        let view = MapViewOfFile(handle, FILE_MAP_READ, 0, 0, 0);
        if view.Value.is_null() {
            let _ = CloseHandle(handle);
            return Err("Could not map RTSS shared memory.".to_string());
        }

        let base = view.Value as *const u8;
        let sig = u32::from_le_bytes(*(base as *const [u8; 4]));
        let version = u32::from_le_bytes(*(base.add(4) as *const [u8; 4]));
        let app_entry_size = u32::from_le_bytes(*(base.add(8) as *const [u8; 4]));
        let app_arr_offset = u32::from_le_bytes(*(base.add(12) as *const [u8; 4]));
        let app_arr_size = u32::from_le_bytes(*(base.add(16) as *const [u8; 4]));

        if sig != RTSS_SIGNATURE || version < 0x0002_0000 {
            let _ = UnmapViewOfFile(view);
            let _ = CloseHandle(handle);
            return Err("Incompatible RTSS shared memory version.".to_string());
        }

        let major = (version >> 16) & 0xFFFF;
        let minor = version & 0xFFFF;
        let version_str = format!("v{}.{}", major, minor);

        // Scan active app slots for latest non-zero frame time (simplified safe read)
        let mut best_fps: Option<f64> = None;
        let mut best_ft_ms: Option<f64> = None;
        let mut newest_time1 = 0u32;

        if app_entry_size >= 288 && app_arr_size > 0 && app_arr_size <= 256 {
            for i in 0..app_arr_size {
                let entry_ptr = base.add((app_arr_offset + i * app_entry_size) as usize);
                let pid = u32::from_le_bytes(*(entry_ptr as *const [u8; 4]));
                if pid == 0 {
                    continue;
                }
                // RTSS_SHARED_MEMORY_APP_ENTRY (v2.x):
                //   0: dwProcessID (u32)
                //   4: szName[260] (char[260])
                // 264: dwFlags (u32)
                // 268: dwTime0 (u32)
                // 272: dwTime1 (u32)
                // 276: dwFrames (u32)
                // 280: dwFrameTime (u32, microseconds)
                let time0 = u32::from_le_bytes(*(entry_ptr.add(268) as *const [u8; 4]));
                let time1 = u32::from_le_bytes(*(entry_ptr.add(272) as *const [u8; 4]));
                let frames = u32::from_le_bytes(*(entry_ptr.add(276) as *const [u8; 4]));
                let frame_time_us = u32::from_le_bytes(*(entry_ptr.add(280) as *const [u8; 4]));

                let has_window_fps = time1 > time0 && frames > 0;
                let has_frame_time = frame_time_us > 0;
                if !has_window_fps && !has_frame_time {
                    continue;
                }

                if time1 >= newest_time1 {
                    newest_time1 = time1;
                    if has_window_fps {
                        let elapsed_ms = (time1 - time0) as f64;
                        if elapsed_ms > 0.0 {
                            best_fps = Some((frames as f64 * 1000.0) / elapsed_ms);
                        }
                    } else if has_frame_time {
                        best_fps = Some(1_000_000.0 / frame_time_us as f64);
                    }
                    if has_frame_time {
                        best_ft_ms = Some(frame_time_us as f64 / 1000.0);
                    } else if let Some(f) = best_fps {
                        if f > 0.0 {
                            best_ft_ms = Some(1000.0 / f);
                        }
                    }
                }
            }
        }

        let _ = UnmapViewOfFile(view);
        let _ = CloseHandle(handle);
        Ok((best_fps, best_ft_ms, version_str))
    }
}
