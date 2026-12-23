/* Blackline 8: el escritorio de Blackline OS para computadoras de 8 bits. Un mismo programa para todas; lo propio de cada máquina está en hal_*.c. */
#include "num.h"
#include "datos.h"
#ifdef __CC65__
#pragma static-locals (on)
#endif
#define LINE_G (WALLS + 24)
static const u8 SOLID[8] = {255, 255, 255, 255, 255, 255, 255, 255};
/* fondo, barra, ventana, ícono, elegido, borde */
static const u8 THEMES[6][6] = {
  {AT(1, 0), AT(0, 7), AT(7, 0) | BRI, AT(7, 1) | BRI, AT(0, 5) | BRI, 0},
  {AT(5, 1), AT(7, 0) | BRI, AT(0, 7) | BRI, AT(1, 7) | BRI, AT(0, 6) | BRI, 1},
  {AT(7, 7) | BRI, AT(7, 0) | BRI, AT(0, 7) | BRI, AT(7, 0) | BRI, AT(7, 2) | BRI, 7},
  {AT(6, 0), AT(0, 6), AT(6, 0) | BRI, AT(0, 6), AT(0, 7) | BRI, 0},
  {AT(4, 0), AT(0, 4), AT(4, 0) | BRI, AT(0, 4), AT(0, 7) | BRI, 0},
  {AT(1, 1), AT(6, 1) | BRI, AT(7, 1) | BRI, AT(1, 6) | BRI, AT(7, 2) | BRI, 1}};
