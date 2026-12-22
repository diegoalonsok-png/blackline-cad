mod canvas; mod input; mod license; mod module; mod screen; mod shell; mod init; mod sysinfo;
fn main() {
    let arg = std::env::args().nth(1).unwrap_or_default();
    if std::process::id() == 1 { init::run() }
    match arg.as_str() {
        "shell" => std::process::exit(shell::run()),
        "--version" => println!("Blackline OS {}", env!("CARGO_PKG_VERSION")),
        _ => { eprintln!("Blackline OS {}: el núcleo lo inicia como /init", env!("CARGO_PKG_VERSION")); std::process::exit(2) }
    }
}
