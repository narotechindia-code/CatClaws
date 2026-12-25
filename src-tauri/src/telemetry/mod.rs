pub mod providers;
pub mod registry;

use std::time::Duration;
use tauri::{AppHandle, Emitter};

use crate::telemetry::providers::{
    adlx::AmdAdlxProvider, hwinfo::HwinfoProvider, nvapi::NvidiaNvapiProvider, rtss::RtssProvider,
    windows_native::WindowsNativeProvider,
};

pub fn spawn_telemetry_collector(app: AppHandle, state: AppStateRef) {
    std::thread::Builder::new()
        .name("catclaws-telemetry".to_string())
        .spawn(move || {
            let mut win_native = WindowsNativeProvider::new();
            let adlx = AmdAdlxProvider::new();
            let nvapi = NvidiaNvapiProvider::new();
            let rtss = RtssProvider::new();
            let hwinfo = HwinfoProvider::new();

            loop {
                let (settings, max_samples) = {
                    let cfg = state.config.read().unwrap_or_else(|e| e.into_inner());
                    (cfg.telemetry.clone(), cfg.smoothness.max_history_samples)
                };

                let now_ms = chrono::Utc::now().timestamp_millis();
                let stale_threshold_ms = (settings.poll_interval_ms.max(250) * 3) as i64;

                let (win_status, win_samples) = win_native.poll(settings.enable_windows_native);
                let (adlx_status, adlx_samples) = adlx.poll(settings.enable_amd_adlx);
                let (nv_status, nv_samples) = nvapi.poll(settings.enable_nvidia_nvapi);
                let (rtss_status, rtss_samples) = rtss.poll(settings.enable_rtss);
                let (hw_status, hw_samples) = hwinfo.poll(settings.enable_hwinfo);

                let snapshot = {
                    let mut reg = state.telemetry_registry.write().unwrap_or_else(|e| e.into_inner());
                    reg.set_max_samples(max_samples);
                    reg.update_provider_status(win_status);
                    reg.update_provider_status(adlx_status);
                    reg.update_provider_status(nv_status);
                    reg.update_provider_status(rtss_status);
                    reg.update_provider_status(hw_status);

                    for s in win_samples
                        .into_iter()
                        .chain(adlx_samples)
                        .chain(nv_samples)
                        .chain(rtss_samples)
                        .chain(hw_samples)
                    {
                        reg.upsert_sample(s);
                    }
                    reg.mark_stale(now_ms, stale_threshold_ms);
                    reg.snapshot()
                };

                let _ = app.emit("telemetry:snapshot", &snapshot);

                let sleep_ms = settings.poll_interval_ms.clamp(250, 10_000);
                std::thread::sleep(Duration::from_millis(sleep_ms));
            }
        })
        .expect("Failed to spawn telemetry collector thread");
}

#[derive(Clone)]
pub struct AppStateRef {
    pub config: std::sync::Arc<std::sync::RwLock<crate::models::CatClawsConfig>>,
    pub telemetry_registry: std::sync::Arc<std::sync::RwLock<registry::MetricRegistry>>,
}