static const char *const T_ES[6] = {"Blackline", "Plano azul", "Papel", "Ámbar", "Fósforo", "Noche"};
static const char *const T_EN[6] = {"Blackline", "Blueprint", "Paper", "Amber", "Phosphor", "Night"};
static const char *const W_ES[4] = {"Cuadrícula", "Puntos", "Diagonal", "Liso"};
static const char *const W_EN[4] = {"Grid", "Dots", "Diagonal", "Plain"};
static const char *const A_ES[8] = {"Reloj", "Cuentas", "Notas", "Mes", "Plano", "Medidas", "Estilo", "Acerca"};
static const char *const A_EN[8] = {"Clock", "Sums", "Notes", "Month", "Draft", "Units", "Style", "About"};
static const char *const M_ES[12] = {"Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"};
static const char *const M_EN[12] = {"January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"};
static u8 en, theme, wall, hh, mm, ss, day, mon, lastmin; static u16 year, last, acc;
static char buf[34];
#define S(es, eng) (en ? (eng) : (es))
#define TH THEMES[theme]
static const u8 *gl(u8 c) { return FONT + ((u16)(u8)(c < 32 ? 0 : c < 127 ? c - 32 : c - 33) << 3); }
static void ch(u8 x, u8 y, u8 c, u8 a) { hal_cell(x, y, gl(c), a); }
static void text(u8 x, u8 y, const char *s, u8 a) { while (*s && x < 32) ch(x++, y, (u8)*s++, a); }
static u8 len(const char *s) { static u8 n; for (n = 0; s[n]; ++n); return n; }
static void mid(u8 x, u8 w, u8 y, const char *s, u8 a) { text(x + ((w - len(s)) >> 1), y, s, a); }
static void fill(u8 x, u8 y, u8 w, u8 h, u8 a) { for (; h; --h) hal_run(x, y++, w, a); }
static void line(u8 y, const char *s, u8 a) { static u8 x; for (x = 0; x < 32 && *s; ++x) ch(x, y, (u8)*s++, a); if (x < 32) hal_run(x, y, 32 - x, a); }
/* Letra centrada en dos casilleros de alto */
static void half(u8 x, u8 y, u8 c, u8 a) { static u8 g[16], i; static const u8 *p; p = gl(c); for (i = 0; i < 16; ++i) g[i] = i > 3 && i < 12 ? p[i - 4] : 0; hal_cell(x, y, g, a); hal_cell(x, y + 1, g + 8, a); }
static void half2(u8 x, u8 y, const char *s, u8 a) { while (*s) half(x++, y, (u8)*s++, a); }
static void rhalf(u8 x, u8 y, u8 w, const char *s, u8 a) { static u8 n; n = len(s); fill(x, y, w - n, 2, a); half2(x + w - n, y, s, a); }
/* Letra ampliada: z = 2 o 4 veces */
static void big(u8 x, u8 y, u8 c, u8 z, u8 a) {
  static u8 g[8], cx, cy, r, b, v, k; static const u8 *p; p = gl(c);
  for (cy = 0; cy < z; ++cy) for (cx = 0; cx < z; ++cx) {
    for (r = 0; r < 8; ++r) { v = p[z == 2 ? (cy << 2) + (r >> 1) : (cy << 1) + (r >> 2)]; k = 0;
      if (z == 2) { v = cx ? v << 4 : v; for (b = 0; b < 4; ++b) { k <<= 2; if (v & 128) k |= 3; v <<= 1; } }
      else { for (b = cx; b; --b) v <<= 2; if (v & 128) k = 0xf0; if (v & 64) k |= 0x0f; }
      g[r] = k; } hal_cell(x + cx, y + cy, g, a); }
}
static void bigtext(u8 x, u8 y, const char *s, u8 z, u8 a) { for (; *s; ++s, x += z) big(x, y, (u8)*s, z, a); }
static void put2(char *p, u8 v) { p[0] = '0' + v / 10; p[1] = '0' + v % 10; }
static void clocktext(u8 secs) { put2(buf, hh); buf[2] = ':'; put2(buf + 3, mm); buf[5] = 0; if (secs) { buf[5] = ':'; put2(buf + 6, ss); buf[8] = 0; } }
static void puty(char *p, u16 y) { put2(p, (u8)(y / 100)); put2(p + 2, (u8)(y % 100)); }
static u8 mdays(void) { static u8 n; n = mon == 2 ? ((year & 3) ? 28 : (year % 100 || !(year % 400)) ? 29 : 28) : (mon == 4 || mon == 6 || mon == 9 || mon == 11) ? 30 : 31; return n; }
/* Lunes = 0 */
static u8 weekday(u16 y, u8 m, u8 d) { static const u8 t[12] = {0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4}; if (m < 3) --y; return (u8)((y + y / 4 - y / 100 + y / 400 + t[m - 1] + d + 6) % 7); }
static void tick(void) {
  static u16 n; n = hal_ticks(); acc += n - last; last = n;
  while (acc >= hal_hz) { acc -= hal_hz; if (++ss == 60) { ss = 0; if (++mm == 60) { mm = 0; if (++hh == 24) { hh = 0; if (++day > mdays()) { day = 1; if (++mon == 13) { mon = 1; ++year; } } } } } }
}
static void bar(const char *title) { hal_bar(0, TH[1]); text(1, 0, title, TH[1]); clocktext(0); text(26, 0, buf, TH[1]); lastmin = mm; }
static u8 poll(void) { tick(); if (mm != lastmin) { clocktext(0); text(26, 0, buf, TH[1]); lastmin = mm; } return hal_key(); }
static u8 key(void) { static u8 k; while (!(k = poll())); return k; }
static void hint(const char *s) { static u8 x; hal_bar(23, TH[1]); text(1, 23, s, TH[1]); x = 31 - len(HAL_ESC); ch(x - 1, 23, ' ', TH[1]); text(x, 23, HAL_ESC, TH[1]); }
static void paper(void) { hal_border(TH[5]); hal_wall(WALLS + ((u16)wall << 3), TH[0]); }
static void window(const char *title, const char *h) { paper(); bar(title); hint(h); fill(1, 2, 30, 20, TH[2]); }
/* Línea de carga: devuelve 1 si cambió */
static u8 edit(char *s, u8 max, u8 k) { static u8 n; n = len(s);
  if (k == K_DEL) { if (n) s[n - 1] = 0; return 1; } if (k == ',') k = '.';
  if (k == '.') { static u8 i; for (i = 0; i < n; ++i) if (s[i] == '.') return 0; if (!n) { s[n++] = '0'; } } else if (k < '0' || k > '9') return 0; /* no llega */
  if (n < max) { s[n] = k; s[n + 1] = 0; } return 1; }
