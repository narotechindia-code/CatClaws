use crate::telemetry::registry::{MetricSample, ProviderId, ProviderStatusInfo};
use sysinfo::{Disks, Networks, System};

pub struct WindowsNativeProvider {
    sys: System,
    disks: Disks,
    networks: Networks,
    last_net_rx: u64,
    last_net_tx: u64,
    last_poll_ms: i64,
    gpu_name: Option<String>,
    gpu_vram_mb: Option<f64>,
    cpu_name: String,
}

impl WindowsNativeProvider {
    pub fn new() -> Self {
        let mut sys = System::new_all();
        sys.refresh_all();
        let cpu_name = sys
            .cpus()
            .first()
            .map(|c| c.brand().trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "CPU".to_string());

        let networks = Networks::new_with_refreshed_list();
        let last_net_rx = networks.iter().map(|(_, d)| d.total_received()).sum();
        let last_net_tx = networks.iter().map(|(_, d)| d.total_transmitted()).sum();
        let (gpu_name, gpu_vram_mb) = query_primary_dxgi_adapter();

        Self {
            sys,
            disks: Disks::new_with_refreshed_list(),
            networks,
            last_net_rx,
            last_net_tx,
            last_poll_ms: chrono::Utc::now().timestamp_millis(),
            gpu_name,
            gpu_vram_mb,
            cpu_name,
        }
    }

    pub fn poll(&mut self, enabled: bool) -> (ProviderStatusInfo, Vec<MetricSample>) {
        let now_ms = chrono::Utc::now().timestamp_millis();
        if !enabled {
            return (
                ProviderStatusInfo {
                    id: ProviderId::WindowsNative,
                    display_name: "Windows Native".to_string(),
                    enabled: false,
                    available: true,
                    status: "disabled".to_string(),
                    detail: "Disabled by user settings.".to_string(),
                    last_updated_ms: None,
                },
                vec![],
            );
        }

        let dt_sec = ((now_ms - self.last_poll_ms).max(1) as f64) / 1000.0;
        self.last_poll_ms = now_ms;

        self.sys.refresh_cpu_usage();
        self.sys.refresh_memory();
        self.disks.refresh(true);
        self.networks.refresh(true);

        let cpu_usage = self.sys.global_cpu_usage() as f64;
        let cpu_freq_mhz = self
            .sys
            .cpus()
            .iter()
            .map(|c| c.frequency() as f64)
            .sum::<f64>()
            / (self.sys.cpus().len().max(1) as f64);

        let total_mem = self.sys.total_memory() as f64;
        let used_mem = self.sys.used_memory() as f64;
        let avail_mem = self.sys.available_memory() as f64;
        let ram_pct = if total_mem > 0.0 {
            (used_mem / total_mem) * 100.0
        } else {
            0.0
        };

        let rx_total: u64 = self.networks.iter().map(|(_, d)| d.total_received()).sum();
        let tx_total: u64 = self.networks.iter().map(|(_, d)| d.total_transmitted()).sum();
        let rx_mbps = (rx_total.saturating_sub(self.last_net_rx) as f64 / (1024.0 * 1024.0)) / dt_sec;
        let tx_mbps = (tx_total.saturating_sub(self.last_net_tx) as f64 / (1024.0 * 1024.0)) / dt_sec;
        self.last_net_rx = rx_total;
        self.last_net_tx = tx_total;

        let mut total_disk = 0u64;
        let mut avail_disk = 0u64;
        for d in &self.disks {
            total_disk = total_disk.saturating_add(d.total_space());
            avail_disk = avail_disk.saturating_add(d.available_space());
        }
        let disk_used_pct = if total_disk > 0 {
            ((total_disk.saturating_sub(avail_disk)) as f64 / total_disk as f64) * 100.0
        } else {
            0.0
        };

        let mut samples = vec![
            make_sample(
                "cpu.usage",
                "CPU Usage",
                Some(round1(cpu_usage)),
                "%",
                &self.cpu_name,
                now_ms,
            ),
            make_sample(
                "cpu.frequency",
                "CPU Clock",
                if cpu_freq_mhz > 0.0 { Some(round0(cpu_freq_mhz)) } else { None },
                "MHz",
                &self.cpu_name,
                now_ms,
            ),
        ];

        // Genuine per-logical-core CPU readings (like RTSS Internal HAL)
        let mut max_core = 0.0_f64;
        for (i, core) in self.sys.cpus().iter().enumerate() {
            let u = round1(core.cpu_usage() as f64);
            if u > max_core {
                max_core = u;
            }
            samples.push(make_sample(
                &format!("cpu.core_{}", i + 1),
                &format!("CPU{} Usage", i + 1),
                Some(u),
                "%",
                &self.cpu_name,
                now_ms,
            ));
        }
        samples.push(make_sample(
            "cpu.usage_max",
            "CPU Usage Max",
            Some(max_core),
            "%",
            &self.cpu_name,
            now_ms,
        ));

        samples.extend(vec![
            make_sample(
                "ram.usage",
                "RAM Usage",
                Some(round1(ram_pct)),
                "%",
                "System Memory",
                now_ms,
            ),
            make_sample(
                "ram.used_gb",
                "RAM Used",
                Some(round2(used_mem / 1_073_741_824.0)),
                "GB",
                "System Memory",
                now_ms,
            ),
            make_sample(
                "ram.available_gb",
                "RAM Available",
                Some(round2(avail_mem / 1_073_741_824.0)),
                "GB",
                "System Memory",
                now_ms,
            ),
            make_sample(
                "disk.usage",
                "Disk Used",
                Some(round1(disk_used_pct)),
                "%",
                "System Storage",
                now_ms,
            ),
            make_sample(
                "network.download",
                "Net Download",
                Some(round2(rx_mbps)),
                "MB/s",
                "Network",
                now_ms,
            ),
            make_sample(
                "network.upload",
                "Net Upload",
                Some(round2(tx_mbps)),
                "MB/s",
                "Network",
                now_ms,
            ),
        ]);

        if let Some(vram) = self.gpu_vram_mb {
            let gpu_hw = self.gpu_name.as_deref().unwrap_or("GPU");
            samples.push(make_sample(
                "gpu.vram_total",
                "GPU VRAM Total",
                Some(round0(vram)),
                "MB",
                gpu_hw,
                now_ms,
            ));
        }

        let detail = if let Some(ref gpu) = self.gpu_name {
            format!("CPU: {} | GPU: {}", self.cpu_name, gpu)
        } else {
            format!("CPU: {}", self.cpu_name)
        };

        (
            ProviderStatusInfo {
                id: ProviderId::WindowsNative,
                display_name: "Windows Native".to_string(),
                enabled: true,
                available: true,
                status: "connected".to_string(),
                detail,
                last_updated_ms: Some(now_ms),
            },
            samples,
        )
    }
}

