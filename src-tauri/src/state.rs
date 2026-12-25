use std::collections::HashMap;
use std::sync::{Arc, RwLock};

use crate::models::{CatClawsConfig, MonitorInfo, OverlayMode, OverlayRuntimeState, ShortcutStatus};
use crate::storage::StorageManager;
use crate::telemetry::registry::MetricRegistry;

pub struct AppState {
    pub config: Arc<RwLock<CatClawsConfig>>,
    pub storage: Arc<StorageManager>,
    pub monitors: Arc<RwLock<Vec<MonitorInfo>>>,
    pub overlay_visible: Arc<RwLock<bool>>,
    pub overlay_paused: Arc<RwLock<bool>>,
    pub overlay_enabled: Arc<RwLock<bool>>,
    pub overlay_mode: Arc<RwLock<OverlayMode>>,
    pub active_monitor_id: Arc<RwLock<String>>,
    pub shortcut_statuses: Arc<RwLock<Vec<ShortcutStatus>>>,
    pub telemetry_registry: Arc<RwLock<MetricRegistry>>,
    pub overlay_windows: Arc<RwLock<HashMap<String, String>>>, // monitor_id -> window_label
}

impl AppState {
    pub fn new(storage: StorageManager, config: CatClawsConfig, monitors: Vec<MonitorInfo>) -> Self {
        let primary_id = monitors
            .iter()
            .find(|m| m.is_primary)
            .or_else(|| monitors.first())
            .map(|m| m.id.clone())
            .unwrap_or_else(|| "DISPLAY1".to_string());

        let active_monitor_id = config
            .preferences
            .last_monitor_id
            .clone()
            .filter(|id| monitors.iter().any(|m| &m.id == id))
            .unwrap_or(primary_id);

        Self {
            config: Arc::new(RwLock::new(config)),
            storage: Arc::new(storage),
            monitors: Arc::new(RwLock::new(monitors)),
            overlay_visible: Arc::new(RwLock::new(false)),
            overlay_paused: Arc::new(RwLock::new(false)),
            overlay_enabled: Arc::new(RwLock::new(true)),
            overlay_mode: Arc::new(RwLock::new(OverlayMode::ClickThrough)),
            active_monitor_id: Arc::new(RwLock::new(active_monitor_id)),
            shortcut_statuses: Arc::new(RwLock::new(Vec::new())),
            telemetry_registry: Arc::new(RwLock::new(MetricRegistry::new(120))),
            overlay_windows: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    pub fn runtime_state(&self) -> OverlayRuntimeState {
        let open_overlay_windows = self
            .overlay_windows
            .read()
            .map(|m| m.values().cloned().collect())
            .unwrap_or_default();

        OverlayRuntimeState {
            visible: *self.overlay_visible.read().unwrap_or_else(|e| e.into_inner()),
            paused: *self.overlay_paused.read().unwrap_or_else(|e| e.into_inner()),
            enabled: *self.overlay_enabled.read().unwrap_or_else(|e| e.into_inner()),
            mode: *self.overlay_mode.read().unwrap_or_else(|e| e.into_inner()),
            active_monitor_id: self
                .active_monitor_id
                .read()
                .unwrap_or_else(|e| e.into_inner())
                .clone(),
            open_overlay_windows,
            is_elevated: crate::windows::is_process_elevated(),
            is_portable: self.storage.is_portable,
            storage_dir: self.storage.data_dir.to_string_lossy().to_string(),
        }
    }
}
