use crate::telemetry::registry::{MetricSample, ProviderId, ProviderStatusInfo};

pub struct NvidiaNvapiProvider {
    runtime_present: bool,
    status_detail: String,
}

impl NvidiaNvapiProvider {
    pub fn new() -> Self {
        let mut runtime_present = false;
        let mut status_detail = "NVIDIA NVAPI runtime (nvapi64.dll) not found on this system.".to_string();

        #[cfg(windows)]
        {
            let dll_path = std::path::Path::new(r"C:\Windows\System32\nvapi64.dll");
            if dll_path.exists() {
                unsafe {
                    if let Ok(lib) = libloading::Library::new(dll_path) {
                        let has_qi = lib
                            .get::<*const ()>(b"nvapi_QueryInterface\0")
                            .is_ok();
                        runtime_present = has_qi;
                        status_detail = if has_qi {
                            "nvapi64.dll loaded (nvapi_QueryInterface verified). Full GPU sensor binding pending NVAPI SDK.".to_string()
                        } else {
                            "nvapi64.dll found without nvapi_QueryInterface export.".to_string()
                        };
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
                    id: ProviderId::NvidiaNvapi,
                    display_name: "NVIDIA NVAPI".to_string(),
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
                id: ProviderId::NvidiaNvapi,
                display_name: "NVIDIA NVAPI".to_string(),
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
