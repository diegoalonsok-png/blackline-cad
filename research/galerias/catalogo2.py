from piezas2 import *
L, X = "planta", "vista"
E_ = [("comedor-rombos","con mesa para 6 y alfombra de rombos","with table for 6 and diamond rug",e_comedor_rombos),("piel-escritorio","con alfombra de piel y escritorio","with hide rug and desk",e_piel_escritorio),("rayada","con alfombra rayada y reposera","with striped rug and lounger",e_rayada),("alfombra-grande","con esquinero, sofá y pufs","with corner sofa, sofa and poufs",e_u_grande),("esquinero-redonda","con esquinero y mesa redonda","with corner sofa and round table",e_ele_redonda),("guarda","con alfombra de guarda y mueble de TV","with patterned rug and TV unit",e_guarda),("diagonal","con alfombra en diagonal y escritorio","with angled rug and desk",e_diagonal),("esquinero-butacas","con esquinero y dos butacas","with corner sofa and two armchairs",e_ele_butacas),("lineal","con sofá de 2,75 y dos butacas","with 2.75 sofa and two armchairs",e_lineal),("barra","con barra para 5","with breakfast bar for 5",e_barra_largo),("tres-lados","con dos sofás, butacas y mueble de TV","with two sofas, armchairs and TV unit",e_sala_tres),("comedor-redondo","con comedor redondo para 4","with round dining table for 4",e_dos_usos),("tres-sofas","con tres sofás","with three sofas",e_enfrentados),("esquinero-pufs","con esquinero, butaca circular y pufs","with corner sofa, tub chair and poufs",e_ele_puf),("chaise-butacas","con chaise longue y dos butacas","with chaise longue and two armchairs",e_chaise_butacas),("curvas","con alfombra de curvas y dos sofás","with contour rug and two sofas",e_curvas),("divan","con diván y mesa orgánica","with daybed and organic table",e_reposera),("comedor-6","con comedor servido para 6","with set dining table for 6",e_oval_ele),("comedor-8","con comedor para 8 y mueble de TV","with dining table for 8 and TV unit",e_comedor_oval),("dos-sofas","con dos sofás y mesas orgánicas","with two sofas and organic tables",e_dos_sofas),("plantas-escritorio","con plantas, butacas y escritorio","with plants, armchairs and desk",e_ele_planta)]
B2 = [("estar-"+i,"Estar "+a,"Living room "+c,"furniture",L,f) for i,a,c,f in E_]+[
("sofa-modular-planta","Sofá modular con chaise 2,95 × 1,57 en planta","Modular chaise sofa 2.95 × 1.57, plan","sofas",L,modular_pl),
("sofa-modular-frente","Sofá modular con chaise en vista frontal","Modular chaise sofa, front elevation","sofas",X,modular_fre),
("sofa-modular-lateral","Sofá modular con chaise en vista lateral","Modular chaise sofa, side elevation","sofas",X,modular_lat),
("silla-curva","Silla de respaldo curvo en planta","Curved-back chair, plan","chairs",L,silla_curva),
("silla-barril","Silla barril en planta","Barrel chair, plan","chairs",L,silla_barril),
("taburete-patas","Taburete redondo de cuatro patas","Round four-leg stool","chairs",L,taburete3),
("silla-listones","Silla plegable de listones","Slatted folding chair","chairs",L,silla_listones),
("butacas-par","Par de butacas enfrentadas en ángulo","Pair of angled armchairs","sofas",L,par_butacas),
("butaca-manta","Butaca con manta","Armchair with throw","sofas",L,butaca_manta),
("sofa-manta","Sofá de dos cuerpos 2,45 con manta","Two-seat sofa 2.45 with throw","sofas",L,sofa_manta),
("sofa-simple","Sofá sin brazos 1,80","Armless sofa 1.80","sofas",L,sofa_simple),
("mesa-servida-2","Mesa servida para 2","Set table for 2","tables",L,mesa_dos),
("mesa-servida-fuentes","Mesa servida para 4 con fuentes","Set table for 4 with serving dishes","tables",L,mesa_cuatro),
("mesa-banquete","Mesa 2,40 × 1,35 con servicio completo","Table 2.40 × 1.35, full service","tables",L,mesa_banquete),
("mesa-auxiliar-libros","Mesa auxiliar redonda con libros","Round side table with books","tables",L,auxiliar_libros),
("mesa-auxiliar-cafe","Mesa auxiliar redonda con café","Round side table with coffee","tables",L,auxiliar_cafe),
("mesa-lateral-cuadrada","Mesa lateral cuadrada","Square side table","tables",L,lateral_cuad),
("mesa-lateral-adornos","Mesa lateral con platos","Side table with plates","tables",L,lateral_adornos),
("mesa-triangular","Mesa triangular con flor","Triangular table with flower","tables",L,mesa_triangular),
("mesa-teclado","Mesa auxiliar con teclado","Side table with keyboard","tables",L,mesa_maquina),
("lampara-articulada","Lámpara de pie articulada en planta","Articulated floor lamp, plan","lighting",L,lampara_art),
("lampara-tripode","Lámpara trípode en planta","Tripod lamp, plan","lighting",L,lampara_tri),
("lampara-globo","Lámpara de globo en planta","Globe lamp, plan","lighting",L,lampara_globo),
("ventilador-techo","Ventilador de techo en planta","Ceiling fan, plan","lighting",L,ventilador),
("escritorio-lampara","Escritorio 1,60 con lámpara","Desk 1.60 with lamp","office",L,escritorio_lampara),
("mesa-trabajo","Mesa de trabajo 1,45","Work table 1.45","office",L,mesa_trabajo),
("revistero","Mesa revistero con revistas","Magazine table","furniture",L,revistero),
("aparador-marcos","Aparador 1,65 con portarretratos","Sideboard 1.65 with frames","furniture",L,aparador_marcos),
("aparador-objetos","Aparador 1,65 con objetos","Sideboard 1.65 with ornaments","furniture",L,aparador_objetos),
("consola-lampara","Consola 1,20 con lámpara","Console 1.20 with lamp","furniture",L,consola_lampara),
("consola-adornos","Consola 1,80 con adornos","Console 1.80 with ornaments","furniture",L,consola_adornos),
("tocadiscos","Mueble con tocadiscos","Turntable cabinet","furniture",L,tocadiscos),
("cuenco","Cuenco decorativo","Decorative bowl","furniture",L,cuenco),
("valija","Valija","Suitcase","furniture",L,valija),
("biombo","Biombo de tres hojas","Three-panel folding screen","furniture",L,biombo),
("brasero","Brasero cuadrado","Square fire bowl","furniture",L,brasero),
("mueble-bacha","Mueble con bacha y estantes","Cabinet with basin and shelves","kitchen",L,bacha_auxiliar),
("planta-aspa","Planta de hojas largas en maceta","Long-leaf potted plant","land",L,planta_aspa),
("cama-acolchado","Cama 1,60 con acolchado doblado","Bed 1.60 with folded quilt","bed",L,cama_manta_pie),
("cama-tres-almohadones","Cama 1,60 con tres almohadones","Bed 1.60 with three pillows","bed",L,cama_tres_almohadas),
("divan-cajones","Diván con cajones 2,20 × 0,90","Daybed with drawers 2.20 × 0.90","bed",L,divan),
("cama-nido","Cama nido deshecha","Trundle bed, unmade","bed",L,nido_deshecho),
("placard-195","Placard 1,95 con ropa y bolso","Wardrobe 1.95 with clothes and bag","bed",L,placard_a),
("placard-070","Placard 0,70 con ropa y zapatos","Wardrobe 0.70 with clothes and shoes","bed",L,placard_b),
("placard-150","Placard 1,50 con camisas","Wardrobe 1.50 with shirts","bed",L,placard_c),
("placard-135","Placard 1,35 con camisas y zapatos","Wardrobe 1.35 with shirts and shoes","bed",L,placard_d),
("placard-295","Placard 2,95 de tres cuerpos","Three-bay wardrobe 2.95","bed",L,placard_e),
]
from piezas3 import *
def _v(i, es, en, fs): return [(f"{i}-{k}", f"{es} {a}", f"{en}, {c}", "bath", L if k == "planta" else X, f) for (k, a, c), f in zip((("frente", "en vista frontal", "front elevation"), ("lateral", "en vista lateral", "side elevation"), ("planta", "en planta", "plan")), fs)]
_u = lambda i, es, en, f, c="bath": [(i, es, en, c, X, f)]
B2 += _v("mesada-doble","Mesada con dos bachas y espejo 3,00","Double-basin counter with mirror 3.00",(bano_doble_f,bano_doble_l))+_u("lavatorio-espejo-correa","Lavatorio de apoyo con espejo de correa","Countertop basin with strap mirror",bano_correa)+_u("lavatorio-espejo-soga","Lavatorio con espejo colgante y florero","Basin with hanging mirror and vase",bano_soga)+_u("vanitory-colgante","Vanitory colgante con dos cajones y espejo","Wall-hung two-drawer vanity with mirror",vanitory_f)+_u("lavatorio-piedra","Lavatorio de piedra en mesada","Stone basin on counter",lavatorio_piedra)+_v("lavatorio-consola","Lavatorio consola con toalla","Console basin with towel",(lavatorio_consola_f,lavatorio_consola_l))+_u("tocador-espejo","Tocador con espejo redondo 1,65","Vanity with round mirror 1.65",tocador_f)
B2 += _u("tina-madera","Tina de madera con escalera","Wooden soaking tub with steps",tina_madera)+_v("banera-exenta","Bañera exenta con grifería de pared","Freestanding bathtub with wall taps",(banera_f,banera_l))+_v("banera-patas","Bañera con patas de varilla","Rod-leg bathtub",(banera_patas_f,banera_patas_l))+_v("banera-respaldo","Bañera de respaldo alto","High-back slipper bathtub",(banera_slipper_f,banera_slipper_l))+_v("banera-barco","Bañera barco con base","Boat bathtub on plinth",(banera_barco_f,banera_barco_l))+_v("banera-garras","Bañera con patas de garra","Clawfoot bathtub",(banera_garras_f,banera_garras_l,banera_garras_p))+_v("banera-recta","Bañera recta 1,60 × 0,70","Straight bathtub 1.60 × 0.70",(rect_f,rect_l,rect_p))+_u("grifo-piso","Grifería de piso para bañera","Floor-standing bath tap",lambda b: grifo_piso(b, .2, 0, -1, 1.05))
B2 += _v("inodoro-recto","Inodoro de líneas rectas con mochila","Square close-coupled toilet",(inod_mono_f,inod_mono_l))+_v("inodoro-suspendido","Inodoro suspendido con pulsador","Wall-hung toilet with flush plate",(inod_susp_f,inod_susp_l))+_v("inodoro-mochila","Inodoro con mochila","Close-coupled toilet",(mochila_a_f,mochila_a_l,mochila_a_p))+_v("inodoro-clasico","Inodoro clásico con mochila cónica","Classic toilet with tapered cistern",(mochila_c_f,mochila_c_l,mochila_c_p))+_v("bidet","Bidet","Bidet",(bidet_f,bidet_l,bidet_p))+_v("mingitorio","Mingitorio de pared","Wall urinal",(mingitorio_f,mingitorio_l))+_u("portarrollo","Portarrollo","Toilet roll holder",portarrollo)
B2 += _v("vanitory-070","Vanitory 0,70 con dos puertas","Two-door vanity 0.70",(mueble70_f,mueble70_l,mueble70_p))+_v("lavatorio-pedestal","Lavatorio con pedestal","Pedestal basin",(pedestal_f,pedestal_l,pedestal_p))+_v("lavatorio-doble-colgante","Lavatorio doble suspendido 1,20","Wall-hung double basin 1.20",(susp_doble_f,susp_doble_l,susp_doble_p))+_v("columna-ducha","Columna de ducha","Shower column",(columna_ducha_f,columna_ducha_l))+_v("cabina-ducha","Cabina de ducha 0,80","Shower enclosure 0.80",(cabina_f,cabina_l,plato_ducha))
B2 += _u("toallero-escalera","Toallero escalera 2,10","Towel ladder 2.10",escalera_t)+_u("toallero-doble","Toallero doble de pie","Freestanding double towel rack",escalera_chica)+_u("toallero-silla","Toallero con asiento","Towel rack with seat",silla_escalera)+_u("toallero-barra","Toallero de barra con toalla","Towel rail with towel",toallero_barra)+_v("radiador-toallero","Radiador toallero","Heated towel rail",(radiador_f,radiador_l))+_u("canasto-ropa","Canasto de ropa con toallas","Laundry basket with towels",canasto_ropa)+_u("carrito-bano","Carrito organizador de tres estantes","Three-tier trolley",carrito)+_u("banco-relax","Banco de reposo 1,97 con toallas","Rest bench 1.97 with towels",sauna_banco)+_u("balde-madera","Balde de madera","Wooden bucket",balde)+_u("banqueta-madera","Banqueta de madera en vista","Wooden stool, elevation",banqueta_madera,"chairs")
B2 += _u("jardinera-canas","Jardinera con cañas en vista","Planter with canes, elevation",jardinera_canas,"land")+_u("florero-ramas","Florero alto con ramas en vista","Tall vase with branches, elevation",florero_ramas,"land")+_u("planta-banquito","Planta sobre banquito en vista","Plant on stool, elevation",planta_banquito,"land")+_u("ramas-banquito","Ramas en banquito en vista","Branches on stool, elevation",ramas_banquito,"land")
