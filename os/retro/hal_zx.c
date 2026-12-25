/* ZX Spectrum 48K y 128K. Usa la ROM sólo para leer el teclado y para la cinta. */
#include "hal.h"
u8 hal_hz; const char HAL_ESC[] = "CAPS+1", HAL_NAME[] = "ZX Spectrum";
const char HAL_STORE_ES[] = "Cinta lista y una tecla", HAL_STORE_EN[] = "Start the tape, press a key";
#define P(a) (*(volatile u8 *)(a))
__sfr __at 0xfe ULA; __sfr __at 0x1f KEMP;
static const u8 BIT[8] = {128, 64, 32, 16, 8, 4, 2, 1};
static u8 joy, jt;
void hal_init(void) { hal_hz = 50; P(23611) |= 8; P(23658) &= ~8; P(23617) = 0; P(23609) = 0; P(23561) = 20; P(23562) = 2; joy = KEMP; joy = joy & 0xe0 ? 255 : 0; }
void hal_cell(u8 x, u8 y, const u8 *g, u8 a) { static u8 *d; d = (u8 *)(0x4000 | ((u16)(y & 24) << 8) | ((y & 7) << 5) | x);
  *d = g[0]; d += 256; *d = g[1]; d += 256; *d = g[2]; d += 256; *d = g[3]; d += 256; *d = g[4]; d += 256; *d = g[5]; d += 256; *d = g[6]; d += 256; *d = g[7]; P(0x5800 + ((u16)y << 5) + x) = a; }
void hal_wall(const u8 *g, u8 a) { static u8 x, y; for (y = 0; y < 24; ++y) for (x = 0; x < 32; ++x) hal_cell(x, y, g, a); }
void hal_run(u8 x, u8 y, u8 w, u8 a) { static u8 *d, i, r; for (r = 0; r < 8; ++r) { d = (u8 *)(0x4000 | ((u16)((y & 24) | r) << 8) | ((y & 7) << 5) | x); for (i = w; i; --i) *d++ = 0; } d = (u8 *)(0x5800 + ((u16)y << 5) + x); for (i = w; i; --i) *d++ = a; }
void hal_bar(u8 y, u8 a) { hal_run(0, y, 32, a); }
void hal_border(u8 c) { ULA = c; P(23624) = c << 3; }
void hal_dot(u8 x, u8 y, u8 m) { static u8 *d, b; d = (u8 *)(0x4000 | ((u16)(y & 0xc0) << 5) | ((u16)(y & 7) << 8) | ((y & 0x38) << 2) | (x >> 3)); b = BIT[x & 7]; if (m == 1) *d |= b; else if (m) *d ^= b; else *d &= ~b; }
u8 hal_key(void) { static u8 k;
  if (joy != 255) { k = KEMP & 31; if (!k) jt = 0; else if (!jt || (jt > 250)) { if (!jt) jt = 1; else jt = 240; joy = k; k = k & 16 ? (jt == 1 ? K_ENTER : 0) : k & 8 ? K_UP : k & 4 ? K_DOWN : k & 2 ? K_LEFT : K_RIGHT; joy = 0; if (k) return k; } else { __asm halt __endasm; jt += jt == 1 ? 219 : 1; } }
  if (!(P(23611) & 32)) return 0; k = P(23560); P(23611) &= ~32;
  if (k == 8) return K_LEFT; if (k == 9) return K_RIGHT; if (k == 10) return K_DOWN; if (k == 11) return K_UP; if (k == 12) return K_DEL; if (k == 7) return K_ESC; if (k == 6) { P(23658) ^= 8; return 0; }
  if (k == 0xc6) return '['; if (k == 0xe2) return '~'; if (k == 0xc3) return '|'; if (k == 13 || (k >= 32 && k < 127)) return k; return 0; }
u16 hal_ticks(void) { static u16 v; __asm di __endasm; v = P(23672) | ((u16)P(23673) << 8); __asm ei __endasm; return v; }
/* Cinta: bloque de cabecera y bloque de datos comunes, así también se leen desde BASIC. */
static u8 head[17]; static u8 *tp; static u16 tn; static u8 tf, ok;
static void tsave(void) __naked { __asm
  push ix
  ld ix,(_tp)
  ld de,(_tn)
  ld a,(_tf)
  call 0x04c6
  pop ix
  ei
  ret
__endasm; }
static void tload(void) __naked { __asm
  push ix
  ld ix,(_tp)
  ld de,(_tn)
  ld a,(_tf)
  scf
  inc d
  ex af,af
  dec d
  di
  ld a,#0x0f
  out (0xfe),a
  call 0x0562
  ld a,#0
  adc a,#0
  ld (_ok),a
  pop ix
  ei
  ret
__endasm; }
static const char NAME[] = "blackline8";
static void wait(u8 n) { while (n--) { __asm halt __endasm; } }
/* ESPACIO corta la carga en la ROM: hay que esperar a que suelten la tecla */
__sfr __banked __at 0x00fe KEYS;
static void release(void) { while ((KEYS & 31) != 31) ; wait(10); }
u8 hal_save(const u8 *p, u16 n) { static u8 i; release(); head[0] = 3; for (i = 0; i < 10; ++i) head[i + 1] = NAME[i]; head[11] = (u8)n; head[12] = n >> 8; head[13] = (u8)(u16)p; head[14] = (u16)p >> 8; head[15] = 0; head[16] = 128;
  tp = head; tn = 17; tf = 0; tsave(); wait(50); tp = (u8 *)p; tn = n; tf = 255; tsave(); hal_border(0); return 1; }
u8 hal_load(u8 *p, u16 n) { static u8 i, t; release(); for (t = 0; t < 8; ++t) { tp = head; tn = 17; tf = 0; tload(); if (!ok) continue; for (i = 0; i < 10; ++i) if (head[i + 1] != (u8)NAME[i]) break; if (i < 10) continue; tp = p; tn = n; tf = 255; tload(); hal_border(0); return ok; } hal_border(0); return 0; }
