"""Blackline Patio. Coordinates in metres, X right, Y back, Z up."""
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / 'assets' / 'atelier-patio'
OUT.mkdir(parents=True, exist_ok=True)
# code, Spanish, English, category, width, depth, height, keywords
ITEMS = [
    ('pergola', 'Pérgola de madera con parasoles', 'Timber pergola with louvers', 'land', 3.60, 3, 2.70, 'galería terraza jardín sombra garden canopy deck sunshade'),
    ('hongo', 'Lámpara de mesa Hongo', 'Mushroom table lamp', 'lighting', .38, .38, .42, 'velador pantalla dormitorio reading bedside'),
    ('banco', 'Banco de listones con respaldo', 'Slatted bench with backrest', 'land', 1.8, .60, .86, 'plaza jardín madera parque asiento garden park seat'),
    ('aro', 'Lámpara colgante Aro', 'Ring pendant lamp', 'lighting', .9, .9, 1.1, 'araña suspensión comedor chandelier light suspended'),
    ('macetero', 'Macetero lineal con celosía', 'Trellis planter', 'land', 1.5, .48, 1.65, 'jardinera cantero madera jardín divisor garden screen'),
    ('reposera', 'Reposera de teca con colchoneta', 'Teak sun lounger with cushion', 'land', .72, 1.96, .80, 'pileta piscina tumbona solárium pool terrace chaise'),
    ('baliza', 'Baliza de jardín Estría', 'Fluted garden bollard light', 'lighting', .18, .18, .85, 'lámpara sendero exterior camino parque path lamp landscape'),
    ('mesa', 'Mesa redonda de terraza', 'Round terrace table', 'tables', 1.20, 1.20, .75, 'jardín comedor exterior madera dining garden outdoor'),
    ('taburete', 'Taburete de barra con apoyapiés', 'Bar stool with footrest', 'chairs', .44, .44, .76, 'banqueta cocina desayunador kitchen island'),
    ('aplique', 'Aplique de pared Órbita', 'Orbit wall sconce', 'lighting', .24, .28, .30, 'lámpara muro esfera globo globe wall lamp'),
    ('parasol', 'Sombrilla octogonal con base', 'Octagonal parasol with base', 'land', 2.80, 2.80, 2.55, 'sombrilla jardín pileta terraza sombra garden umbrella pool deck'),
    ('lineal', 'Lámpara lineal suspendida', 'Linear pendant lamp', 'lighting', 1.50, .08, .95, 'colgante cocina isla office barra escritorio suspension light'),
    ('sillon', 'Sillón bajo de galería', 'Low terrace lounge chair', 'sofas', .84, .82, .77, 'butaca exterior madera terraza armchair garden outdoor'),
    ('brasero', 'Brasero circular con pedestal', 'Round fire bowl on pedestal', 'land', .90, .90, .42, 'fogón jardín terraza firepit outdoor bowl'),
    ('tripode', 'Lámpara de pie Trípode', 'Tripod floor lamp', 'lighting', .56, .56, 1.62, 'lectura pantalla estar madera standing lamp living room'),
    ('auxiliar', 'Mesa auxiliar con tapa de piedra', 'Stone top side table', 'tables', .52, .52, .48, 'mesa baja redonda estar jardín coffee round garden'),
]
