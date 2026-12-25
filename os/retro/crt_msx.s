	.module crt
	.globl _main
	.area _HEADER (ABS)
	.org 0x4000
	.db 0x41,0x42
	.dw init,0,0,0,0,0,0
init:	di
	ld sp,#0xf000
	call 0x138		; la segunda mitad del cartucho, en la misma ranura
	rrca
	rrca
	and #3
	ld c,a
	ld b,#0
	ld hl,#0xfcc1
	add hl,bc
	ld a,(hl)
	and #0x80
	or c
	ld c,a
	inc hl
	inc hl
	inc hl
	inc hl
	ld a,(hl)
	and #0x0c
	or c
	ld h,#0x80
	call 0x24
	ld hl,#0xc000
	ld de,#0xc001
	ld bc,#0x0fff
	ld (hl),#0
	ldir
	ei
	call _main
0$:	jr 0$
	.area _CODE
	.area _RODATA
	.area _INITIALIZER
	.area _HOME
	.area _GSINIT
	.area _GSFINAL
	.area _DATA
	.area _INITIALIZED
	.area _BSS
