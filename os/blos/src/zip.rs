//! Copia de seguridad: ZIP sin compresión, que se abre en cualquier computadora. Lee sólo ZIP de este mismo tipo.
pub fn crc(b: &[u8]) -> u32 { !b.iter().fold(!0u32, |c, x| (0..8).fold(c ^ *x as u32, |c, _| (c >> 1) ^ (0xedb88320 & (c & 1).wrapping_neg()))) }
/// `date`: (año, mes, día), para que cada archivo tenga una fecha válida.
pub fn write(files: &[(String, Vec<u8>)], date: (i64, u32, u32)) -> Vec<u8> {
    let d = (((date.0 - 1980).clamp(0, 127) as u16) << 9) | ((date.1 as u16) << 5) | date.2 as u16; let (mut out, mut dir) = (vec![], vec![]);
    for (n, b) in files { let at = out.len() as u32; let mut h = vec![]; for v in [20u16, 0x800, 0, 0, d] { h.extend(v.to_le_bytes()); } for v in [crc(b), b.len() as u32, b.len() as u32] { h.extend(v.to_le_bytes()); } h.extend((n.len() as u16).to_le_bytes()); h.extend(0u16.to_le_bytes());
        out.extend(b"PK\x03\x04"); out.extend(&h); out.extend(n.bytes()); out.extend(b); dir.extend(b"PK\x01\x02\x14\x00"); dir.extend(&h); dir.extend([0u8; 10]); dir.extend(at.to_le_bytes()); dir.extend(n.bytes()); }
    let (n, at, len) = (files.len() as u16, out.len() as u32, dir.len() as u32); out.extend(dir); out.extend(b"PK\x05\x06\0\0\0\0"); out.extend(n.to_le_bytes()); out.extend(n.to_le_bytes()); out.extend(len.to_le_bytes()); out.extend(at.to_le_bytes()); out.extend([0, 0]); out
}
pub fn read(z: &[u8]) -> Option<Vec<(String, Vec<u8>)>> {
    let u2 = |o: usize| Some(u16::from_le_bytes(z.get(o..o + 2)?.try_into().ok()?) as usize); let u4 = |o: usize| Some(u32::from_le_bytes(z.get(o..o + 4)?.try_into().ok()?) as usize); let (mut o, mut v) = (0, vec![]);
    while z.get(o..o + 4)? == b"PK\x03\x04" { if u2(o + 8)? != 0 || u2(o + 6)? & 8 != 0 { return None; } let (len, nl, xl) = (u4(o + 18)?, u2(o + 26)?, u2(o + 28)?); let n = String::from_utf8(z.get(o + 30..o + 30 + nl)?.to_vec()).ok()?; let s = o + 30 + nl + xl; let b = z.get(s..s.checked_add(len)?)?.to_vec(); if crc(&b) as usize != u4(o + 14)? { return None; } o = s + len; v.push((n, b)); }
    (!v.is_empty()).then_some(v)
}
#[cfg(test)] mod tests { use super::*;
    #[test] fn ida_y_vuelta() { let f = vec![("notas/Ñandú.txt".to_string(), b"hola".to_vec()), ("vacio".to_string(), vec![])]; let z = write(&f, (2026, 12, 23)); assert_eq!(read(&z).unwrap(), f); let mut m = z.clone(); m[50] ^= 1; assert!(read(&m).is_none(), "dañado"); assert!(read(&z[..40]).is_none()); assert!(read(b"hola").is_none());
        let p = std::env::temp_dir().join(format!("blos-zip-{}.zip", std::process::id())); std::fs::write(&p, &z).unwrap(); if let Ok(o) = std::process::Command::new("python3").args(["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(z.namelist()[0])"]).arg(&p).output() { assert_eq!(String::from_utf8_lossy(&o.stdout).trim(), "notas/Ñandú.txt", "{}", String::from_utf8_lossy(&o.stderr)); } std::fs::remove_file(p).ok(); }
}
