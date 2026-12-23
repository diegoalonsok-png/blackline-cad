//! Salida a pantalla por el framebuffer de Linux (/dev/fb0), en 32 o 16 bits por punto.
use crate::canvas::Canvas;
use std::{fs::OpenOptions, io, os::fd::AsRawFd};
#[repr(C)] #[derive(Default, Clone, Copy, Debug)] struct Field { offset: u32, length: u32, right: u32 }
#[repr(C)] #[derive(Default, Debug)]
struct Var { xres: u32, yres: u32, xv: u32, yv: u32, xo: u32, yo: u32, bpp: u32, gray: u32, r: Field, g: Field, b: Field, a: Field, rest: [u32; 20] }
#[repr(C)] #[derive(Default, Debug)]
struct Fix { id: [u8; 16], start: libc::c_ulong, len: u32, kind: u32, aux: u32, visual: u32, xs: u16, ys: u16, yw: u16, line: u32, mmio: libc::c_ulong, mmio_len: u32, accel: u32, cap: u16, res: [u16; 2] }
pub struct Screen { map: *mut u8, len: usize, line: usize, bytes: usize, var: Var, pub w: i32, pub h: i32, file: std::fs::File }
impl Screen {
    pub fn open() -> io::Result<Self> {
        let f = OpenOptions::new().read(true).write(true).open("/dev/fb0")?;
        let (mut var, mut fix) = (Var::default(), Fix::default());
        // SAFETY: las estructuras tienen el tamaño y la disposición de linux/fb.h.
        unsafe {
            if libc::ioctl(f.as_raw_fd(), 0x4600 as _, &mut var) < 0 || libc::ioctl(f.as_raw_fd(), 0x4602 as _, &mut fix) < 0 { return Err(io::Error::last_os_error()); }
            // Con la consola diferida del núcleo nadie activa la salida: se pide el mismo modo, forzado, y se quita el apagado.
            var.rest[1] = 128; libc::ioctl(f.as_raw_fd(), 0x4601 as _, &mut var); libc::ioctl(f.as_raw_fd(), 0x4611 as _, 0);
            libc::ioctl(f.as_raw_fd(), 0x4600 as _, &mut var); libc::ioctl(f.as_raw_fd(), 0x4602 as _, &mut fix);
            if ![16, 24, 32].contains(&var.bpp) || var.xres == 0 { return Err(io::Error::other(format!("formato de pantalla no admitido: {} bits", var.bpp))); }
            let len = fix.line as usize * var.yres as usize;
            let map = libc::mmap(std::ptr::null_mut(), len, libc::PROT_READ | libc::PROT_WRITE, libc::MAP_SHARED, f.as_raw_fd(), 0);
            // Algunos controladores no admiten mmap: se llega a la misma memoria de vídeo por /dev/mem o, si no, escribiendo en el dispositivo.
            let map = if map != libc::MAP_FAILED { map } else { let m = OpenOptions::new().read(true).write(true).open("/dev/mem").ok().filter(|_| fix.start != 0).map_or(libc::MAP_FAILED, |m| libc::mmap(std::ptr::null_mut(), len, libc::PROT_READ | libc::PROT_WRITE, libc::MAP_SHARED, m.as_raw_fd(), fix.start as libc::off_t)); crate::init::log(if m == libc::MAP_FAILED { "pantalla: por escritura" } else { "pantalla: por memoria de vídeo" }); if m == libc::MAP_FAILED { std::ptr::null_mut() } else { m } };
            Ok(Screen { map: map as *mut u8, len, line: fix.line as usize, bytes: var.bpp as usize / 8, w: var.xres as i32, h: var.yres as i32, var, file: f })
        }
    }
    pub fn show(&mut self, c: &Canvas) {
        // SAFETY: `map` cubre `len` bytes y se escribe sólo dentro de cada línea visible.
        let mut copy = vec![]; let out: &mut [u8] = if self.map.is_null() { copy.resize(self.len, 0); &mut copy } else { unsafe { std::slice::from_raw_parts_mut(self.map, self.len) } };
        let v = &self.var; let part = |p: u32, s: u32, f: Field| (((p >> s) & 255) >> (8 - f.length.min(8))) << f.offset;
        let direct = self.bytes == 4 && v.r.offset == 16 && v.g.offset == 8 && v.b.offset == 0;
        let mut row = vec![0u8; self.w as usize * self.bytes];
        for y in 0..self.h.min(c.h) as usize {
            let src = &c.px[y * c.w as usize..][..self.w.min(c.w) as usize];
            for (d, p) in row.chunks_exact_mut(self.bytes).zip(src) {
                let q = if direct { *p } else { part(*p, 16, v.r) | part(*p, 8, v.g) | part(*p, 0, v.b) };
                d.copy_from_slice(&q.to_le_bytes()[..self.bytes]);
            }
            out[y * self.line..][..row.len()].copy_from_slice(&row);
        }
        if self.map.is_null() { use std::os::unix::fs::FileExt; if let Err(e) = self.file.write_all_at(&copy, 0) { crate::init::log(&format!("pantalla: {e}")); } }
    }
}
