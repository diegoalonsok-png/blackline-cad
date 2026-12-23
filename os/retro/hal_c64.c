/* Commodore 64 (y 128 en modo 64). Pantalla de alta resolución en $A000, color en $8C00. */
#include <cbm.h>
#include <string.h>
#include "hal.h"
u8 hal_hz; const char HAL_ESC[] = "RUN/STOP", HAL_NAME[] = "Commodore 64";
const char HAL_STORE_ES[] = "Disco en la unidad 8", HAL_STORE_EN[] = "Disk in drive 8";
#define P(a) (*(volatile u8 *)(a))
#define SCR 0x8c00u
#define BMP 0xa000u
static const u8 PAL[16] = {0, 6, 2, 4, 5, 3, 7, 15, 0, 14, 10, 4, 13, 3, 7, 1};
static const u8 BIT[8] = {128, 64, 32, 16, 8, 4, 2, 1};
static u8 hal_t;
static u16 row[25], srow[25]; static u8 jt;
extern u8 *cs, *cd; extern void copy8(void);
#pragma zpsym("cs")
#pragma zpsym("cd")
static u8 col(u8 a) { static u8 b; b = a & 64 ? 8 : 0; return (PAL[(a & 7) | b] << 4) | PAL[((a >> 3) & 7) | b]; }
void hal_init(void) { static u8 i; hal_hz = 60; for (i = 0; i < 25; ++i) { row[i] = BMP + 320u * i; srow[i] = SCR + 40u * i; } P(0x291) = 128; P(0x28a) = 128; 
  P(0xd011) = 0x0b; P(0xdd02) |= 3; P(0xdd00) = (P(0xdd00) & 0xfc) | 1; P(0xd018) = 0x38; P(0xd016) = 0xc8; memset((void *)SCR, 0, 1000); memset((void *)BMP, 0, 8000); P(0xd011) = 0x3b; }
static void cell(u8 x, u8 y, const u8 *g, u8 c) { cs = (u8 *)g; cd = (u8 *)(row[y] + ((u16)x << 3)); copy8(); P(srow[y] + x) = c; }
void hal_cell(u8 x, u8 y, const u8 *g, u8 a) { cell(x + 4, y, g, col(a)); }
void hal_wall(const u8 *g, u8 a) { static u8 x, y, c; c = col(a); for (y = 0; y < 25; ++y) for (x = 0; x < 40; ++x) cell(x, y, g, c); }
void hal_bar(u8 y, u8 a) { static u8 c; c = col(a); memset((void *)row[y], 0, 320); memset((void *)srow[y], c, 40); }
void hal_run(u8 x, u8 y, u8 w, u8 a) { memset((void *)(row[y] + ((u16)(x + 4) << 3)), 0, (u16)w << 3); memset((void *)(srow[y] + x + 4), col(a), w); }
void hal_border(u8 c) { P(0xd020) = PAL[c]; }
void hal_dot(u8 x, u8 y, u8 m) { static u8 *d; static u8 b, v; d = (u8 *)(row[y >> 3] + 32 + (x & 0xf8) + (y & 7)); b = BIT[x & 7]; v = *d; if (m == 1) v |= b; else if (m) v ^= b; else v &= ~b; *d = v; }
u8 hal_key(void) { static u8 k, j;
  j = ~P(0xdc00) & 31; if (!j) jt = 0; else { k = (u8)hal_ticks(); if (!jt || (u8)(k - jt) < 128) { static u8 first; first = !jt; jt = k + (first ? 24 : 5); if (!jt) jt = 1; if (j & 16) return first ? K_ENTER : 0; return j & 1 ? K_UP : j & 2 ? K_DOWN : j & 4 ? K_LEFT : K_RIGHT; } return 0; }
  k = cbm_k_getin(); switch (k) { case 0: return 0; case 29: return K_RIGHT; case 157: return K_LEFT; case 145: return K_UP; case 17: return K_DOWN; case 20: return K_DEL; case 3: case 0x5f: case 27: return K_ESC; case 13: case 141: return K_ENTER; }
  if (k >= 65 && k <= 90) return k + 32; if (k >= 193 && k <= 218) return k - 128; if (k >= 97 && k <= 122) return k - 32; if (k >= 32 && k < 96) return k; return 0; }
u16 hal_ticks(void) { static u8 a; do { a = P(0xa1); hal_t = P(0xa2); } while (a != P(0xa1)); return ((u16)a << 8) | hal_t; }
static u8 oops(void) { static char b[4]; static int n; b[0] = 0; if (cbm_open(15, 8, 15, "")) return 1; n = cbm_read(15, b, 2); cbm_close(15); return n < 2 || b[0] != '0' || b[1] > '1'; }
u8 hal_save(const u8 *p, u16 n) { if (cbm_open(15, 8, 15, "S0:BLACKLINE8 NOTA")) { cbm_close(15); return 0; } cbm_close(15); if (cbm_save("BLACKLINE8 NOTA", 8, p, n)) return 0; return !oops(); }
u8 hal_load(u8 *p, u16 n) { static u16 r; r = cbm_load("BLACKLINE8 NOTA", 8, p); return r == n || r == n + 2; }
