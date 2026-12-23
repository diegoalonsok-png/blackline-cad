#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "num.h"
static __int128 P(const char *s) { num a; n_parse(&a, s); __int128 v = 0; for (int i = ND; i--;) v = v * 10 + a.d[i]; return a.neg ? -v : v; }
int main(void) { static num a, b; char x[24], y[24], o[24]; __int128 M = 100000000000000LL; srand(8); int over = 0;
  for (int k = 0; k < 400000; k++) { int e = rand() % 9 + 1, f = rand() % 9 + 1; long m = 1, n = 1; while (e--) m *= 10; while (f--) n *= 10;
    sprintf(x, "%s%ld.%04d", rand() & 1 ? "-" : "", rand() % m, rand() % 10000); sprintf(y, "%s%ld.%0*d", rand() & 1 ? "-" : "", rand() % n, 1 + rand() % 4, rand() % 10);
    __int128 A = P(x), B = P(y), R = 0; n_over = 0; n_parse(&a, x); n_parse(&b, y); int op = rand() % 4;
    if (op == 0) { R = A + B; n_add(&a, &b); } if (op == 1) { R = A - B; n_sub(&a, &b); }
    if (op == 2) { __int128 p = A * B, s = p < 0 ? -1 : 1; p *= s; R = s * ((p + 5000) / 10000); n_mul(&a, &b); }
    if (op == 3) { if (!B) { n_div(&a, &b); if (!n_over) return puts("div 0"), 1; continue; } __int128 p = A * 100000 / B, s = p < 0 ? -1 : 1; p *= s; R = s * ((p / 10) + (p % 10 >= 5)); n_div(&a, &b); }
    int big = (R < 0 ? -R : R) >= M; if (big != n_over) return printf("rango %s %d %s\n", x, op, y), 1; if (big) { over++; continue; }
    n_format(&a, o); if (P(o) != R) return printf("mal %s %d %s = %s\n", x, op, y, o), 1; }
  n_parse(&a, "2.5"); n_format(&a, o); if (strcmp(o, "2.5")) return puts(o), 1; n_parse(&a, "-120"); n_format(&a, o); if (strcmp(o, "-120")) return puts(o), 1; n_parse(&a, "0"); n_format(&a, o); if (strcmp(o, "0")) return puts(o), 1;
  printf("ok num (%d fuera de rango)\n", over); return 0; }
