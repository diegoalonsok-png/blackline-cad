	.module crt
	.globl _main
	.area _HEADER (ABS)
	.org 0x6000
	di
	ld sp,#0xfd00
	ld hl,#0xc800
	ld de,#0xc801
	ld bc,#0x0fff
	ld (hl),#0
	ldir
	ld hl,#0xfe00		; tabla de interrupciones: guarda IY, que el compilador usa y la ROM necesita
	ld de,#0xfe01
	ld bc,#0x100
	ld (hl),#0xfd
	ldir
	ld a,#0xc3
	ld (0xfdfd),a
	ld hl,#isr
	ld (0xfdfe),hl
	ld a,#0xfe
	ld i,a
	im 2
	ei
	call _main
0$:	jr 0$
isr:	push iy
	ld iy,#0x5c3a
	rst #0x38
	pop iy
	ei
	ret
	.area _CODE
	.area _RODATA
	.area _INITIALIZER
	.area _HOME
	.area _GSINIT
	.area _GSFINAL
	.area _DATA
	.area _INITIALIZED
	.area _BSS
