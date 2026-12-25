use serde::{Deserialize, Serialize};
use std::collections::HashMap;

pub const CONFIG_SCHEMA_VERSION: u32 = 1;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OverlayMode {
    ClickThrough,
    Interactive,
}

impl Default for OverlayMode {
    fn default() -> Self {
        Self::ClickThrough
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SmoothnessProfile {
    Low,
    Balanced,
    Smooth,
    Adaptive,
}

impl Default for SmoothnessProfile {
    fn default() -> Self {
        Self::Balanced
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    pub id: String,
    pub name: String,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub work_x: i32,
    pub work_y: i32,
    pub work_width: u32,
    pub work_height: u32,
    pub dpi: u32,
    pub scale_factor: f64,
    pub refresh_rate: u32,
    pub is_primary: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GridConfig {
    pub visible: bool,
    pub show_horizontal: bool,
    pub show_vertical: bool,
    pub spacing_x: f64,
    pub spacing_y: f64,
    pub color: String,
    pub opacity: f64,
    pub thickness: f64,
    pub style: String, // "solid" | "dashed"
    pub snap_to_grid: bool,
}

impl Default for GridConfig {
    fn default() -> Self {
        Self {
            visible: true,
            show_horizontal: true,
            show_vertical: true,
            spacing_x: 40.0,
            spacing_y: 40.0,
            color: "#3f4654".to_string(),
            opacity: 0.35,
            thickness: 1.0,
            style: "solid".to_string(),
            snap_to_grid: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ObjectAppearance {
    pub primary_color: String,
    pub secondary_color: String,
    pub opacity: f64,
    pub background: String,
    pub border_radius: f64,
    pub border_color: String,
    pub border_thickness: f64,
    pub border_style: String, // "solid" | "dashed" | "dotted" | "none"
    pub shadow_enabled: bool,
    pub shadow_color: String,
    pub shadow_blur: f64,
    pub backdrop_blur: f64,
}

impl Default for ObjectAppearance {
    fn default() -> Self {
        Self {
            primary_color: "#e4e7ec".to_string(),
            secondary_color: "#38bdf8".to_string(),
            opacity: 1.0,
            background: "rgba(20, 23, 29, 0.72)".to_string(),
            border_radius: 6.0,
            border_color: "#2c333f".to_string(),
            border_thickness: 1.0,
            border_style: "solid".to_string(),
            shadow_enabled: false,
            shadow_color: "rgba(0,0,0,0.55)".to_string(),
            shadow_blur: 10.0,
            backdrop_blur: 0.0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ObjectTypography {
    pub font_family: String,
    pub font_size: f64,
    pub font_weight: u32,
    pub font_style: String,
    pub text_align: String,
    pub line_height: f64,
    pub letter_spacing: f64,
    pub text_color: String,
}

impl Default for ObjectTypography {
    fn default() -> Self {
        Self {
            font_family: "Segoe UI".to_string(),
            font_size: 13.0,
            font_weight: 500,
            font_style: "normal".to_string(),
            text_align: "left".to_string(),
            line_height: 1.35,
            letter_spacing: 0.0,
            text_color: "#eef1f5".to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ObjectAnimation {
    pub enabled: bool,
    pub style: String, // "none" | "pulse" | "fade" | "spin" | "breathe"
    pub duration_ms: u32,
    pub speed: f64,
    pub looping: bool,
}

impl Default for ObjectAnimation {
    fn default() -> Self {
        Self {
            enabled: false,
            style: "none".to_string(),
            duration_ms: 1200,
            speed: 1.0,
            looping: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlayObject {
    pub id: String,
    pub layer_id: String,
    pub name: String,
    pub kind: String, // "shape" | "reticle" | "image" | "video" | "audio" | "metric"
    pub subtype: String,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub rotation: f64,
    pub visible: bool,
    pub locked: bool,
    pub pinned: bool,
    pub center_locked: bool,
    pub z_index: i32,
    pub appearance: ObjectAppearance,
    pub typography: ObjectTypography,
    pub animation: ObjectAnimation,
    #[serde(default)]
    pub config: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Layer {
    pub id: String,
    pub name: String,
    pub layer_type: String, // "default" | "group" | "reticle" | "telemetry" | "media"
    pub parent_id: Option<String>,
    pub visible: bool,
    pub locked: bool,
    pub pinned: bool,
    pub opacity: f64,
    pub color: String,
    pub z_index: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlayProfile {
    pub id: String,
    pub name: String,
    pub monitor_id: Option<String>,
    pub layers: Vec<Layer>,
    pub objects: Vec<OverlayObject>,
    pub grid: GridConfig,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShortcutBinding {
    pub action: String,
    pub label: String,
    pub accelerator: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SmoothnessSettings {
    pub enabled: bool,
    pub profile: SmoothnessProfile,
    pub suspend_hidden: bool,
    pub pause_inactive_animations: bool,
    pub max_history_samples: usize,
}

impl Default for SmoothnessSettings {
    fn default() -> Self {
        Self {
            enabled: true,
            profile: SmoothnessProfile::Balanced,
            suspend_hidden: true,
            pause_inactive_animations: true,
            max_history_samples: 120,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TelemetrySettings {
    pub poll_interval_ms: u64,
    pub rtss_interval_ms: u64,
    pub enable_windows_native: bool,
    pub enable_amd_adlx: bool,
    pub enable_nvidia_nvapi: bool,
    pub enable_rtss: bool,
    pub enable_hwinfo: bool,
    pub gpu_priority: String, // "auto" | "adlx" | "nvapi" | "hwinfo"
}

impl Default for TelemetrySettings {
    fn default() -> Self {
        Self {
            poll_interval_ms: 1000,
            rtss_interval_ms: 500,
            enable_windows_native: true,
            enable_amd_adlx: true,
            enable_nvidia_nvapi: true,
            enable_rtss: true,
            enable_hwinfo: false,
            gpu_priority: "auto".to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppPreferences {
    pub autosave: bool,
    pub autosave_debounce_ms: u64,
    pub minimize_to_tray: bool,
    pub start_with_windows: bool,
    pub start_overlay_on_launch: bool,
    pub restore_previous_session: bool,
    pub last_monitor_id: Option<String>,
    pub overlay_enabled_by_monitor: HashMap<String, bool>,
    pub updater_repo: String,
}

impl Default for AppPreferences {
    fn default() -> Self {
        Self {
            autosave: true,
            autosave_debounce_ms: 800,
            minimize_to_tray: true,
            start_with_windows: false,
            start_overlay_on_launch: false,
            restore_previous_session: true,
            last_monitor_id: None,
            overlay_enabled_by_monitor: HashMap::new(),
            updater_repo: "narotechindia-code/CatClaws".to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CatClawsConfig {
    pub schema_version: u32,
    pub active_profile_id: String,
    pub profiles: Vec<OverlayProfile>,
    pub shortcuts: Vec<ShortcutBinding>,
    pub smoothness: SmoothnessSettings,
    pub telemetry: TelemetrySettings,
    pub preferences: AppPreferences,
    pub recently_used: Vec<String>,
}

impl Default for CatClawsConfig {
    fn default() -> Self {
        let now = chrono::Utc::now().to_rfc3339();
        let default_profile_id = "profile-default".to_string();
        let layer_reticles_id = "layer-reticles".to_string();
        let layer_metrics_id = "layer-metrics".to_string();
        let layer_shapes_id = "layer-shapes".to_string();

        let default_profile = OverlayProfile {
            id: default_profile_id.clone(),
            name: "Default Overlay".to_string(),
            monitor_id: None,
            layers: vec![
                Layer {
                    id: layer_shapes_id,
                    name: "Shapes & Media".to_string(),
                    layer_type: "default".to_string(),
                    parent_id: None,
                    visible: true,
                    locked: false,
                    pinned: false,
                    opacity: 1.0,
                    color: "#64748b".to_string(),
                    z_index: 10,
                },
                Layer {
                    id: layer_metrics_id.clone(),
                    name: "Telemetry".to_string(),
                    layer_type: "telemetry".to_string(),
                    parent_id: None,
                    visible: true,
                    locked: false,
                    pinned: true,
                    opacity: 1.0,
                    color: "#38bdf8".to_string(),
                    z_index: 20,
                },
                Layer {
                    id: layer_reticles_id.clone(),
                    name: "Center Reticle".to_string(),
                    layer_type: "reticle".to_string(),
                    parent_id: None,
                    visible: true,
                    locked: false,
                    pinned: true,
                    opacity: 1.0,
                    color: "#22c55e".to_string(),
                    z_index: 30,
                },
            ],
            objects: vec![
                OverlayObject {
                    id: "obj-reticle-default".to_string(),
                    layer_id: layer_reticles_id,
                    name: "Precision Crosshair".to_string(),
                    kind: "reticle".to_string(),
                    subtype: "precision-crosshair".to_string(),
                    x: 944.0,
                    y: 524.0,
                    width: 32.0,
                    height: 32.0,
                    rotation: 0.0,
                    visible: true,
                    locked: false,
                    pinned: true,
                    center_locked: true,
                    z_index: 30,
                    appearance: ObjectAppearance {
                        primary_color: "#22c55e".to_string(),
                        secondary_color: "#000000".to_string(),
                        opacity: 0.92,
                        background: "transparent".to_string(),
                        border_radius: 0.0,
                        border_color: "transparent".to_string(),
                        border_thickness: 0.0,
                        border_style: "none".to_string(),
                        shadow_enabled: false,
                        shadow_color: "rgba(0,0,0,0.6)".to_string(),
                        shadow_blur: 0.0,
                        backdrop_blur: 0.0,
                    },
                    typography: ObjectTypography::default(),
                    animation: ObjectAnimation::default(),
                    config: serde_json::json!({
                        "gap": 4,
                        "thickness": 2,
                        "outline": true,
                        "outlineThickness": 1,
                        "centerDot": true,
                        "dotSize": 2
                    }),
                },
                OverlayObject {
                    id: "obj-metrics-panel".to_string(),
                    layer_id: layer_metrics_id,
                    name: "System Monitor Panel".to_string(),
                    kind: "metric".to_string(),
                    subtype: "multi-panel".to_string(),
                    x: 24.0,
                    y: 24.0,
                    width: 248.0,
                    height: 118.0,
                    rotation: 0.0,
                    visible: true,
                    locked: false,
                    pinned: true,
                    center_locked: false,
                    z_index: 20,
                    appearance: ObjectAppearance::default(),
                    typography: ObjectTypography {
                        font_size: 12.0,
                        font_weight: 500,
                        ..Default::default()
                    },
                    animation: ObjectAnimation::default(),
                    config: serde_json::json!({
                        "metrics": ["cpu.usage", "ram.usage", "gpu.usage", "gpu.temperature", "gaming.fps"],
                        "showSource": true,
                        "showUnits": true,
                        "compact": true
                    }),
                },
            ],
            grid: GridConfig::default(),
            updated_at: now,
        };

        Self {
            schema_version: CONFIG_SCHEMA_VERSION,
            active_profile_id: default_profile_id,
            profiles: vec![default_profile],
            shortcuts: default_shortcuts(),
            smoothness: SmoothnessSettings::default(),
            telemetry: TelemetrySettings::default(),
            preferences: AppPreferences::default(),
            recently_used: vec![
                "reticle:precision-crosshair".to_string(),
                "metric:multi-panel".to_string(),
                "shape:rounded-rect".to_string(),
            ],
        }
    }
}

pub fn default_shortcuts() -> Vec<ShortcutBinding> {
    vec![
        ShortcutBinding {
            action: "toggle_editor".to_string(),
            label: "Show / Hide Editor".to_string(),
            accelerator: "Ctrl+Shift+C".to_string(),
            enabled: true,
        },
        ShortcutBinding {
            action: "toggle_visibility".to_string(),
            label: "Show / Hide Overlay".to_string(),
            accelerator: "Ctrl+Shift+H".to_string(),
            enabled: true,
        },
        ShortcutBinding {
            action: "toggle_pause".to_string(),
            label: "Pause / Resume Overlay".to_string(),
            accelerator: "Ctrl+Shift+P".to_string(),
            enabled: true,
        },
        ShortcutBinding {
            action: "toggle_disable".to_string(),
            label: "Disable / Enable Overlay".to_string(),
            accelerator: "Ctrl+Shift+D".to_string(),
            enabled: true,
        },
    ]
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlayRuntimeState {
    pub visible: bool,
    pub paused: bool,
    pub enabled: bool,
    pub mode: OverlayMode,
    pub active_monitor_id: String,
    pub open_overlay_windows: Vec<String>,
    pub is_elevated: bool,
    pub is_portable: bool,
    pub storage_dir: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShortcutStatus {
    pub action: String,
    pub accelerator: String,
    pub registered: bool,
    pub error: Option<String>,
}
