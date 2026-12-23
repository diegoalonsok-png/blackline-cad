/* Decimales exactos de 10 cifras enteras y 4 decimales: estas máquinas no tienen punto flotante. */
#include "num.h"
u8 n_over;
static u8 t[ND * 2 + 2]; static u8 i, j, c, v;
void n_zero(num *a) { for (i = 0; i < ND; ++i) a->d[i] = 0; a->neg = 0; }
static u8 zero(const num *a) { for (i = 0; i < ND; ++i) if (a->d[i]) return 0; return 1; }
static signed char mag(const num *a, const num *b) { for (i = ND; i--;) if (a->d[i] != b->d[i]) return a->d[i] > b->d[i] ? 1 : -1; return 0; }
void n_parse(num *a, const char *s) {
  static u8 dec, seen; n_zero(a); dec = 0; seen = 0;
  if (*s == '-') { a->neg = 1; ++s; }
  for (; *s; ++s) { if (*s == '.') { seen = 1; continue; } if (seen && dec == 4) break;
    if (a->d[ND - 1]) n_over = 1; for (i = ND - 1; i; --i) a->d[i] = a->d[i - 1]; a->d[0] = *s - '0'; if (seen) ++dec; }
  for (; dec < 4; ++dec) { if (a->d[ND - 1]) n_over = 1; for (i = ND - 1; i; --i) a->d[i] = a->d[i - 1]; a->d[0] = 0; }
}
void n_format(const num *a, char *s) {
  static u8 lo; for (lo = 0; lo < 4 && !a->d[lo]; ++lo); for (i = ND - 1; i > 4 && !a->d[i]; --i);
  if (a->neg && !zero(a)) { *s++ = '-'; for (i = ND - 1; i > 4 && !a->d[i]; --i); } else for (i = ND - 1; i > 4 && !a->d[i]; --i);
  for (;; --i) { *s++ = a->d[i] + '0'; if (i == 4 && lo < 4) *s++ = '.'; if (i == (lo < 4 ? lo : 4)) break; } *s = 0;
}
void n_add(num *a, const num *b) {
  if (a->neg == b->neg) { c = 0; for (i = 0; i < ND; ++i) { v = a->d[i] + b->d[i] + c; c = v > 9; a->d[i] = c ? v - 10 : v; } if (c) n_over = 1; return; }
  if (mag(a, b) >= 0) { c = 0; for (i = 0; i < ND; ++i) { v = a->d[i] + 10 - b->d[i] - c; c = v < 10; a->d[i] = c ? v : v - 10; } }
  else { c = 0; for (i = 0; i < ND; ++i) { v = b->d[i] + 10 - a->d[i] - c; c = v < 10; a->d[i] = c ? v : v - 10; } a->neg = b->neg; }
  if (zero(a)) a->neg = 0;
}
void n_sub(num *a, const num *b) { static num m; m = *b; m.neg = !m.neg; n_add(a, &m); }
void n_mul(num *a, const num *b) {
  for (i = 0; i < ND * 2 + 2; ++i) t[i] = 0;
  for (i = 0; i < ND; ++i) { if (!a->d[i]) continue; c = 0; for (j = 0; j < ND; ++j) { v = a->d[i] * b->d[j] + t[i + j] + c; c = v / 10; t[i + j] = v % 10; } for (; c; ++j) { v = t[i + j] + c; c = v / 10; t[i + j] = v % 10; } }
  c = t[3] >= 5; for (i = 0; i < ND; ++i) { v = t[i + 4] + c; c = v > 9; a->d[i] = c ? 0 : v; }
  for (i = ND + 4; i < ND * 2 + 2; ++i) if (t[i]) c = 1; if (c) n_over = 1; a->neg ^= b->neg; if (zero(a)) a->neg = 0;
}
void n_div(num *a, const num *b) {
  static u8 r[ND + 1], q[ND + 5], k, ge; if (zero(b)) { n_over = 1; return; }
  for (i = 0; i <= ND; ++i) r[i] = 0;
  for (k = ND + 5; k--;) { /* la última vuelta da la cifra para redondear */
    for (i = ND; i; --i) r[i] = r[i - 1]; r[0] = k >= 5 ? a->d[k - 5] : 0; q[k] = 0;
    for (;;) { ge = 1; if (!r[ND]) for (i = ND; i--;) if (r[i] != b->d[i]) { ge = r[i] > b->d[i]; break; } if (!ge) break;
      c = 0; for (i = 0; i < ND; ++i) { v = r[i] + 10 - b->d[i] - c; c = v < 10; r[i] = c ? v : v - 10; } r[ND] -= c; ++q[k]; }
  }
  c = q[0] >= 5; for (i = 0; i < ND; ++i) { v = q[i + 1] + c; c = v > 9; a->d[i] = c ? 0 : v; } for (i = ND + 1; i < ND + 5; ++i) if (q[i]) c = 1;
  if (c) n_over = 1; a->neg ^= b->neg; if (zero(a)) a->neg = 0;
}
