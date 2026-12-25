use serde::{Deserialize, Serialize};
use std::collections::{HashMap, VecDeque};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ProviderId {
    WindowsNative,
    AmdAdlx,
    NvidiaNvapi,
    Rtss,
    Hwinfo,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderStatusInfo {
    pub id: ProviderId,
    pub display_name: String,
    pub enabled: bool,
    pub available: bool,
    pub status: String, // "connected" | "detected" | "unavailable" | "disabled" | "error"
    pub detail: String,
    pub last_updated_ms: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MetricSample {
    pub id: String,
    pub display_name: String,
    pub value: Option<f64>,
    pub unit: String,
    pub source_provider: ProviderId,
    pub source_label: String,
    pub hardware_id: String,
    pub timestamp_ms: i64,
    pub available: bool,
    pub valid: bool,
    pub is_stale: bool,
    pub history: Vec<f64>,
}

pub struct MetricRegistry {
    max_samples: usize,
    entries: HashMap<String, MetricSample>,
    histories: HashMap<String, VecDeque<f64>>,
    providers: HashMap<ProviderId, ProviderStatusInfo>,
}

impl MetricRegistry {
    pub fn new(max_samples: usize) -> Self {
        Self {
            max_samples: max_samples.clamp(30, 600),
            entries: HashMap::new(),
            histories: HashMap::new(),
            providers: HashMap::new(),
        }
    }

    pub fn set_max_samples(&mut self, max_samples: usize) {
        self.max_samples = max_samples.clamp(30, 600);
        for buf in self.histories.values_mut() {
            while buf.len() > self.max_samples {
                buf.pop_front();
            }
        }
    }

    pub fn update_provider_status(&mut self, info: ProviderStatusInfo) {
        self.providers.insert(info.id, info);
    }

    pub fn upsert_sample(&mut self, mut sample: MetricSample) {
        let buf = self
            .histories
            .entry(sample.id.clone())
            .or_insert_with(|| VecDeque::with_capacity(self.max_samples));
        if let Some(val) = sample.value {
            if val.is_finite() {
                if buf.len() >= self.max_samples {
                    buf.pop_front();
                }
                buf.push_back(val);
            }
        }
        sample.history = buf.iter().copied().collect();
        self.entries.insert(sample.id.clone(), sample);
    }

    pub fn mark_stale(&mut self, now_ms: i64, threshold_ms: i64) {
        for entry in self.entries.values_mut() {
            if now_ms.saturating_sub(entry.timestamp_ms) > threshold_ms {
                entry.is_stale = true;
            }
        }
    }

    pub fn snapshot(&self) -> TelemetrySnapshot {
        let mut metrics: Vec<MetricSample> = self.entries.values().cloned().collect();
        metrics.sort_by(|a, b| a.id.cmp(&b.id));

        let mut providers: Vec<ProviderStatusInfo> = self.providers.values().cloned().collect();
        providers.sort_by_key(|p| match p.id {
            ProviderId::WindowsNative => 0,
            ProviderId::AmdAdlx => 1,
            ProviderId::NvidiaNvapi => 2,
            ProviderId::Rtss => 3,
            ProviderId::Hwinfo => 4,
        });

        TelemetrySnapshot {
            metrics,
            providers,
            collected_at_ms: chrono::Utc::now().timestamp_millis(),
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TelemetrySnapshot {
    pub metrics: Vec<MetricSample>,
    pub providers: Vec<ProviderStatusInfo>,
    pub collected_at_ms: i64,
}