static void right(u8 x, u8 y, u8 w, const char *s, u8 a) { static u8 n; n = len(s); fill(x, y, w - n, 1, a); text(x + w - n, y, s, a); }

/* ---- Reloj ---- */
static void a_clock(void) {
  static u8 f, k, old; f = 0; window(S("Reloj", "Clock"), S("Flechas: en hora", "Arrows: set time"));
  for (;;) { clocktext(1); bigtext(8, 5, buf, 2, TH[2]); put2(buf, day); buf[2] = ' '; buf[3] = 0; fill(3, 10, 26, 1, TH[2]); text(5, 10, buf, TH[2]); text(8, 10, (en ? M_EN : M_ES)[mon - 1], TH[2]); puty(buf, year); buf[4] = 0; text(20, 10, buf, TH[2]);
    text(3, 14, S("Cambiar:", "Change:"), TH[2]); fill(12, 14, 12, 1, TH[2]); text(12, 14, f == 0 ? S(" hora ", " hour ") : f == 1 ? S(" minuto ", " minute ") : f == 2 ? S(" día ", " day ") : f == 3 ? S(" mes ", " month ") : S(" año ", " year "), TH[4]);
    text(3, 17, S("←→ elegir   ↑↓ cambiar", "←→ choose   ↑↓ change"), TH[2]); old = ss;
    do { k = poll(); } while (!k && ss == old);
    if (k == K_ESC || k == K_ENTER) return; if (k == K_RIGHT) f = f == 4 ? 0 : f + 1; if (k == K_LEFT) f = f ? f - 1 : 4;
    if (k == K_UP || k == K_DOWN) { k = k == K_UP;
      if (f == 0) hh = k ? (hh == 23 ? 0 : hh + 1) : (hh ? hh - 1 : 23); if (f == 1) { mm = k ? (mm == 59 ? 0 : mm + 1) : (mm ? mm - 1 : 59); ss = 0; }
      if (f == 3) mon = k ? (mon == 12 ? 1 : mon + 1) : (mon == 1 ? 12 : mon - 1); if (f == 4) { if (k) { if (year < 2099) ++year; } else if (year > 1980) --year; }
      if (f == 2) day = k ? day + 1 : day - 1; if (day > mdays()) day = f == 2 ? 1 : mdays(); if (!day) day = mdays(); } }
}

/* ---- Cuentas ---- */
static const char PAD[] = "789/456*123-0.=+";
static void a_sums(void) {
  static num a, b; static char e[14], o[20]; static u8 op, k, p, i, q, fresh; p = 14; op = 0; e[0] = 0; fresh = 1; n_zero(&a); n_over = 0; window(S("Cuentas", "Sums"), S("Números y + - * / =", "Numbers and + - * / ="));
  fill(3, 4, 26, 3, TH[1]); o[0] = '0'; o[1] = 0;
  for (;;) {
    ch(4, 5, op ? op : ' ', TH[1]); right(8, 5, 20, n_over ? S("Fuera de rango", "Out of range") : e[0] ? e : o, TH[1]);
    for (i = 0; i < 16; ++i) { q = i == p ? TH[4] : TH[3]; k = PAD[i]; fill(5 + (i & 3) * 6, 9 + (i >> 2) * 3, 1, 2, q); fill(7 + (i & 3) * 6, 9 + (i >> 2) * 3, 2, 2, q); half(6 + (i & 3) * 6, 9 + (i >> 2) * 3, k == '*' ? CH_X : k == '/' ? CH_DIV : k, q); }
    k = key(); if (k == K_ESC) return;
    if (k == K_RIGHT) p = (p & 12) | ((p + 1) & 3); if (k == K_LEFT) p = (p & 12) | ((p - 1) & 3); if (k == K_UP) p = (p - 4) & 15; if (k == K_DOWN) p = (p + 4) & 15;
    if (k == K_ENTER) k = PAD[p]; if (k == 'x') k = '*'; if (k == ',') k = '.';
    for (i = 0; i < 16; ++i) if (PAD[i] == k) p = i;
    if (k == 'c' || k == 'C') { op = 0; e[0] = 0; o[0] = '0'; o[1] = 0; n_zero(&a); n_over = 0; fresh = 1; }
    if (n_over) continue; if (k == K_DEL || k == '.' || (k >= '0' && k <= '9')) { edit(e, 12, k); if (!e[0]) { o[0] = '0'; o[1] = 0; } }
    if (k == '+' || k == '-' || k == '*' || k == '/' || k == '=') {
      if (e[0]) { n_parse(&b, e); if (!op) a = b; else if (op == '+') n_add(&a, &b); else if (op == '-') n_sub(&a, &b); else if (op == '*') n_mul(&a, &b); else n_div(&a, &b); e[0] = 0; }
      op = k == '=' ? 0 : k; n_format(&a, o); } }
}

