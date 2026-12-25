//! Plan Pro sin conexión: el servidor de Blackline firma un comprobante y acá sólo se verifica.
//! Formato: BLOS1.<datos en base64url>.<firma Ed25519 en base64url>; datos = {"plan","email","exp"}.
use ed25519_dalek::{Signature, VerifyingKey};
use serde::Deserialize;
#[derive(Deserialize, Debug, Clone, PartialEq)] pub struct License { pub plan: String, pub email: String, pub exp: u64 }
/// Clave pública del servicio de licencias (GET /api/os-key). BLOS_LICENSE_KEY la reemplaza para pruebas.
pub const PUBLIC_KEY: &str = match option_env!("BLOS_LICENSE_KEY") { Some(k) if !k.is_empty() => k, _ => "AnDpOtO377TfzssYxItaYCc11m2NpGginuREZsMYsOc" };
pub fn unb64(s: &str) -> Option<Vec<u8>> {
    let (mut out, mut acc, mut n) = (vec![], 0u32, 0);
    for b in s.trim_end_matches('=').bytes() {
        let v = match b { b'A'..=b'Z' => b - b'A', b'a'..=b'z' => b - b'a' + 26, b'0'..=b'9' => b - b'0' + 52, b'-' | b'+' => 62, b'_' | b'/' => 63, _ => return None };
        acc = acc << 6 | v as u32; n += 6; if n >= 8 { n -= 8; out.push((acc >> n) as u8); acc &= (1 << n) - 1; }
    }
    Some(out)
}
pub fn verify(token: &str, key: &str, now: u64) -> Result<License, &'static str> {
    let key: [u8; 32] = unb64(key).and_then(|k| k.try_into().ok()).ok_or("nokey")?;
    let key = VerifyingKey::from_bytes(&key).map_err(|_| "nokey")?;
    let mut p = token.trim().split('.');
    let (Some("BLOS1"), Some(body), Some(sig), None) = (p.next(), p.next(), p.next(), p.next()) else { return Err("format") };
    let sig: [u8; 64] = unb64(sig).and_then(|s| s.try_into().ok()).ok_or("format")?;
    key.verify_strict(format!("BLOS1.{body}").as_bytes(), &Signature::from_bytes(&sig)).map_err(|_| "signature")?;
    let l: License = serde_json::from_slice(&unb64(body).ok_or("format")?).map_err(|_| "format")?;
    if l.exp <= now { return Err("expired"); }
    if !["pro", "studio", "trial"].contains(&l.plan.as_str()) { return Err("plan"); }
    Ok(l)
}
#[cfg(test)]
mod tests { use super::*; use ed25519_dalek::{Signer, SigningKey};
    fn b64(b: &[u8]) -> String { const T: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"; b.chunks(3).flat_map(|c| { let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32; (0..=c.len()).map(move |i| T[(n >> (18 - 6 * i) & 63) as usize] as char) }).collect() }
    /// Emitido por osLicense() de billing/worker.js con la clave de prueba (ver tests/os-license.test.cjs).
    #[test] fn acepta_lo_que_firma_el_servidor() { let pk = b64(SigningKey::from_bytes(&[7; 32]).verifying_key().as_bytes()); let t = "BLOS1.eyJwbGFuIjoicHJvIiwiZW1haWwiOiJhQGIuYyIsImV4cCI6NDEwMjQ0NDgwMH0.Ir8xHKtVA7LpMAo1uMEX6aOXpZUTYblkKKnswLf6b_1Jqzs0g6djmOE2v99OUqG8rvxfjZ0kS8bnIjlWQKKlCw"; let l = verify(t, &pk, 1000).unwrap(); assert_eq!((l.plan.as_str(), l.email.as_str(), l.exp), ("pro", "a@b.c", 4102444800)); }
    #[test] fn firma() {
        let k = SigningKey::from_bytes(&[7; 32]); let pk = b64(k.verifying_key().as_bytes());
        let mk = |j: &str| { let b = format!("BLOS1.{}", b64(j.as_bytes())); let s = k.sign(b.as_bytes()); format!("{b}.{}", b64(&s.to_bytes())) };
        let t = mk(r#"{"plan":"pro","email":"a@b.c","exp":100}"#);
        assert_eq!(verify(&t, &pk, 99).unwrap().plan, "pro"); assert_eq!(verify(&t, &pk, 100), Err("expired")); assert_eq!(verify(&t, "", 1), Err("nokey"));
        let other = SigningKey::from_bytes(&[8; 32]); assert_eq!(verify(&t, &b64(other.verifying_key().as_bytes()), 1), Err("signature"));
        let forged = format!("BLOS1.{}.{}", b64(br#"{"plan":"pro","email":"x","exp":9999}"#), t.rsplit('.').next().unwrap()); assert_eq!(verify(&forged, &pk, 1), Err("signature"));
        assert_eq!(verify(&mk(r#"{"plan":"free","email":"a","exp":100}"#), &pk, 1), Err("plan")); assert_eq!(verify("hola", &pk, 1), Err("format"));
    }
}
