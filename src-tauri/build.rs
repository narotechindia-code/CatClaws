fn main() {
    println!("cargo:rerun-if-changed=resources/catclaws.manifest");
    #[cfg(all(windows, feature = "admin-manifest"))]
    {
        let windows = tauri_build::WindowsAttributes::new()
            .app_manifest(include_str!("resources/catclaws.manifest"));
        let attrs = tauri_build::Attributes::new().windows_attributes(windows);
        tauri_build::try_build(attrs).expect("failed to run tauri-build");
        return;
    }

    #[cfg(not(all(windows, feature = "admin-manifest")))]
    tauri_build::build();
}
