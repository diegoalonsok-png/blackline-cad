use std::io::{BufRead, Write};
fn main() {
    let mut a = unidades::App::new(std::env::var("BLOS_LANG").is_ok_and(|l| l == "en")); let show = |s: String| { println!("{s}"); std::io::stdout().flush().ok(); }; show(a.step(None));
    for l in std::io::stdin().lock().lines().map_while(Result::ok) { show(a.step(Some(&l))); }
}
