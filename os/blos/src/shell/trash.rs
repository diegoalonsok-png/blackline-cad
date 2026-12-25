//! Papelera: lo borrado se guarda en «papelera» hasta vaciarla.
use super::*;
impl Shell {
    pub(super) fn trash_list(&self) -> Vec<(PathBuf, bool, u64)> { let mut v = fs::list(&self.root.join("papelera")); v.retain(|x| !x.1); v.sort(); v }
    fn free_name(d: &Path, p: &Path) -> PathBuf { let stem = p.file_stem().unwrap_or_default().to_string_lossy().into_owned(); let ext = p.extension().map_or(String::new(), |e| format!(".{}", e.to_string_lossy())); (1..).map(|i| d.join(if i == 1 { format!("{stem}{ext}") } else { format!("{stem} ({i}){ext}") })).find(|q| fs::read(q).is_err()).unwrap() }
    /// Mueve sin perder nunca el original: primero escribe la copia y recién después lo quita.
    fn shift_file(&mut self, p: &Path, to: &str) -> bool { let ok = fs::read(p).and_then(|b| fs::write(&Self::free_name(&self.root.join(to), p), &b)); match ok { Ok(()) => { fs::remove(p); self.trashed = self.trash_list().len(); self.count(); true } Err(e) => { self.msg = format!("{}: {e}", self.t("No se pudo mover", "Could not move")); false } } }
    pub(super) fn discard(&mut self, p: &Path) -> bool { self.shift_file(p, "papelera") }
    pub(super) fn recover(&mut self, p: &Path) { if self.shift_file(p, "notas") { self.load_tasks(); self.msg = self.t("Recuperado en Notas", "Restored to Notes"); } }
    pub(super) fn empty_trash(&mut self) { for f in self.trash_list() { fs::remove(&f.0); } self.trashed = self.trash_list().len(); self.msg = self.t("Papelera vacía", "Trash is empty"); }
    pub(super) fn trash_page(&mut self, b: Rect, y: &mut i32) {
        let h = self.t("Papelera", "Trash"); let v = self.trash_list(); let sub = if v.is_empty() { self.t("Está vacía. Las notas que borres quedan acá hasta que la vacíes.", "It is empty. Notes you delete stay here until you empty it.") } else { self.t("Tocá un archivo para recuperarlo.", "Tap a file to restore it.") }; self.heading(b, y, &h, &sub);
        for (p, _, n) in v.iter().take(300) { let name = p.file_name().unwrap_or_default().to_string_lossy().into_owned(); self.list(b, y, &Page::Notes, &name, &format!("{} · {}", sysinfo::size(*n), self.t("Recuperar", "Restore")), Act::Recover(p.clone())); }
        if !v.is_empty() { *y += self.u(10); let armed = self.armed == Some(Act::Empty); let l = if armed { self.t("¿Borrar para siempre?", "Delete for good?") } else { self.t("Vaciar papelera", "Empty trash") }; let bw = self.u(210).min(b.w); self.button(Rect::new(b.x, *y, bw, self.u(42)), &l, Act::Empty, armed); *y += self.u(56); }
    }
}
