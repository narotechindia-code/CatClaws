use crate::telemetry::registry::{MetricSample, ProviderId, ProviderStatusInfo};

pub struct AmdAdlxProvider {
    runtime_present: bool,
    status_detail: String,
}

impl AmdAdlxProvider {
    pub fn new() -> Self {
        let mut runtime_present = false;
        let mut status_detail = "AMD ADLX runtime (amdadlx64.dll) not found on this system.".to_string();

        #[cfg(windows)]
        {
            let dll_path = std::path::Path::new(r"C:\Windows\System32\amdadlx64.dll");
            if dll_path.exists() {
                unsafe {
                    if let Ok(lib) = libloading::Library::new(dll_path) {
                        let has_init = lib
                            .get::<*const ()>(b"ADLXInitialize\0")
                            .is_ok();
                        runtime_present = true;
                        status_detail = if has_init {
                            "amdadlx64.dll loaded (ADLXInitialize verified). Full vtable sensor binding pending AMD ADLX SDK headers.".to_string()
                        } else {
                            "amdadlx64.dll detected in System32.".to_string()
                        };
                    } else {
                        status_detail = "amdadlx64.dll found but could not be loaded.".to_string();
                    }
                }
            }
        }

        Self {
            runtime_present,
            status_detail,
        }
    }

    pub fn poll(&self, enabled: bool) -> (ProviderStatusInfo, Vec<MetricSample>) {
        if !enabled {
            return (
                ProviderStatusInfo {
                    id: ProviderId::AmdAdlx,
                    display_name: "AMD ADLX".to_string(),
                    enabled: false,
                    available: self.runtime_present,
                    status: "disabled".to_string(),
                    detail: "Disabled by user settings.".to_string(),
                    last_updated_ms: None,
                },
                vec![],
            );
        }

        let now_ms = chrono::Utc::now().timestamp_millis();
        (
            ProviderStatusInfo {
                id: ProviderId::AmdAdlx,
                display_name: "AMD ADLX".to_string(),
                enabled: true,
                available: self.runtime_present,
                status: if self.runtime_present {
                    "detected".to_string()
                } else {
                    "unavailable".to_string()
                },
                detail: self.status_detail.clone(),
                last_updated_ms: if self.runtime_present { Some(now_ms) } else { None },
            },
            vec![],
        )
    }
}
