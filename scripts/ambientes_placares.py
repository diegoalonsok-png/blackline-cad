"""Sector Placard + Vestidor: placares lineales y en L, vestidores pasillo, en U y con isla, y dormitorios con placard.
Dibujo propio de Blackline; las láminas de referencia se usaron como lista de programa. Coordenadas interiores en metros.
Cada placard es un bloque en la capa PLACARD: casco, hojas (corredizas, batientes o plegables) y por dentro barral con perchas,
doble barral, estantes, cajonera o zapatero."""
C='closet'
def add(room,base):
    @room('amb-plac-01','Placard de 1,94 m con doble barral, estantes, cajones y zapatero','1.94 m wardrobe with double rail, shelves, drawers and shoe rack',C,2.40,1.80)
    def f(r): r.ward(.23,1.18,2.17,1.80,[('R',.75),('e',.45),('c',.45),('z',.29)],'slide'); r.cut(.80,-.15,1.60,0); r.door(.80,0,.80,0,90); r.at(0,0); r.text('Doble barral',.60,.95,.09); r.text('Zapatero',2.02,.95,.09); base(r,[.23,.80,1.60,2.17],[1.18])
    @room('amb-plac-02','Dormitorio con placard en L en el rincón','Bedroom with L-shaped corner wardrobe',C,3.40,3.60)
    def f(r): r.ward(0,3.0,2.40,3.60,'rRe','slide','S'); r.ward(0,1.05,.60,3.0,'cr','slide','E'); r.bed(3.40,1.75,90,1.6); r.night(3.40,.68,90,.45); r.night(3.40,2.82,90,.45); r.cut(.80,-.15,1.60,0); r.door(.80,0,.80,0,90); r.win('N',2.60,3.25,1); base(r,[.60,.80,1.60,2.40],[1.05,3.0])
    @room('amb-plac-03','Vestidor pasillo con placares enfrentados y paso de 0,80 m','Walk-through closet with facing wardrobes and 0.80 m passage',C,2.0,2.60)
    def f(r): r.ward(0,0,.60,2.60,'rRc','open','E'); r.ward(1.40,0,2.0,2.60,'Rez','open','W'); r.cut(.60,-.15,1.40,0); r.cut(.60,2.60,1.40,2.75); r.door(1.40,2.60,.80,180,90); r.at(0,0); r.text('Paso 0,80',1.0,.45,.09); base(r,[.60,1.40],[.87,1.73])
    @room('amb-plac-04','Vestidor pasillo de 1,68 m con placard y estantes','1.68 m walk-in closet with wardrobe and shelves',C,1.68,3.20)
    def f(r): r.ward(0,0,.62,3.20,'rRec','open','E'); r.ward(1.30,0,1.68,3.20,'eze','open','W'); r.cut(.62,-.15,1.30,0); r.cut(.62,3.20,1.30,3.35); r.at(0,0); r.text('Vestidor',.96,1.60,.10); base(r,[.62,1.30],[1.07,2.13])
    @room('amb-plac-05','Vestidor en U con paso de 1,20 m y tocador','U-shaped walk-in closet with 1.20 m aisle and dressing table',C,2.50,2.40)
    def f(r): r.ward(0,0,.65,2.40,'rRe','open','E'); r.ward(1.85,0,2.50,2.40,'Rcz','open','W'); r.vanity(1.25,2.40,180,1.0,.45); r.cut(.85,-.15,1.65,0); r.door(.85,0,.80,0,90); r.at(0,0); r.text('Paso 1,20',1.25,.95,.09); base(r,[.65,.85,1.65,1.85],[1.95])
    @room('amb-plac-06','Dormitorio principal con placares a los lados del mueble de TV','Main bedroom with wardrobes either side of the TV unit',C,3.80,4.20)
    def f(r): r.bed(1.90,4.20,180,1.6); r.night(.83,4.20,180,.45); r.night(2.97,4.20,180,.45); r.ward(0,0,1.25,.62,'rc','slide','N'); r.tv(1.90,0,0,1.2); r.ward(2.55,0,3.80,.62,'er','slide','N'); r.cut(-.15,.90,0,1.70); r.door(0,1.70,.80,-90,90); r.win('E',1.0,2.0); base(r,[1.25,2.55],[.62,.90,1.70])
    @room('amb-plac-07','Dormitorio con placard de 3,12 m','Bedroom with 3.12 m wardrobe',C,3.12,3.60)
    def f(r): r.ward(0,2.98,3.12,3.60,'rRecr','slide','S'); r.bed(0,1.55,-90,1.4); r.night(0,.62,-90,.42); r.cut(2.20,-.15,3.0,0); r.door(3.0,0,.80,180,-90); r.win('E',.90,2.20); base(r,[2.20,3.0],[2.98])
    @room('amb-plac-08','Dormitorio con vestidor abierto al pie de la cama y cuarto de guardado','Bedroom with open closet at the foot of the bed and a storage room',C,3.60,5.20)
    def f(r):
        r.bed(1.80,5.20,180,1.6); r.night(.75,5.20,180,.45); r.night(2.85,5.20,180,.45); r.ward(0,0,.60,2.30,'rRe','open','E'); r.ward(.60,0,2.0,.60,'cz','open','N')
        r.wall(2.0,0,2.12,2.42); r.wall(2.12,2.30,3.60,2.42); r.ward(3.0,0,3.60,2.30,'ee','open','W'); r.cut(2.35,2.30,3.05,2.42); r.door(2.35,2.42,.70,0,90)
        r.cut(-.15,2.45,0,3.25); r.door(0,3.25,.80,-90,90); r.win('E',3.10,4.70); r.at(0,0); r.text('Vestidor',1.30,1.30,.10); r.text('Guardado',2.56,1.65,.08); base(r,[.60,2.0,2.12],[.60,2.30,2.42,3.25])
    @room('amb-plac-09','Dormitorio con placard de 3,30 m y tocador','Bedroom with 3.30 m wardrobe and dressing table',C,3.50,3.50)
    def f(r): r.ward(.10,2.88,3.40,3.50,'rRecr','slide','S'); r.bed(3.50,1.40,90,1.4); r.night(3.50,.47,90,.42); r.night(3.50,2.33,90,.42); r.vanity(0,1.55,-90,.90,.42); r.cut(.25,-.15,1.05,0); r.door(.25,0,.80,0,90); r.win('W',2.05,2.70,1); base(r,[.10,.25,1.05,3.40],[2.88])
    @room('amb-plac-10','Dormitorio con placard de puertas plegables de 3,49 m','Bedroom with 3.49 m folding-door wardrobe',C,4.45,3.70)
    def f(r): r.ward(.90,3.08,4.39,3.70,'rReRr','fold','S'); r.bed(2.225,0,0,1.6); r.night(1.175,0,0,.45); r.night(3.275,0,0,.45); r.cut(-.15,2.20,0,3.0); r.door(0,3.0,.80,-90,90); r.win('E',.80,2.40); base(r,[.90,4.39],[2.20,3.0,3.08])
    @room('amb-plac-11','Monoambiente con vestidor de entrada, placard y baño','Studio with entry closet, wardrobe and bathroom',C,4.20,6.80)
    def f(r):
        r.ward(0,0,.62,2.20,'rRz','slide','E'); r.cut(.90,-.15,1.70,0); r.door(1.70,0,.80,180,-90)
        r.wall(2.18,0,2.30,2.32); r.wall(2.30,2.20,4.20,2.32); r.cut(2.18,1.20,2.30,1.90); r.door(2.30,1.90,.70,-90,90); r.shower(3.30,0,4.20,.90,'S'); r.glass(3.30,0,3.30,.90); r.wc(4.20,1.45,90); r.top(2.65,1.75,3.45,2.20); r.basin(3.05,2.20,180)
        r.bed(4.20,4.60,90,1.4); r.night(4.20,3.67,90,.42); r.night(4.20,5.53,90,.42); r.ward(2.95,6.18,4.20,6.80,'re','slide','S'); r.sofa(0,4.30,-90,1.80,.85,2); r.table(1.65,5.10,.40); r.chair(1.65,4.45,0); r.chair(1.65,5.75,180)
        r.top(0,6.20,2.40,6.80); r.hob(.80,6.80,180,.60,.52); r.sink(1.80,6.80,180,.60,.42,1); r.win('E',2.60,3.50); r.win('W',2.70,3.60); r.at(0,0); r.text('Vestidor',1.20,1.20,.10); r.text('Baño',2.85,.70,.10); base(r,[.62,.90,1.70,2.30],[2.20,2.32,6.20])
    @room('amb-plac-12','Pasillo con placard de 3,10 m','Hallway with 3.10 m wardrobe',C,4.10,1.75)
    def f(r): r.ward(.50,1.13,3.60,1.75,'rReRe','slide','S'); r.cut(-.15,.15,0,.95); r.cut(.60,-.15,1.40,0); r.door(.60,0,.80,0,-90); r.cut(2.70,-.15,3.50,0); r.door(3.50,0,.80,180,90); r.cut(4.10,.20,4.25,.90); r.door(4.10,.20,.70,90,-90); base(r,[.50,.60,1.40,2.70,3.50,3.60],[1.13])
    @room('amb-plac-13','Dormitorio de 2,90 × 3,30 m con placard de 1,90 m junto a la puerta','2.90 × 3.30 m bedroom with 1.90 m wardrobe by the door',C,2.90,3.30)
    def f(r): r.ward(0,0,1.90,.62,'rRc','slide','N'); r.cut(2.0,-.15,2.80,0); r.door(2.80,0,.80,180,-90); r.bed(1.45,3.30,180,1.4); r.night(.48,3.30,180,.42); r.night(2.42,3.30,180,.42); r.win('E',1.35,2.35); base(r,[1.90,2.0,2.80],[.62])
    @room('amb-plac-14','Vestidor con isla de cajones','Walk-in closet with drawer island',C,3.20,3.0)
    def f(r): r.ward(0,0,.62,3.0,'rRre','open','E'); r.ward(2.58,0,3.20,3.0,'Rrcz','open','W'); r.ward(.62,2.38,2.58,3.0,'ee','hinge','S'); r.island(1.25,.95,1.95,1.85); r.cut(1.20,-.15,2.0,0); r.door(1.20,0,.80,0,90); base(r,[.62,1.20,2.0,2.58],[.95,1.85,2.38])