/* ---- Notas ---- */
#define NW 28
#define NH 16
static u8 note[NW * NH];
static void a_notes(void) {
  static u8 x, y, k; static u16 i; static const char *h; if (!note[0]) for (i = 0; i < NW * NH; ++i) note[i] = ' ';
again: window(S("Notas", "Notes"), S("Escribí tranquilo", "Just type")); x = y = 0; for (i = 0; i < NW * NH; ++i) ch(2 + i % NW, 4 + (u8)(i / NW), note[i], TH[2]);
  for (;;) { i = y * NW + x; ch(2 + x, 4 + y, note[i], TH[4]); k = key(); ch(2 + x, 4 + y, note[i], TH[2]);
    if (k == K_RIGHT) { if (x < NW - 1) ++x; } else if (k == K_LEFT) { if (x) --x; } else if (k == K_UP) { if (y) --y; } else if (k == K_DOWN) { if (y < NH - 1) ++y; }
    else if (k == K_ENTER) { x = 0; if (y < NH - 1) ++y; }
    else if (k == K_DEL) { if (x) --x; else if (y) { --y; x = NW - 1; while (x && note[y * NW + x] == ' ') --x; } i = y * NW + x; note[i] = ' '; ch(2 + x, 4 + y, ' ', TH[2]); }
    else if (k == K_ESC) { hint(S("G guarda L lee B borra S sale", "S save L load D clear Q quit")); k = key(); if (k < 97) k += 32;
      if (k == 's' + (en ? -2 : 0) || k == K_ESC + 32) return; if (k == (en ? 'd' : 'b')) { note[0] = 0; for (i = 0; i < NW * NH; ++i) note[i] = ' '; goto again; }
      if (k == (en ? 's' : 'g') || k == 'l') { hint(S(HAL_STORE_ES, HAL_STORE_EN)); if (k == 'l') { key(); k = hal_load(note, NW * NH); } else { key(); k = hal_save(note, NW * NH); } last = hal_ticks(); h = k ? S("Listo", "Done") : S("No se pudo", "It did not work"); hint(h); key(); goto again; } hint(S("Escribí tranquilo", "Just type")); }
    else if (k >= 32) { note[i] = k; ch(2 + x, 4 + y, k, TH[2]); if (++x == NW) { x = 0; if (y < NH - 1) ++y; } } }
}

