/* Lo que cada máquina tiene que saber hacer. Pantalla común: 32 x 24 casilleros de 8 x 8 puntos. */
#ifndef HAL_H
#define HAL_H
typedef unsigned char u8; typedef unsigned int u16;
/* Color: tinta | papel << 3 | brillo. 0 negro 1 azul 2 rojo 3 magenta 4 verde 5 cian 6 amarillo 7 blanco */
#define AT(ink, paper) ((ink) | ((paper) << 3))
#define BRI 64
#define K_RIGHT 28
#define K_LEFT 29
#define K_UP 30
#define K_DOWN 31
#define K_ESC 27
#define K_ENTER 13
#define K_DEL 8
void hal_init(void);
void hal_cell(u8 x, u8 y, const u8 *glyph, u8 attr);
void hal_run(u8 x, u8 y, u8 w, u8 attr);   /* casilleros lisos en una línea */
void hal_wall(const u8 *glyph, u8 attr);   /* toda la pantalla, márgenes incluidos */
void hal_bar(u8 y, u8 attr);               /* una línea de lado a lado */
void hal_border(u8 color);
void hal_dot(u8 x, u8 y, u8 mode);         /* 0 borra, 1 pinta, 2 invierte */
u8 hal_key(void);                          /* 0 si no hay tecla; mando incluido */
u16 hal_ticks(void);
u8 hal_save(const u8 *p, u16 n);           /* 1 si salió bien */
u8 hal_load(u8 *p, u16 n);
extern u8 hal_hz;
extern const char HAL_ESC[], HAL_NAME[], HAL_STORE_ES[], HAL_STORE_EN[];
#endif
