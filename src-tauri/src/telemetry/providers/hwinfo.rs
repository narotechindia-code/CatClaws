use crate::telemetry::registry::{MetricSample, ProviderId, ProviderStatusInfo};

pub struct HwinfoProvider;

impl HwinfoProvider {
    pub fn new() -> Self {
        Self
    }

    pub fn poll(&self, enabled: bool) -> (ProviderStatusInfo, Vec<MetricSample>) {
        if !enabled {
            return (
                ProviderStatusInfo {
                    id: ProviderId::Hwinfo,
                    display_name: "HWiNFO64".to_string(),
                    enabled: false,
                    available: false,
                    status: "disabled".to_string(),
                    detail: "Optional integration (disabled by default; note 12h free-tier shared memory timeout).".to_string(),
                    last_updated_ms: None,
                },
                vec![],
            );
        }

        #[cfg(windows)]
        {
            use windows::core::PCWSTR;
            use windows::Win32::Foundation::CloseHandle;
            use windows::Win32::System::Memory::{OpenFileMappingW, FILE_MAP_READ};

            unsafe {
                for candidate in ["HWiNFO_SENS_SM2\0", "Global\\HWiNFO_SENS_SM2\0"] {
                    let name: Vec<u16> = candidate.encode_utf16().collect();
                    if let Ok(handle) = OpenFileMappingW(FILE_MAP_READ.0, false, PCWSTR(name.as_ptr())) {
                        let _ = CloseHandle(handle);
                        return (
                            ProviderStatusInfo {
                                id: ProviderId::Hwinfo,
                                display_name: "HWiNFO64".to_string(),
                                enabled: true,
                                available: true,
                                status: "detected".to_string(),
                                detail: "HWiNFO shared memory active (note: free tier times out after 12 hours).".to_string(),
                                last_updated_ms: Some(chrono::Utc::now().timestamp_millis()),
                            },
                            vec![],
                        );
                    }
                }
            }
        }

        (
            ProviderStatusInfo {
                id: ProviderId::Hwinfo,
                display_name: "HWiNFO64".to_string(),
                enabled: true,
                available: false,
                status: "unavailable".to_string(),
                detail: "HWiNFO64 shared memory is not active. Enable Shared Memory Support in HWiNFO64 settings.".to_string(),
                last_updated_ms: None,
            },
            vec![],
        )
    }
}