/* ---- Mes ---- */
static void a_month(void) {
  static u16 y0; static u8 m0, k, d, n, w, r; y0 = year; m0 = mon; window(S("Mes", "Month"), S("Flechas: otro mes", "Arrows: other month"));
  for (;;) { fill(2, 3, 28, 1, TH[2]); text(3, 3, (en ? M_EN : M_ES)[m0 - 1], TH[2]); puty(buf, y0); buf[4] = 0; text(25, 3, buf, TH[2]);
    text(4, 6, S("Lu  Ma  Mi  Ju  Vi  Sá  Do", "Mo  Tu  We  Th  Fr  Sa  Su"), TH[2]); fill(2, 8, 28, 11, TH[2]);
    { static u8 dm; static u16 dy; dm = mon; dy = year; mon = m0; year = y0; n = mdays(); mon = dm; year = dy; } w = weekday(y0, m0, 1); r = 8;
    for (d = 1; d <= n; ++d) { put2(buf, d); buf[2] = 0; if (buf[0] == '0') buf[0] = ' '; text(4 + w * 4, r, buf, d == day && m0 == mon && y0 == year ? TH[4] : TH[2]); if (++w == 7) { w = 0; r += 2; } }
    k = key(); if (k == K_ESC || k == K_ENTER) return; if (k == K_RIGHT) { if (m0 < 12) ++m0; else if (y0 < 2099) { m0 = 1; ++y0; } } if (k == K_LEFT) { if (m0 > 1) --m0; else if (y0 > 1980) { m0 = 12; --y0; } }
    if (k == K_UP && y0 > 1980) --y0; if (k == K_DOWN && y0 < 2099) ++y0; }
}

