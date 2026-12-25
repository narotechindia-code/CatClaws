use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

use serde_json::{json, Value};
use tauri::{AppHandle, Emitter, Manager};

use crate::models::{OverlayMode, OverlayObject};
use crate::overlay::{set_overlay_mode, set_overlay_visibility};
use crate::state::AppState;
use crate::storage::validate_config;

pub const MCP_PORT: u16 = 47821;
const MAX_HTTP_BYTES: usize = 512 * 1024;

pub struct McpServerHandle {
    pub running: Arc<AtomicBool>,
    pub port: u16,
}

impl McpServerHandle {
    pub fn start(app: AppHandle) -> Self {
        let running = Arc::new(AtomicBool::new(true));
        let flag = running.clone();

        std::thread::Builder::new()
            .name("catclaws-mcp".to_string())
            .spawn(move || {
                let addr = format!("127.0.0.1:{}", MCP_PORT);
                let listener = match TcpListener::bind(&addr) {
                    Ok(l) => {
                        tracing::info!("CatClaws MCP server listening on http://{}/mcp", addr);
                        l
                    }
                    Err(e) => {
                        tracing::warn!("Could not bind MCP server on {}: {}", addr, e);
                        flag.store(false, Ordering::SeqCst);
                        return;
                    }
                };
                let _ = listener.set_nonblocking(true);

                while flag.load(Ordering::SeqCst) {
                    match listener.accept() {
                        Ok((stream, _)) => {
                            let app_clone = app.clone();
                            std::thread::spawn(move || {
                                let _ = handle_connection(stream, &app_clone);
                            });
                        }
                        Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                            std::thread::sleep(Duration::from_millis(60));
                        }
                        Err(_) => {
                            std::thread::sleep(Duration::from_millis(120));
                        }
                    }
                }
            })
            .ok();

        Self {
            running,
            port: MCP_PORT,
        }
    }
}

fn handle_connection(mut stream: TcpStream, app: &AppHandle) -> std::io::Result<()> {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
    let mut buf = Vec::with_capacity(4096);
    let mut chunk = [0u8; 4096];

    let header_end = loop {
        let n = stream.read(&mut chunk)?;
        if n == 0 {
            return Ok(());
        }
        buf.extend_from_slice(&chunk[..n]);
        if buf.len() > MAX_HTTP_BYTES {
            return write_http(&mut stream, 413, &json!({"error": "Payload too large"}));
        }
        if let Some(pos) = find_subseq(&buf, b"\r\n\r\n") {
            break pos + 4;
        }
    };

    let headers_str = String::from_utf8_lossy(&buf[..header_end]);
    let mut lines = headers_str.lines();
    let req_line = lines.next().unwrap_or("");
    let mut parts = req_line.split_whitespace();
    let method = parts.next().unwrap_or("");
    let path = parts.next().unwrap_or("");

    if method == "OPTIONS" {
        return write_http(&mut stream, 200, &json!({"ok": true}));
    }

    if method == "GET" && (path == "/health" || path == "/") {
        return write_http(
            &mut stream,
            200,
            &json!({
                "name": "catclaws-mcp",
                "version": "0.1.0",
                "endpoint": format!("http://127.0.0.1:{}/mcp", MCP_PORT),
                "status": "online"
            }),
        );
    }

    if method != "POST" || path != "/mcp" {
        return write_http(&mut stream, 404, &json!({"error": "Use POST /mcp or GET /health"}));
    }

    let content_len: usize = headers_str
        .lines()
        .find_map(|l| {
            let lower = l.to_lowercase();
            if lower.starts_with("content-length:") {
                l.split(':').nth(1)?.trim().parse().ok()
            } else {
                None
            }
        })
        .unwrap_or(0);

    if content_len > MAX_HTTP_BYTES {
        return write_http(&mut stream, 413, &json!({"error": "Body too large"}));
    }

    while buf.len() < header_end + content_len {
        let n = stream.read(&mut chunk)?;
        if n == 0 {
            break;
        }
        buf.extend_from_slice(&chunk[..n]);
    }

    let body = &buf[header_end..buf.len().min(header_end + content_len)];
    let req: Value = match serde_json::from_slice(body) {
        Ok(v) => v,
        Err(_) => {
            return write_http(
                &mut stream,
                400,
                &json!({"jsonrpc": "2.0", "id": Value::Null, "error": {"code": -32700, "message": "Parse error"}}),
            )
        }
    };

    let id = req.get("id").cloned().unwrap_or(Value::Null);
    let rpc_method = req.get("method").and_then(|v| v.as_str()).unwrap_or("");
    let params = req.get("params").cloned().unwrap_or_else(|| json!({}));

    let resp = match rpc_method {
        "initialize" => json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": {
                "protocolVersion": "2024-11-05",
                "serverInfo": { "name": "catclaws-mcp", "version": "0.1.0" },
                "capabilities": { "tools": {} }
            }
        }),
        "tools/list" => json!({
            "jsonrpc": "2.0",
            "id": id,
            "result": { "tools": tool_definitions() }
        }),
        "tools/call" => {
            let name = params.get("name").and_then(|v| v.as_str()).unwrap_or("");
            let args = params.get("arguments").cloned().unwrap_or_else(|| json!({}));
            match execute_tool(app, name, &args) {
                Ok(val) => json!({
                    "jsonrpc": "2.0",
                    "id": id,
                    "result": {
                        "content": [{ "type": "text", "text": serde_json::to_string_pretty(&val).unwrap_or_default() }]
                    }
                }),
                Err(msg) => json!({
                    "jsonrpc": "2.0",
                    "id": id,
                    "result": {
                        "isError": true,
                        "content": [{ "type": "text", "text": msg }]
                    }
                }),
            }
        }
        _ => json!({
            "jsonrpc": "2.0",
            "id": id,
            "error": { "code": -32601, "message": format!("Method not found: {}", rpc_method) }
        }),
    };

    write_http(&mut stream, 200, &resp)
}

