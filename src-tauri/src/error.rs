use serde::Serialize;
use std::fmt;

#[derive(Debug, Clone, Serialize)]
pub struct AppError {
    pub code: String,
    pub message: String,
}

impl AppError {
    pub fn new(code: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
        }
    }

    pub fn invalid_input(msg: impl Into<String>) -> Self {
        Self::new("INVALID_INPUT", msg)
    }

    pub fn io(msg: impl Into<String>) -> Self {
        Self::new("IO_ERROR", msg)
    }

    pub fn window(msg: impl Into<String>) -> Self {
        Self::new("WINDOW_ERROR", msg)
    }

    pub fn shortcut(msg: impl Into<String>) -> Self {
        Self::new("SHORTCUT_ERROR", msg)
    }

    pub fn telemetry(msg: impl Into<String>) -> Self {
        Self::new("TELEMETRY_ERROR", msg)
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "[{}] {}", self.code, self.message)
    }
}

impl std::error::Error for AppError {}

impl From<std::io::Error> for AppError {
    fn from(e: std::io::Error) -> Self {
        tracing::error!("I/O error: {}", e);
        Self::io("A file operation could not be completed.")
    }
}

impl From<serde_json::Error> for AppError {
    fn from(e: serde_json::Error) -> Self {
        tracing::error!("JSON error: {}", e);
        Self::invalid_input("The configuration data is invalid or corrupted.")
    }
}

pub type AppResult<T> = Result<T, AppError>;