/* ---- Plano: dibujo en puntos, 5 cm por punto ---- */
#define YMIN 8
#define YMAX 183
static void dot(u8 x, u8 y, u8 m) { if (y >= YMIN && y <= YMAX) hal_dot(x, y, m); }
static void seg(u8 x0, u8 y0, u8 x1, u8 y1, u8 m) {
  static u8 dx, dy, sx, sy, n; static int e; sx = x1 >= x0; sy = y1 >= y0; dx = sx ? x1 - x0 : x0 - x1; dy = sy ? y1 - y0 : y0 - y1;
  if (dx >= dy) { e = dx >> 1; for (n = dx;; --n) { dot(x0, y0, m); if (!n) break; e -= dy; if (e < 0) { e += dx; if (sy) ++y0; else --y0; } if (sx) ++x0; else --x0; } }
  else { e = dy >> 1; for (n = dy;; --n) { dot(x0, y0, m); if (!n) break; e -= dx; if (e < 0) { e += dy; if (sx) ++x0; else --x0; } if (sy) ++y0; else --y0; } }
}
static int cx0, cy0; static u8 cm;
static void cdot(int x, int y) { x += cx0; y += cy0; if (x >= 0 && x < 256 && y >= YMIN && y <= YMAX) hal_dot((u8)x, (u8)y, cm); }
static void circle(u8 x0, u8 y0, u8 x1, u8 y1, u8 m) {
  static int x, y, e; static u8 a, b; a = x1 > x0 ? x1 - x0 : x0 - x1; b = y1 > y0 ? y1 - y0 : y0 - y1; if (b > a) a = b; cx0 = x0; cy0 = y0; cm = m; x = a; y = 0; e = 1 - x;
  if (!a) { cdot(0, 0); return; } cdot(x, 0); cdot(-x, 0); cdot(0, x); cdot(0, -x);
  for (;;) { ++y; if (e < 0) e += 2 * y + 1; else { --x; e += 2 * (y - x) + 1; } if (y > x) break; cdot(x, y); cdot(-x, y); cdot(x, -y); cdot(-x, -y); if (x != y) { cdot(y, x); cdot(-y, x); cdot(y, -x); cdot(-y, -x); } }
}
static void shape(u8 t, u8 x0, u8 y0, u8 x1, u8 y1, u8 m) {
  if (t == 0) seg(x0, y0, x1, y1, m); else if (t == 2) circle(x0, y0, x1, y1, m);
  else { if (x0 == x1 || y0 == y1) { seg(x0, y0, x1, y1, m); return; } seg(x0, y0, x1, y0, m); seg(x0, y1, x1, y1, m); if (y1 < y0) { static u8 q; q = y0; y0 = y1; y1 = q; } if (y1 - y0 > 1) { seg(x0, y0 + 1, x0, y1 - 1, m); seg(x1, y0 + 1, x1, y1 - 1, m); } }
}
static void cross(u8 x, u8 y) { static u8 i; for (i = 2; i < 6; ++i) { if (x >= i) dot(x - i, y, 2); if (x < 255 - i) dot(x + i, y, 2); dot(x, y - i, 2); if (y + i <= YMAX) dot(x, y + i, 2); } }
static char *metres(char *p, u8 v) { static u16 c; c = (u16)v * 5; if (c >= 1000) *p++ = '1'; *p++ = '0' + (c / 100) % 10; *p++ = '.'; put2(p, (u8)(c % 100)); return p + 2; }
static void a_draft(void) {
  static u8 x, y, x0, y0, on, t, k, step, a, i; static char *p; static const char *const tn_es[4] = {"Línea", "Rectáng", "Círculo", "Goma"}, *const tn_en[4] = {"Line", "Rectang", "Circle", "Eraser"};
  x = 128; y = 96; on = 0; t = 0; step = 8; a = TH[5] ? AT(7, 1) | BRI : AT(7, 0) | BRI; if (theme == 2) a = AT(0, 7) | BRI; hal_wall(LINE_G, a); hal_border((a >> 3) & 7); bar(S("Plano  L R C G N:nuevo", "Draft  L R C E N:new")); hal_bar(23, TH[1]);
  for (;;) {
    if (on) shape(t, x0, y0, x, y, 2); cross(x, y);
    for (i = 0; i < 33; ++i) buf[i] = ' '; p = buf + 1; { const char *q; q = (en ? tn_en : tn_es)[t]; while (*q) *p++ = *q++; } p = buf + 9; *p++ = on ? 'd' : ' '; *p++ = 'x'; *p++ = ' '; p = metres(p, on ? (x > x0 ? x - x0 : x0 - x) : x); p = buf + 18; *p++ = on ? 'd' : ' '; *p++ = 'y'; *p++ = ' '; p = metres(p, on ? (y > y0 ? y - y0 : y0 - y) : YMAX - y); *p++ = 'm'; buf[28] = step == 1 ? '1' : '8'; buf[29] = 'p'; buf[30] = 't'; buf[32] = 0; line(23, buf, TH[1]);
    k = key(); cross(x, y); if (on) shape(t, x0, y0, x, y, 2); if (k >= 'A' && k <= 'Z') k += 32;
    if (k == K_ESC) { if (!on) return; on = 0; } if (k == ' ') step = step == 1 ? 8 : 1;
    if (k == K_RIGHT) x = x > 255 - step ? 255 : x + step; if (k == K_LEFT) x = x < step ? 0 : x - step; if (k == K_DOWN) y = y > YMAX - step ? YMAX : y + step; if (k == K_UP) y = y < YMIN + step ? YMIN : y - step;
    if (k == 'l') { t = 0; on = 0; } if (k == 'r') { t = 1; on = 0; } if (k == 'c') { t = 2; on = 0; } if (k == (en ? 'e' : 'g')) { t = 3; on = 0; } if (k == 'n') { on = 0; for (i = 1; i < 23; ++i) hal_bar(i, a); }
    if (k == K_ENTER) { if (t == 3) { u8 u, v; for (v = 0; v < 8; ++v) for (u = 0; u < 8; ++u) if (y + v >= 4 && y + v - 4 <= YMAX && x + u >= 4 && x + u < 260) dot(x + u - 4, y + v - 4, 0); }
      else if (!on) { x0 = x; y0 = y; on = 1; } else { shape(t, x0, y0, x, y, 1); if (t == 0) { x0 = x; y0 = y; } else on = 0; } } }
}

