//! Blackline OS. La interfaz es la misma en un equipo (Linux) y en el navegador (WebAssembly); cambia sólo `platform`.
pub mod canvas; pub mod event; pub mod license; pub mod module; pub mod platform; pub mod shell; pub mod sysinfo; pub mod wall; pub mod zip;
#[cfg(target_os = "linux")] pub mod init;
#[cfg(target_os = "linux")] pub mod input;
#[cfg(target_os = "linux")] pub mod install;
#[cfg(target_os = "linux")] pub mod screen;
