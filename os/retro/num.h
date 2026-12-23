#ifndef NUM_H
#define NUM_H
#include "hal.h"
#define ND 14
typedef struct { u8 d[ND]; u8 neg; } num;
extern u8 n_over;
void n_zero(num *a); void n_parse(num *a, const char *s); void n_format(const num *a, char *s);
void n_add(num *a, const num *b); void n_sub(num *a, const num *b); void n_mul(num *a, const num *b); void n_div(num *a, const num *b);
#endif