/* ---- Medidas ---- */
static const char *const U_A[7] = {"m", "cm", "m²", "km", "kg", "l", "°C"}; static const char *const U_B[7] = {"ft", "in", "ft²", "mi", "lb", "gal", "°F"};
static const char *const U_K[6] = {"0.3048", "2.54", "0.3048", "1609.344", "453.5924", "3.7854"};
static void a_units(void) {
  static num a, k1; static char e[12], o[20]; static u8 u, rev, k, i; u = 0; rev = 0; e[0] = '1'; e[1] = 0; window(S("Medidas", "Units"), S("Enter invierte", "Enter swaps"));
  for (;;) { for (i = 0; i < 7; ++i) { fill(3, 4 + i * 2, 9, 1, i == u ? TH[4] : TH[2]); text(4, 4 + i * 2, U_A[i], i == u ? TH[4] : TH[2]); ch(7, 4 + i * 2, '-', i == u ? TH[4] : TH[2]); text(9, 4 + i * 2, U_B[i], i == u ? TH[4] : TH[2]); }
    n_over = 0; n_parse(&a, e);
    if (u == 6) { n_parse(&k1, "32"); if (rev) { n_sub(&a, &k1); n_parse(&k1, "1.8"); n_div(&a, &k1); } else { num h; h = k1; n_parse(&k1, "1.8"); n_mul(&a, &k1); n_add(&a, &h); } }
    else { n_parse(&k1, U_K[u]); if (rev) n_mul(&a, &k1); else if (u == 3 || u == 4) { num h; n_parse(&h, "1000"); n_mul(&a, &h); } if (!rev) n_div(&a, &k1); else if (u == 3 || u == 4) { n_parse(&k1, "1000"); n_div(&a, &k1); } if (u == 2) { n_parse(&k1, U_K[2]); if (rev) n_mul(&a, &k1); else n_div(&a, &k1); } }
    n_format(&a, o); fill(25, 6, 4, 2, TH[1]); rhalf(14, 6, 11, e[0] ? e : "0", TH[1]); half2(26, 6, rev ? U_B[u] : U_A[u], TH[1]); text(20, 9, "↓", TH[2]); fill(25, 11, 4, 2, TH[1]); rhalf(14, 11, 11, n_over ? "-" : o, TH[1]); half2(26, 11, rev ? U_A[u] : U_B[u], TH[1]);
    k = key(); if (k == K_ESC) return; if (k == K_UP) u = u ? u - 1 : 6; if (k == K_DOWN) u = u == 6 ? 0 : u + 1; if (k == K_ENTER || k == K_LEFT || k == K_RIGHT) rev = !rev; edit(e, 7, k); }
}

/* ---- Estilo ---- */
static void a_style(void) {
  static u8 k, i;
  for (;;) { window(S("Estilo", "Style"), S("I: English", "I: Español")); text(3, 3, S("Colores", "Colours"), TH[2]); text(18, 3, S("Fondo", "Wallpaper"), TH[2]);
    for (i = 0; i < 6; ++i) { k = i == theme ? TH[4] : TH[2]; fill(3, 5 + i * 2, 13, 1, k); hal_cell(3, 5 + i * 2, SOLID, THEMES[i][3] >> 3 & 7 ? AT(THEMES[i][3] >> 3 & 7, 0) | BRI : AT(0, 7)); text(5, 5 + i * 2, (en ? T_EN : T_ES)[i], k); }
    for (i = 0; i < 4; ++i) { k = i == wall ? TH[4] : TH[2]; fill(18, 5 + i * 2, 11, 1, k); text(18, 5 + i * 2, (en ? W_EN : W_ES)[i], k); }
    text(3, 19, S("↑↓ colores   ←→ fondo", "↑↓ colours   ←→ wallpaper"), TH[2]);
    k = key(); if (k == K_ESC || k == K_ENTER) return; if (k == K_DOWN) theme = theme == 5 ? 0 : theme + 1; if (k == K_UP) theme = theme ? theme - 1 : 5; if (k == K_RIGHT) wall = (wall + 1) & 3; if (k == K_LEFT) wall = (wall - 1) & 3; if (k == 'i' || k == 'I') en = !en; }
}
static void a_about(void) {
  window(S("Acerca", "About"), S("Enter vuelve", "Enter goes back")); bigtext(3, 4, "Blackline", 2, TH[2]); bigtext(24, 4, "8", 2, TH[4]); text(3, 8, HAL_NAME, TH[2]);
  text(3, 10, S("El escritorio de Blackline", "The Blackline OS desktop"), TH[2]); text(3, 11, S("OS para máquinas de 8 bits.", "for 8-bit machines."), TH[2]); text(3, 13, S("Sin red y sin cuentas: tus", "No network, no accounts:"), TH[2]); text(3, 14, S("cosas quedan en la máquina.", "your things stay here."), TH[2]); text(3, 17, "blackline-cad.org/os", TH[2]); text(3, 19, S("Diego A. Kurilo, 2026", "Diego A. Kurilo, 2026"), TH[2]); key();
}

