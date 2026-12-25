use std::fs;
use std::path::{Path, PathBuf};

use crate::error::{AppError, AppResult};
use crate::models::{CatClawsConfig, CONFIG_SCHEMA_VERSION};

const MAX_CONFIG_BYTES: u64 = 10 * 1024 * 1024; // 10 MB safety cap
const CONFIG_FILE_NAME: &str = "config.json";
const BACKUP_FILE_NAME: &str = "config.backup.json";

pub struct StorageManager {
    pub data_dir: PathBuf,
    pub is_portable: bool,
}

impl StorageManager {
    pub fn init() -> AppResult<Self> {
        let (data_dir, is_portable) = resolve_data_dir();
        fs::create_dir_all(&data_dir)?;
        fs::create_dir_all(data_dir.join("logs"))?;
        fs::create_dir_all(data_dir.join("backups"))?;
        Ok(Self {
            data_dir,
            is_portable,
        })
    }

    pub fn config_path(&self) -> PathBuf {
        self.data_dir.join(CONFIG_FILE_NAME)
    }

    pub fn backup_path(&self) -> PathBuf {
        self.data_dir.join("backups").join(BACKUP_FILE_NAME)
    }

    pub fn load_or_default(&self) -> CatClawsConfig {
        let path = self.config_path();
        if path.exists() {
            match self.read_and_validate_file(&path) {
                Ok(cfg) => return cfg,
                Err(e) => {
                    tracing::warn!("Primary config invalid ({}), trying backup.", e);
                }
            }
        }

        let backup = self.backup_path();
        if backup.exists() {
            match self.read_and_validate_file(&backup) {
                Ok(cfg) => {
                    tracing::info!("Recovered configuration from backup.");
                    return cfg;
                }
                Err(e) => {
                    tracing::warn!("Backup config invalid ({}), resetting to defaults.", e);
                }
            }
        }

        let default_cfg = CatClawsConfig::default();
        if let Err(e) = self.save_atomic(&default_cfg) {
            tracing::error!("Failed to write initial default config: {}", e);
        }
        default_cfg
    }

    pub fn save_atomic(&self, config: &CatClawsConfig) -> AppResult<()> {
        validate_config(config)?;
        fs::create_dir_all(&self.data_dir)?;
        let config_path = self.config_path();
        let backup_path = self.backup_path();

        if config_path.exists() {
            let _ = fs::copy(&config_path, &backup_path);
        }

        let payload = serde_json::to_vec_pretty(config)?;
        if payload.len() as u64 > MAX_CONFIG_BYTES {
            return Err(AppError::invalid_input("Configuration exceeds maximum allowed size."));
        }

        let tmp_path = self.data_dir.join("config.json.tmp");
        fs::write(&tmp_path, payload)?;
        if let Err(e) = fs::rename(&tmp_path, &config_path) {
            // Windows rename fallback when destination exists
            let _ = fs::remove_file(&config_path);
            fs::rename(&tmp_path, &config_path).map_err(|_| {
                let _ = fs::remove_file(&tmp_path);
                tracing::error!("Atomic rename failed: {}", e);
                AppError::io("Failed to save configuration atomically.")
            })?;
        }
        Ok(())
    }

    pub fn read_and_validate_file(&self, path: &Path) -> AppResult<CatClawsConfig> {
        let meta = fs::metadata(path)?;
        if meta.len() > MAX_CONFIG_BYTES {
            return Err(AppError::invalid_input("Configuration file is too large (max 10 MB)."));
        }
        let raw = fs::read_to_string(path)?;
        self.parse_and_validate_json(&raw)
    }

    pub fn parse_and_validate_json(&self, raw: &str) -> AppResult<CatClawsConfig> {
        if raw.len() as u64 > MAX_CONFIG_BYTES {
            return Err(AppError::invalid_input("Configuration data exceeds size limit."));
        }
        let mut cfg: CatClawsConfig = serde_json::from_str(raw)?;
        if cfg.schema_version == 0 || cfg.schema_version > CONFIG_SCHEMA_VERSION {
            return Err(AppError::invalid_input(
                "Unsupported configuration format version.",
            ));
        }
        validate_config(&cfg)?;
        // Future migrations hook
        cfg.schema_version = CONFIG_SCHEMA_VERSION;
        Ok(cfg)
    }

    pub fn export_to_path(&self, config: &CatClawsConfig, path: &Path) -> AppResult<()> {
        validate_config(config)?;
        let raw = serde_json::to_string_pretty(config)?;
        fs::write(path, raw)?;
        Ok(())
    }
}

fn resolve_data_dir() -> (PathBuf, bool) {
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            if exe_dir.join("catclaws.portable").exists() {
                return (exe_dir.join("data"), true);
            }
        }
    }

    #[cfg(windows)]
    {
        if let Ok(app_data) = std::env::var("APPDATA") {
            return (PathBuf::from(app_data).join("CatClaws"), false);
        }
    }

    (PathBuf::from("./data"), true)
}

pub fn validate_config(cfg: &CatClawsConfig) -> AppResult<()> {
    if cfg.profiles.is_empty() {
        return Err(AppError::invalid_input("Configuration must contain at least one profile."));
    }
    if cfg.profiles.len() > 100 {
        return Err(AppError::invalid_input("Too many profiles (max 100)."));
    }
    let allowed_kinds = ["shape", "reticle", "image", "video", "audio", "metric", "text", "clock", "widget"];
    for profile in &cfg.profiles {
        if profile.id.trim().is_empty() || profile.name.trim().is_empty() {
            return Err(AppError::invalid_input("Every profile requires a valid ID and name."));
        }
        if profile.objects.len() > 1000 {
            return Err(AppError::invalid_input("Profile exceeds maximum object count (1000)."));
        }
        for obj in &profile.objects {
            if !allowed_kinds.contains(&obj.kind.as_str()) {
                return Err(AppError::invalid_input(format!(
                    "Unsupported resource type: {}",
                    obj.kind
                )));
            }
            if !obj.x.is_finite()
                || !obj.y.is_finite()
                || !obj.width.is_finite()
                || !obj.height.is_finite()
                || !obj.rotation.is_finite()
            {
                return Err(AppError::invalid_input("Object geometry must be finite numbers."));
            }
            // Prevent path traversal inside media config fields
            if let Some(src) = obj.config.get("sourcePath").and_then(|v| v.as_str()) {
                if !is_safe_media_path(src) {
                    return Err(AppError::invalid_input(
                        "Invalid media path detected in configuration.",
                    ));
                }
            }
        }
    }
    Ok(())
}

pub fn is_safe_media_path(path_str: &str) -> bool {
    if path_str.is_empty() {
        return true;
    }
    if path_str.contains('\0') {
        return false;
    }
    let lower = path_str.to_lowercase();
    if lower.starts_with("http://")
        || lower.starts_with("https://")
        || lower.starts_with("javascript:")
        || lower.starts_with("file://")
        || lower.starts_with("\\\\")
    {
        return false;
    }
    let path = Path::new(path_str);
    for comp in path.components() {
        if matches!(comp, std::path::Component::ParentDir) {
            return false;
        }
    }
    true
}
