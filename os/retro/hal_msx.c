/* MSX de cualquier generación, cartucho de 32 KB. Todo pasa por la BIOS. */
#include "hal.h"
u8 hal_hz; const char HAL_ESC[] = "ESC", HAL_NAME[] = "MSX";
const char HAL_STORE_ES[] = "Cinta lista y una tecla", HAL_STORE_EN[] = "Start the tape, press a key";
#define P(a) (*(volatile u8 *)(a))
static const u8 PAL[16] = {1, 4, 6, 13, 12, 7, 10, 14, 1, 5, 9, 13, 3, 7, 11, 15};
static const u8 BIT[8] = {128, 64, 32, 16, 8, 4, 2, 1};
u8 *ms; u16 md, mn; u8 mv, mj; static u8 jt;
/* Un casillero directo al procesador de video, con las pausas que pide el MSX1 */
static void vcell(void) __naked { __asm
  ld hl,(_md)
  ld c,#0x99
  di
  out (c),l
  ld a,h
  or #0x40
  out (0x99),a
  ld de,(_ms)
  ld b,#8
1$: ld a,(de)
  inc de
  out (0x98),a
  djnz 1$
  nop
  nop
  nop
  nop
  out (c),l
  ld a,h
  or #0x60
  out (0x99),a
  ld a,(_mv)
  ld b,#8
2$: out (0x98),a
  nop
  nop
  djnz 2$
  nop
  nop
  ei
  ret
__endasm; }
static void filvrm(void) __naked { __asm
  push ix
  ld hl,(_md)
  ld bc,(_mn)
  ld a,(_mv)
  call 0x56
  pop ix
  ret
__endasm; }
static void rdvrm(void) __naked { __asm
  push ix
  ld hl,(_md)
  call 0x4a
  ld (_mv),a
  pop ix
  ret
__endasm; }
static void wrvrm(void) __naked { __asm
  push ix
  ld hl,(_md)
  ld a,(_mv)
  call 0x4d
  pop ix
  ret
__endasm; }
static void mode2(void) __naked { __asm
  push ix
  ld a,#2
  call 0x5f
  xor a
  ld (0xf3db),a
  call 0xcc
  pop ix
  ret
__endasm; }
static void border(void) __naked { __asm
  push ix
  ld a,(_mv)
  ld (0xf3eb),a
  ld b,a
  ld c,#7
  call 0x47
  pop ix
  ret
__endasm; }
static void inkey(void) __naked { __asm
  push ix
  xor a
  ld (_mv),a
  call 0x9c
  jr z,1$
  call 0x9f
  ld (_mv),a
1$:
  pop ix
  ret
__endasm; }
static void stick(void) __naked { __asm
  push ix
  ld a,#1
  call 0xd5
  ld (_mj),a
  ld a,#1
  call 0xd8
  ld (_mv),a
  pop ix
  ret
__endasm; }
static u8 col(u8 a) { static u8 b; b = a & 64 ? 8 : 0; return (PAL[(a & 7) | b] << 4) | PAL[((a >> 3) & 7) | b]; }
void hal_init(void) { hal_hz = P(0x2b) & 128 ? 50 : 60; mode2(); jt = 0; }
void hal_cell(u8 x, u8 y, const u8 *g, u8 a) { ms = (u8 *)g; md = ((u16)y << 8) | (x << 3); mv = col(a); vcell(); }
void hal_run(u8 x, u8 y, u8 w, u8 a) { md = ((u16)y << 8) | (x << 3); mn = (u16)w << 3; mv = 0; filvrm(); md += 0x2000; mv = col(a); filvrm(); }
void hal_wall(const u8 *g, u8 a) { static u8 x, y; for (y = 0; y < 24; ++y) for (x = 0; x < 32; ++x) hal_cell(x, y, g, a); }
void hal_bar(u8 y, u8 a) { md = (u16)y << 8; mn = 256; mv = 0; filvrm(); md += 0x2000; mv = col(a); filvrm(); }
void hal_border(u8 c) { mv = PAL[c]; border(); }
void hal_dot(u8 x, u8 y, u8 m) { static u8 b; md = ((u16)(y & 0xf8) << 5) | (x & 0xf8) | (y & 7); b = BIT[x & 7]; rdvrm(); if (m == 1) mv |= b; else if (m) mv ^= b; else mv &= ~b; wrvrm(); }
u16 hal_ticks(void) { static u16 v; __asm di __endasm; v = P(0xfc9e) | ((u16)P(0xfc9f) << 8); __asm ei __endasm; return v; }
u8 hal_key(void) { static u8 k, f; inkey(); if (mv) { k = mv; if (k == 127) return K_DEL; if (k == 8 || k == 13 || (k >= 27 && k < 127)) return k; return 0; }
  stick(); if (!mj && !mv) { jt = 0; return 0; } k = (u8)hal_ticks(); if (jt && (u8)(k - jt) >= 128) return 0; f = !jt; jt = k + (f ? 24 : 5); if (!jt) jt = 1; if (mv) return f ? K_ENTER : 0; return mj == 1 ? K_UP : mj == 3 ? K_RIGHT : mj == 5 ? K_DOWN : mj == 7 ? K_LEFT : 0; }
#define TAPE(name, code) static void name(void) __naked { __asm__("push ix\n" code "\nld a,#0\nadc a,#0\nld (_mv),a\npop ix\nei\nret"); }
TAPE(ton, "ld a,#1\ncall 0xea")
TAPE(tb_, "ld a,(_mj)\ncall 0xed")
TAPE(tz_, "call 0xf0")
TAPE(rn_, "call 0xe1")
TAPE(rb_, "call 0xe4\nld (_mj),a")
TAPE(rz_, "call 0xe7")
u8 hal_save(const u8 *p, u16 n) { static u8 c, bad; ton(); bad = mv; c = 0; for (; n && !bad; --n) { mj = *p++; c += mj; tb_(); bad = mv; } if (!bad) { mj = c; tb_(); bad = mv; } tz_(); return !bad; }
u8 hal_load(u8 *p, u16 n) { static u8 c, bad; rn_(); bad = mv; c = 0; for (; n && !bad; --n) { rb_(); bad = mv; *p++ = mj; c += mj; } if (!bad) { rb_(); bad = mv || mj != c; } rz_(); return !bad; }
