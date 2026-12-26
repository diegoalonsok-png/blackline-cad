/* Blackline Axo · tintas. */
export const LOOKS={
 plugin:{paper:'#e9eceb',line:'#15181b',inks:['#fbfcfb','#ffc21a','#2b62e3','#f0492f','#d9dfdd','#22262a','#c6dbef','#7bb274'],ground:'#d6e0dc',edge:'#b9c8c2',shade:'#bccdc6'},
 cobalt:{paper:'#eceef4',line:'#10162b',inks:['#fbfcff','#2f57e8','#93a8f5','#2f57e8','#d9e0f7','#141a33','#ccd6fa','#93a8f5'],ground:'#d5ddf8',edge:'#aebdf2','shade':'#b9c6f5'},
 signal:{paper:'#efebea',line:'#1b1212',inks:['#fffcfb','#f24a3a','#f6aaa1','#f24a3a','#f7dcd8','#241616','#fbd3cd','#f6aaa1'],ground:'#f8dfdb',edge:'#efb6ae',shade:'#f2c6c0'},
 leaf:{paper:'#ebeeea',line:'#111b15',inks:['#fbfdfa','#2c9159','#a4d2ad','#f1c232','#d8e6d9','#16241b','#cfe8d5','#5bab77'],ground:'#d3e4d5',edge:'#a9c9ae',shade:'#b9d3bd'},
 ink:{paper:'#efefee',line:'#111111',inks:['#ffffff','#54595e','#a7adb2','#1f2225','#dfe2e4','#1f2225','#d3d8dc','#8d9499'],ground:'#dcdfe0',edge:'#b9bec1',shade:'#c4c9cc'},
 /* Los de interiores: cut es el muro cortado, floor el piso con su trama y mono deja los muebles en las tintas del estilo. */
 stone:{paper:'#e8e6e1',line:'#2c2a28',cut:'#4a4745',floor:['#e3d8c6',5],rooms:{bath:['#eceae4',7],kitchen:['#eceae4',7]},mono:true,inks:['#f8f7f4','#dccfbb','#93857b','#a89a8e','#efece6','#4a4745','#dfe6e8','#a3ad95'],ground:'#d9d5cc',edge:'#c2bdb2',shade:'#c4beb2'},
 grain:{paper:'#ffffff',line:'#262626',cut:'#383838',floor:['#f3f2ee',13],rooms:{bath:['#f0f1f0',7]},mono:true,inks:['#fbfbfa','#d6cdc0','#cbc1b3','#c4b8a8','#f4f3f0','#303030','#e9eeef','#c9cdbf'],ground:'#f0efec',edge:'#d8d6d1',shade:'#dcd9d3'},
 blueline:{paper:'#ffffff',line:'#46608a',cut:'#4b6790',floor:['#f1eff6',0],mono:true,inks:['#ffffff','#ffffff','#ffffff','#f4f6fa','#ffffff','#7e93b3','#dde6ee','#e7ecf3'],ground:'#f3f5f9',edge:'#cfd8e6',shade:'#dfe5ee'},
 /* Pasteles: cada ambiente con su color, en la planta y en el piso del 3D. */
 pastel:{paper:'#ffffff',line:'#4a4a5a',cut:'#8d88a3',floor:['#f4f0ea',0],rooms:{bed:['#e6def5',0],bath:['#d4e9f4',7],kitchen:['#fce3cf',0],living:['#fdf0cc',0],study:['#dcf0dd',0],garage:['#e6e8ea',0],hall:['#f0ece6',0]},mono:true,inks:['#ffffff','#f8d8a6','#b9d2f2','#f6bdb9','#f3f1f8','#77738c','#d8ebf6','#bfe0c2'],ground:'#e3f0e2',edge:'#c6dcc6',shade:'#d5dfd6'},
 /* rim: contorno grueso de la casa entera; wob: trazo suelto, en píxeles. */
 whitecut:{paper:'#ffffff',line:'#3b3b3b',cut:'#ffffff',rim:3,floor:['#e4dbd2',5],rooms:{bath:['#efefed',7]},mono:true,inks:['#f1f1ee','#ddd0c2','#f6f6f4','#e7e5e1','#f8f8f6','#4a4a4a','#e4e9ea','#dfe3dc'],ground:'#f1f1ef',edge:'#dadad7',shade:'#dddcd9'},
 sketch:{paper:'#dcdcdc',line:'#121212',cut:'#efefef',wob:6,floor:['#d0c2b1',5],rooms:{bath:['#e2e0dc',7]},mono:true,inks:['#fafaf8','#f2d68e','#a6a6a6','#8f8f8f','#eceae6','#4b4b4b','#f3f5f5','#d2d6cc'],ground:'#cfcfcf',edge:'#b4b4b4',shade:'#b5b2ae'},
 techgrey:{paper:'#ffffff',line:'#1b1b1b',cut:'#6d6d6d',floor:['#ffffff',0],mono:true,inks:['#ffffff','#fbfbfb','#ffffff','#f1f1f1','#f8f8f8','#6d6d6d','#eceeee','#e8eae7'],ground:'#ffffff',edge:'#d2d2d2',shade:'#fdfdfd'}};
export const LOOK_NAMES={plugin:['Yellow, blue and red','Amarillo, azul y rojo'],cobalt:['Cobalt blue','Azul cobalto'],signal:['Red','Rojo'],leaf:['Green','Verde'],ink:['Greys','Grises'],stone:['Stone and timber','Piedra y madera'],grain:['Speckled white','Blanco granulado'],blueline:['Blue line','Línea azul'],pastel:['Pastels','Pasteles'],whitecut:['White walls','Muro blanco'],sketch:['Hand sketch','Croquis a mano'],techgrey:['Technical grey','Gris técnico']};