fn tool_definitions() -> Value {
    json!([
        { "name": "catclaws_get_status", "description": "Get CatClaws runtime status, displays, and active profile.", "inputSchema": { "type": "object", "properties": {} } },
        { "name": "catclaws_get_telemetry", "description": "Get real live hardware telemetry metrics and provider statuses.", "inputSchema": { "type": "object", "properties": {} } },
        { "name": "catclaws_get_config", "description": "Read the full active CatClaws configuration JSON.", "inputSchema": { "type": "object", "properties": {} } },
        { "name": "catclaws_set_overlay_visible", "description": "Show or hide the live transparent overlay.", "inputSchema": { "type": "object", "properties": { "visible": { "type": "boolean" } }, "required": ["visible"] } },
        { "name": "catclaws_set_overlay_paused", "description": "Pause or resume the live overlay.", "inputSchema": { "type": "object", "properties": { "paused": { "type": "boolean" } }, "required": ["paused"] } },
        { "name": "catclaws_set_overlay_mode", "description": "Switch overlay mode between click_through and interactive.", "inputSchema": { "type": "object", "properties": { "mode": { "type": "string", "enum": ["click_through", "interactive"] } }, "required": ["mode"] } },
        { "name": "catclaws_add_object", "description": "Add an overlay object (shape, reticle, metric, text, clock, widget).", "inputSchema": { "type": "object", "properties": { "object": { "type": "object" } }, "required": ["object"] } },
        { "name": "catclaws_update_object", "description": "Patch an existing overlay object by id.", "inputSchema": { "type": "object", "properties": { "id": { "type": "string" }, "patch": { "type": "object" } }, "required": ["id", "patch"] } },
        { "name": "catclaws_delete_object", "description": "Delete an overlay object by id.", "inputSchema": { "type": "object", "properties": { "id": { "type": "string" } }, "required": ["id"] } },
        { "name": "catclaws_switch_profile", "description": "Switch active overlay profile by id.", "inputSchema": { "type": "object", "properties": { "profileId": { "type": "string" } }, "required": ["profileId"] } },
        { "name": "catclaws_save_config", "description": "Save current configuration atomically to disk.", "inputSchema": { "type": "object", "properties": {} } }
    ])
}

