; Copia los 8 bytes de un casillero. $FB-$FE quedan libres en la página cero.
_cs = $fb
_cd = $fd
	.exportzp _cs, _cd
	.export _copy8
	.code
_copy8:	ldy #7
@l:	lda (_cs),y
	sta (_cd),y
	dey
	bpl @l
	rts