fn make_sample(
    id: &str,
    name: &str,
    value: Option<f64>,
    unit: &str,
    hw: &str,
    now_ms: i64,
) -> MetricSample {
    let valid = value.is_some();
    MetricSample {
        id: id.to_string(),
        display_name: name.to_string(),
        value,
        unit: unit.to_string(),
        source_provider: ProviderId::WindowsNative,
        source_label: "Windows Native".to_string(),
        hardware_id: hw.to_string(),
        timestamp_ms: now_ms,
        available: valid,
        valid,
        is_stale: false,
        history: vec![],
    }
}

fn round0(v: f64) -> f64 {
    v.round()
}
fn round1(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}
fn round2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}

#[cfg(windows)]
fn query_primary_dxgi_adapter() -> (Option<String>, Option<f64>) {
    use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIFactory1};
    unsafe {
        if let Ok(factory) = CreateDXGIFactory1::<IDXGIFactory1>() {
            if let Ok(adapter) = factory.EnumAdapters1(0) {
                if let Ok(desc) = adapter.GetDesc1() {
                    let len = desc
                        .Description
                        .iter()
                        .position(|&c| c == 0)
                        .unwrap_or(desc.Description.len());
                    let name = String::from_utf16_lossy(&desc.Description[..len]).trim().to_string();
                    let vram_mb = (desc.DedicatedVideoMemory as f64) / (1024.0 * 1024.0);
                    return (
                        if name.is_empty() { None } else { Some(name) },
                        if vram_mb > 0.0 { Some(vram_mb) } else { None },
                    );
                }
            }
        }
    }
    (None, None)
}

#[cfg(not(windows))]
fn query_primary_dxgi_adapter() -> (Option<String>, Option<f64>) {
    (None, None)
}