fn execute_tool(app: &AppHandle, name: &str, args: &Value) -> Result<Value, String> {
    let state = app.try_state::<AppState>().ok_or("AppState unavailable")?;

    match name {
        "catclaws_get_status" => {
            let rt = state.runtime_state();
            let mons = state.monitors.read().unwrap_or_else(|e| e.into_inner()).clone();
            let cfg = state.config.read().unwrap_or_else(|e| e.into_inner()).clone();
            let active = cfg.profiles.iter().find(|p| p.id == cfg.active_profile_id);
            Ok(json!({
                "runtime": rt,
                "monitors": mons,
                "activeProfileId": cfg.active_profile_id,
                "activeProfileName": active.map(|p| &p.name),
                "objectCount": active.map(|p| p.objects.len()).unwrap_or(0),
            }))
        }
        "catclaws_get_telemetry" => {
            let snap = state.telemetry_registry.read().unwrap_or_else(|e| e.into_inner()).snapshot();
            serde_json::to_value(snap).map_err(|e| e.to_string())
        }
        "catclaws_get_config" => {
            let cfg = state.config.read().unwrap_or_else(|e| e.into_inner()).clone();
            serde_json::to_value(cfg).map_err(|e| e.to_string())
        }
        "catclaws_set_overlay_visible" => {
            let visible = args.get("visible").and_then(|v| v.as_bool()).ok_or("Missing boolean 'visible'")?;
            set_overlay_visibility(app, &state, visible).map_err(|e| e.to_string())?;
            serde_json::to_value(state.runtime_state()).map_err(|e| e.to_string())
        }
        "catclaws_set_overlay_paused" => {
            let paused = args.get("paused").and_then(|v| v.as_bool()).ok_or("Missing boolean 'paused'")?;
            *state.overlay_paused.write().unwrap_or_else(|e| e.into_inner()) = paused;
            let rt = state.runtime_state();
            let _ = app.emit("overlay:state-changed", &rt);
            serde_json::to_value(rt).map_err(|e| e.to_string())
        }
        "catclaws_set_overlay_mode" => {
            let mode = match args.get("mode").and_then(|v| v.as_str()).unwrap_or("") {
                "interactive" => OverlayMode::Interactive,
                "click_through" => OverlayMode::ClickThrough,
                _ => return Err("mode must be 'click_through' or 'interactive'".to_string()),
            };
            set_overlay_mode(app, &state, mode).map_err(|e| e.to_string())?;
            serde_json::to_value(state.runtime_state()).map_err(|e| e.to_string())
        }
        "catclaws_add_object" => {
            let raw = args.get("object").ok_or("Missing 'object'")?;
            let mut obj: OverlayObject = serde_json::from_value(raw.clone()).map_err(|e| e.to_string())?;
            let cfg_clone = {
                let mut cfg = state.config.write().unwrap_or_else(|e| e.into_inner());
                let active_id = cfg.active_profile_id.clone();
                let profile = cfg.profiles.iter_mut().find(|p| p.id == active_id).ok_or("No active profile")?;
                if !profile.layers.iter().any(|l| l.id == obj.layer_id) {
                    if let Some(first) = profile.layers.first() {
                        obj.layer_id = first.id.clone();
                    }
                }
                profile.objects.push(obj.clone());
                cfg.clone()
            };
            validate_config(&cfg_clone).map_err(|e| e.to_string())?;
            let _ = app.emit("overlay:config-updated", &cfg_clone);
            Ok(json!({ "added": obj.id }))
        }
        "catclaws_update_object" => {
            let id = args.get("id").and_then(|v| v.as_str()).ok_or("Missing 'id'")?;
            let patch = args.get("patch").and_then(|v| v.as_object()).ok_or("Missing 'patch' object")?;
            let cfg_clone = {
                let mut cfg = state.config.write().unwrap_or_else(|e| e.into_inner());
                let active_id = cfg.active_profile_id.clone();
                let profile = cfg.profiles.iter_mut().find(|p| p.id == active_id).ok_or("No active profile")?;
                let obj = profile.objects.iter_mut().find(|o| o.id == id).ok_or("Object not found")?;
                let mut val = serde_json::to_value(&*obj).map_err(|e| e.to_string())?;
                if let Some(map) = val.as_object_mut() {
                    for (k, v) in patch {
                        map.insert(k.clone(), v.clone());
                    }
                }
                *obj = serde_json::from_value(val).map_err(|e| e.to_string())?;
                cfg.clone()
            };
            validate_config(&cfg_clone).map_err(|e| e.to_string())?;
            let _ = app.emit("overlay:config-updated", &cfg_clone);
            Ok(json!({ "updated": id }))
        }
        "catclaws_delete_object" => {
            let id = args.get("id").and_then(|v| v.as_str()).ok_or("Missing 'id'")?;
            let cfg_clone = {
                let mut cfg = state.config.write().unwrap_or_else(|e| e.into_inner());
                let active_id = cfg.active_profile_id.clone();
                let profile = cfg.profiles.iter_mut().find(|p| p.id == active_id).ok_or("No active profile")?;
                profile.objects.retain(|o| o.id != id);
                cfg.clone()
            };
            let _ = app.emit("overlay:config-updated", &cfg_clone);
            Ok(json!({ "deleted": id }))
        }
        "catclaws_switch_profile" => {
            let pid = args.get("profileId").and_then(|v| v.as_str()).ok_or("Missing 'profileId'")?;
            let cfg_clone = {
                let mut cfg = state.config.write().unwrap_or_else(|e| e.into_inner());
                if !cfg.profiles.iter().any(|p| p.id == pid) {
                    return Err("Profile not found".to_string());
                }
                cfg.active_profile_id = pid.to_string();
                cfg.clone()
            };
            let _ = app.emit("overlay:config-updated", &cfg_clone);
            Ok(json!({ "activeProfileId": pid }))
        }
        "catclaws_save_config" => {
            let cfg = state.config.read().unwrap_or_else(|e| e.into_inner()).clone();
            state.storage.save_atomic(&cfg).map_err(|e| e.to_string())?;
            Ok(json!({ "saved": true }))
        }
        _ => Err(format!("Unknown tool: {}", name)),
    }
}

fn find_subseq(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    haystack.windows(needle.len()).position(|w| w == needle)
}

fn write_http(stream: &mut TcpStream, status: u16, body: &Value) -> std::io::Result<()> {
    let payload = serde_json::to_string(body).unwrap_or_else(|_| "{}".to_string());
    let reason = match status {
        200 => "OK",
        400 => "Bad Request",
        404 => "Not Found",
        413 => "Payload Too Large",
        _ => "Error",
    };
    let resp = format!(
        "HTTP/1.1 {} {}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: http://127.0.0.1\r\nConnection: close\r\n\r\n{}",
        status,
        reason,
        payload.len(),
        payload
    );
    stream.write_all(resp.as_bytes())
}