/* ---- Escritorio ---- */
static u8 sel;
static void tile(u8 i) { static u8 x, y, a, cx, cy; static const u8 *g; x = 1 + (i & 3) * 8; y = 5 + (i >> 2) * 8; a = i == sel ? TH[4] : TH[3]; g = ICONS + (u16)i * 96;
  for (cx = 0; cx < 6; ++cx) { hal_cell(x + cx, y - 1, LINE_G, a); hal_cell(x + cx, y + 3, LINE_G, a); } for (cy = 0; cy < 3; ++cy) { hal_cell(x, y + cy, LINE_G, a); hal_cell(x + 5, y + cy, LINE_G, a); for (cx = 0; cx < 4; ++cx, g += 8) hal_cell(x + 1 + cx, y + cy, g, a); }
  { static const char *s; s = (en ? A_EN : A_ES)[i]; mid(x - 1, 8, y + 4, s, i == sel ? TH[4] : TH[2]); } }
static void cover(void) { static u8 k, old; paper(); fill(2, 3, 28, 7, TH[3]); mid(2, 28, 4, S("Tu máquina, en orden", "Your machine, in order"), TH[3]); bigtext(4, 6, "Blackline", 2, TH[3]); bigtext(24, 6, "8", 2, TH[4]);
  hal_bar(23, TH[1]); mid(0, 32, 23, S("Enter para entrar   I: English", "Enter to begin   I: Español"), TH[1]); old = 99;
  for (;;) { if (old != mm) { clocktext(0); fill(5, 13, 22, 6, TH[2]); bigtext(6, 14, buf, 4, TH[2]); old = mm; } tick(); k = hal_key(); if (k == 'i' || k == 'I') { en = !en; cover(); return; } if (k) return; }
}
int main(void) {
  static u8 k, old; hal_init(); theme = 0; wall = 0; en = 0; hh = 12; mm = 0; ss = 0; day = 1; mon = 1; year = 2027; note[0] = 0; sel = 0; acc = 0; last = hal_ticks(); cover();
  for (;;) { paper(); bar("Blackline 8"); hal_bar(23, TH[1]); text(1, 23, S("Flechas y Enter, o 1 a 8", "Arrows and Enter, or 1 to 8"), TH[1]); for (k = 0; k < 8; ++k) tile(k);
    for (;;) { k = key(); old = sel; if (k == K_RIGHT) sel = (sel + 1) & 7; if (k == K_LEFT) sel = (sel - 1) & 7; if (k == K_UP || k == K_DOWN) sel ^= 4; if (k == K_ESC) { cover(); break; }
      if (k >= '1' && k <= '8') { sel = k - '1'; k = K_ENTER; } if (sel != old) { tile(old); tile(sel); }
      if (k == K_ENTER) { switch (sel) { case 0: a_clock(); break; case 1: a_sums(); break; case 2: a_notes(); break; case 3: a_month(); break; case 4: a_draft(); break; case 5: a_units(); break; case 6: a_style(); break; default: a_about(); } break; } } }
  return 0; /* no llega */
}
