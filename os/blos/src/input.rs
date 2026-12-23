//! Teclado, ratón y pantalla táctil por evdev; los aparatos se reconocen también si se conectan después.
use std::{collections::HashMap, fs::File, io::Read, os::fd::AsRawFd, os::unix::fs::OpenOptionsExt};
pub use crate::event::Event;
struct Dev { f: File, abs: Option<[(i32, i32); 2]>, touch: bool, pending: bool, down: bool, moved: bool, pad: Option<Pad> }
/// Panel táctil de portátil: mueve el puntero de forma relativa, con toque para hacer clic y dos dedos para desplazar.
#[derive(Default)] struct Pad { at: [i32; 2], last: Option<[i32; 2]>, on: bool, two: bool, dist: i32, ticks: u32, rest: i32 }
pub struct Input { devs: HashMap<String, Dev>, w: i32, h: i32, pub x: i32, pub y: i32, shift: bool, caps: bool, alt: bool, pub spanish: bool, pub has_touch: bool, pub has_pointer: bool }
#[repr(C)] #[derive(Clone, Copy)] struct AbsInfo { v: i32, min: i32, max: i32, fuzz: i32, flat: i32, res: i32 }
const EV: usize = std::mem::size_of::<libc::input_event>();
impl Input {
    pub fn new(w: i32, h: i32) -> Self { Input { devs: HashMap::new(), w, h, x: w / 2, y: h / 2, shift: false, caps: false, alt: false, spanish: true, has_touch: false, has_pointer: false } }
    pub fn scan(&mut self) {
        let Ok(dir) = std::fs::read_dir("/dev/input") else { return };
        for e in dir.flatten() {
            let n = e.file_name().to_string_lossy().into_owned();
            if !n.starts_with("event") || self.devs.contains_key(&n) { continue; }
            let Ok(f) = File::options().read(true).custom_flags(libc::O_NONBLOCK | libc::O_CLOEXEC).open(e.path()) else { continue };
            let fd = f.as_raw_fd();
            let abs = |axis: u64| { let mut a = AbsInfo { v: 0, min: 0, max: 0, fuzz: 0, flat: 0, res: 0 };
                // SAFETY: EVIOCGABS escribe una struct input_absinfo de 24 bytes.
                let r = unsafe { libc::ioctl(fd, ((2u64 << 30) | (24 << 16) | (0x45 << 8) | (0x40 + axis)) as _, &mut a) };
                (r >= 0 && a.max > a.min).then_some((a.min, a.max)) };
            let mut keys = [0u8; 96];
            // SAFETY: EVIOCGBIT(EV_KEY) escribe como máximo 96 bytes.
            unsafe { libc::ioctl(fd, ((2u64 << 30) | (96 << 16) | (0x45 << 8) | 0x21) as _, keys.as_mut_ptr()) };
            let bit = |k: usize| keys[k / 8] >> (k % 8) & 1 == 1;
            let pad = bit(0x145) && !bit(0x14c) && abs(0).is_some();
            let axes = (if pad { None } else { abs(0x35).zip(abs(0x36)) }).or_else(|| abs(0).zip(abs(1))).map(|(a, b)| [a, b]);
            let touch = axes.is_some() && bit(0x14a) && !bit(0x145); // BTN_TOUCH sin BTN_TOOL_FINGER: pantalla
            self.has_touch |= touch; self.has_pointer |= bit(0x110);
            self.devs.insert(n, Dev { f, abs: axes, touch, pending: false, down: false, moved: false, pad: pad.then(Pad::default) });
        }
    }
    pub fn wait(&self, ms: i32, extra: &[i32]) {
        let mut p: Vec<libc::pollfd> = self.devs.values().map(|d| d.f.as_raw_fd()).chain(extra.iter().copied()).map(|fd| libc::pollfd { fd, events: libc::POLLIN, revents: 0 }).collect();
        // SAFETY: el puntero y la cantidad corresponden al vector.
        unsafe { libc::poll(p.as_mut_ptr(), p.len() as _, ms) };
    }
    pub fn read(&mut self) -> Vec<Event> {
        let mut out = vec![]; let mut dead = vec![]; let names: Vec<String> = self.devs.keys().cloned().collect();
        for n in names {
            let mut buf = [0u8; EV * 64];
            loop {
                let r = self.devs.get_mut(&n).unwrap().f.read(&mut buf);
                let len = match r { Ok(0) => break, Ok(l) => l, Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => break, Err(_) => { dead.push(n.clone()); break; } };
                for b in buf[..len].chunks_exact(EV) { let t = u16::from_ne_bytes([b[EV - 8], b[EV - 7]]); let c = u16::from_ne_bytes([b[EV - 6], b[EV - 5]]); let v = i32::from_ne_bytes([b[EV - 4], b[EV - 3], b[EV - 2], b[EV - 1]]); self.event(&n, t, c, v, &mut out); }
            }
        }
        for n in dead { self.devs.remove(&n); }
        out
    }
    fn event(&mut self, n: &str, t: u16, c: u16, v: i32, out: &mut Vec<Event>) {
        let (w, h) = (self.w, self.h); let d = self.devs.get_mut(n).unwrap();
        if let (Some(p), Some(a)) = (&mut d.pad, d.abs) {
            match (t, c) {
                (3, 0) => { p.at[0] = v; return; } (3, 1) => { p.at[1] = v; return; } (3, _) => return,
                (1, 0x14a) => { p.on = v != 0; if p.on { p.last = None; p.dist = 0; p.ticks = 0; } else if p.dist < w / 100 && p.ticks < 25 && !p.two { out.push(Event::Press(self.x, self.y)); out.push(Event::Release(self.x, self.y)); } if !p.on { p.two = false; } return; }
                (1, 0x14d) => { if v != 0 { p.two = true; } p.last = None; return; } (1, 0x145 | 0x14e | 0x14f | 0x148) => { p.last = None; return; }
                (0, 0) if p.on => { p.ticks += 1; if let Some(l) = p.last { let k = w as f32 * 1.4 / (a[0].1 - a[0].0) as f32; let (dx, dy) = (((p.at[0] - l[0]) as f32 * k) as i32, ((p.at[1] - l[1]) as f32 * k) as i32);
                    if dx == 0 && dy == 0 { } else { p.dist += dx.abs() + dy.abs(); p.last = Some(p.at); if p.two { p.rest += dy; let n = p.rest / 40; if n != 0 { p.rest -= n * 40; out.push(Event::Scroll(n)); } } else { self.x = (self.x + dx).clamp(0, w - 1); self.y = (self.y + dy).clamp(0, h - 1); d.moved = true; } } } else { p.last = Some(p.at); } }
                _ => {}
            }
        }
        match (t, c) {
            (2, 0) => { self.x = (self.x + v).clamp(0, w - 1); d.moved = true; }
            (2, 1) => { self.y = (self.y + v).clamp(0, h - 1); d.moved = true; }
            (2, 8) => out.push(Event::Scroll(v)),
            (3, 0 | 0x35) => if let Some(a) = d.abs { self.x = ((v - a[0].0) as i64 * (w - 1) as i64 / (a[0].1 - a[0].0) as i64) as i32; d.moved = true; },
            (3, 1 | 0x36) => if let Some(a) = d.abs { self.y = ((v - a[1].0) as i64 * (h - 1) as i64 / (a[1].1 - a[1].0) as i64) as i32; d.moved = true; },
            (1, 0x110) => { d.pending = true; d.down = v != 0; }
            (1, 0x14a) if d.touch => { d.pending = true; d.down = v != 0; }
            (1, k) if v != 0 || matches!(k, 42 | 54 | 100) => self.key(k, v, out),
            (0, 0) => {
                if d.moved { d.moved = false; out.push(Event::Move(self.x, self.y)); }
                if d.pending { d.pending = false; out.push(if d.down { Event::Press(self.x, self.y) } else { Event::Release(self.x, self.y) }); }
            }
            _ => {}
        }
    }
    fn key(&mut self, k: u16, v: i32, out: &mut Vec<Event>) {
        match k { 42 | 54 => { self.shift = v != 0; return; } 100 => { self.alt = v != 0; return; } 58 => { if v == 1 { self.caps = !self.caps; } return; } _ => {} }
        out.extend(match k { 28 | 96 => Some(Event::Enter), 14 => Some(Event::Back), 1 => Some(Event::Esc), 15 => Some(Event::Tab), 103 => Some(Event::Up), 108 => Some(Event::Down), 105 => Some(Event::Left), 106 => Some(Event::Right), _ => letter(k, self.shift, self.caps, self.alt, self.spanish).map(Event::Char) });
    }
}
/// Distribuciones estadounidense y española (sin teclas muertas: AltGr + vocal da la vocal acentuada).
pub fn letter(k: u16, shift: bool, caps: bool, alt: bool, es: bool) -> Option<char> {
    let row = |first: u16, s: &str| s.chars().nth((k - first) as usize);
    let c = match k {
        2..=13 => return row(2, match (es, shift) { (false, false) => "1234567890-=", (false, true) => "!@#$%^&*()_+", (true, false) => if alt { "|@#~€¬" } else { "1234567890'¡" }, (true, true) => "!\"·$%&/()=?¿" }),
        57 => return Some(' '),
        16..=25 => row(16, "qwertyuiop")?, 30..=38 => row(30, "asdfghjkl")?, 44..=50 => row(44, "zxcvbnm")?,
        39 if es => 'ñ',
        _ => return match (k, es, shift) { (39, _, false) => Some(';'), (39, _, true) => Some(':'), (40, false, false) => Some('\''), (40, false, true) => Some('"'), (40, true, _) if alt => Some('{'), (43, true, _) if alt => Some('}'), (26, true, _) if alt => Some('['), (27, true, false) if !alt => Some('+'), (27, true, true) => Some('*'), (27, true, _) => Some(']'),
            (26, false, s) => Some(if s { '{' } else { '[' }), (27, false, s) => Some(if s { '}' } else { ']' }), (43, false, s) => Some(if s { '|' } else { '\\' }), (43, true, s) => Some(if s { 'Ç' } else { 'ç' }), (86, _, s) => Some(if s { '>' } else { '<' }),
            (51, e, s) => Some(match (e, s) { (_, false) => ',', (true, _) => ';', _ => '<' }), (52, e, s) => Some(match (e, s) { (_, false) => '.', (true, _) => ':', _ => '>' }), (53, e, s) => Some(match (e, s) { (true, false) => '-', (true, true) => '_', (_, false) => '/', _ => '?' }),
            (71..=73, ..) => "789".chars().nth(k as usize - 71), (75..=77, ..) => "456".chars().nth(k as usize - 75), (79..=81, ..) => "123".chars().nth(k as usize - 79), (82, ..) => Some('0'), (83, ..) => Some('.'), (74, ..) => Some('-'), (78, ..) => Some('+'), (55, ..) => Some('*'), (98, ..) => Some('/'), _ => None },
    };
    let c = if alt { match c { 'a' => 'á', 'e' => 'é', 'i' => 'í', 'o' => 'ó', 'u' => 'ú', x => x } } else { c };
    Some(if shift ^ caps { c.to_uppercase().next().unwrap() } else { c })
}
#[cfg(test)]
mod tests { use super::*;
    #[test] fn teclados() { assert_eq!(letter(16, false, false, false, true), Some('q')); assert_eq!(letter(39, true, false, false, true), Some('Ñ')); assert_eq!(letter(18, false, false, true, true), Some('é')); assert_eq!(letter(3, true, false, false, false), Some('@')); assert_eq!(letter(30, true, true, false, true), Some('a')); assert_eq!(letter(200, false, false, false, true), None); for k in 0..260 { for m in 0..16 { letter(k, m & 1 > 0, m & 2 > 0, m & 4 > 0, m & 8 > 0); } } }
}
