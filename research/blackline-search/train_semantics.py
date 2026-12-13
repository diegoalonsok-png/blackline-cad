"""Small bilingual latent semantic model. Run with Python + NumPy, no network.

Each row is a topic with alternative descriptions, not a search result or a fact.
Related topics share vocabulary. The low-rank projection learns associations
between terms that occur in the same contexts even across languages.
"""
import json
from pathlib import Path
import re
import unicodedata
import numpy as np

TOPICS = """
architectural design arquitectura arquitectonico arquitectura proyecto arquitectos architect designers edificacion edificios buildings
plano planos plantas planta floorplan floorplans plan plans distribucion espacial layout ambientes organizacion espacios habitaciones
vivienda viviendas casa casas hogar residencial unifamiliar house home detached housing residential dwellings
departamento departamentos apartamento depto piso apartment apartments flat residence condominium
monoambiente studio kitchenette departamento compacto
habitacion habitaciones dormitorio dormitorios cuartos alcoba recamara dormitorio bedroom bedrooms sleeping room
cocina cocinas mesada alacenas cocinar kitchen kitchens countertop cooking cabinets
bano banos sanitarios aseo sanitario bathroom bathrooms bath restroom artefactos fixtures toilet ducha bidet
inodoro inodoros retrete sanitario wc toilet toilets watercloset
lavatorio lavabo bacha pileta lavamanos washbasin basin sink
ducha ducha regadera duchas shower showers
estar living sala salon lounge sofa
comedor dining comer mesas table
mobiliario muebles mueble equipamiento furniture chair table sofa bed furnishing armchair
cama camas matrimonial dormir beds bed bedroom colchon mattress
mesa mesas escritorio tables table desk comedor
asiento silla sillas butaca silla chair chairs seating seat
sillon sillones sofa sofas divan sofa couch armchair
jardin jardines parques patio paisajismo garden gardens landscape courtyard landscaping
cochera cocheras garaje garage estacionamiento aparcar parking autos vehiculos carport
escalera escaleras escalones peldano peldanos huella contrahuella stairs stair staircase steps treads riser
rampa rampas accesibilidad movilidad reducida pendiente slope ramps wheelchair accessible accessibility
abertura aberturas carpinterias cerramientos openings openings windows doors ventanas puertas
puerta puertas acceso porton entrada door doors gate doorway entrance
ventana ventanas ventanal ventanales luz natural iluminacion vidriado windows window glazing daylight
corrediza corredizas corredizo corredera deslizante desplaza deslizan deslice desliza laterales horizontalmente lateralmente sliding slide slider gliding
batiente abatible bisagras gira abrir hinged swing casement
corte cortes seccion secciones transversal longitudinal section sections sectional through
fachada fachadas alzado alzados frente elevacion elevation elevations facade exterior front
detalle detalles constructivo constructivos encuentro constructivos detail details construction junction
bloque bloques reutilizable simbolos blocks block symbols reusable component componentes
dibujo dibujo tecnico vectorial delineacion asistido computadora trazado planimetria cad drafting drawing drawings computer aided design
bim modelado informacion construccion coordinacion interdisciplinaria modelo parametros parametricos building information modeling modelling coordination ifc interoperabilidad
imprimir plotear ploteo lamina escala plot printing print sheet scale
recortar cortar sobrante acortar segmento recorte trim shorten cut excess
copias paralelas paralela desplazar equidistancia offset paralelo parallel desfase
renderizado render fotorrealismo texturas visualization rendering materials lighting
fotogrametria reconstruccion fotografias puntos nube photogrammetry reconstruction point cloud photos
materiales construccion obra constructivo sistema materials construction building technique
hormigon concreto cemento mezcla hormigones concrete cement aggregate aggregates
hormigon armado concreto reforzado armaduras barras acero reinforced concrete reinforcement rebar steel
acero metal acero metalico steel metal metallic
madera madera maciza timber wood wooden lumber
ladrillo ladrillos mamposteria albañileria bloques brick bricks masonry brickwork
muros muro paredes pared tabique tabiques wall walls partition partitions
cimentacion cimentaciones cimientos fundaciones zapatas fundacion suelo foundations foundation footing footings soil
estructura estructuras calculo estructural portante cargas structural structure load bearing loads
viga vigas dintel luces flexion beam beams span bending
columna columnas pilar pilares soporte compresion pillar columns column support
losa losas entrepiso forjado hormigon slab slabs floor flat
cubierta cubiertas techo techos azotea tejado roof roofs roofing
impermeabilizacion goteras filtraciones humedad agua impermeabilizar membranas waterproofing moisture leakage leaks sealing
aislacion aislamiento termico termica calor perdida perdidas frio temperatura transmitancia aislante thermal insulation insulating heat loss transmittance
aislacion aislamiento acustica acustico ruido sonido insonorizar insonorizacion noise soundproofing sound acoustic insulation
climatizacion refrigeracion calefaccion aire acondicionado hvac cooling heating conditioning
ventilacion aire cruzada corriente natural airflow cross ventilation passive
soleamiento orientacion radiacion solar asoleamiento sombra sun sunlight shading orientation daylight
eficiencia energetica consumo energia sostenible sustentable bioclimatica sostenibilidad sustentabilidad energy efficiency sustainable architecture sustainability
patrimonio conservacion restauracion rehabilitacion monumentos preservation conservation heritage restoration historic monuments
brutalismo brutalista hormigon visto expuesto brutalist brutalism exposed raw concrete
modernismo movimiento moderno moderna racionalismo modernista modernism modern modernist functionalism
romanico romanica medioevo medieval romanesque
gotico gotica ogival catedrales catedral gothic cathedrals cathedral
renacimiento renacentista renaissance rinascimento
barroco barroca baroque
clasica clasico antiguedad antiguo antigua classical antiquity ancient
urbanismo urbanistica ciudad ciudades planificacion territorio urbano urban planning cities city zoning
arqueologia ruinas excavacion arqueologico archaeology archaeological ruins excavation
acueducto acueductos canales agua transporte aqueduct aqueducts gravity channels water
historia historica pasado origenes history historical origins
autor autoria escritor escribio tratado libro textos escritos author authors wrote writer treatise books book
traduccion traducciones edicion ediciones lengua idiomas translations edition editions translation languages
filosofia pensamiento filosofico filosofos philosophy philosophers thought
ciencia investigacion estudios cientifico research science scientific
energia renovable solar paneles fotovoltaico fotovoltaica electricidad renewable photovoltaic electricity power
fisica cuantica cuantico entrelazamiento qubits quantum physics entanglement
inteligencia artificial ia aprendizaje automatico redes neuronales artificial intelligence ai machine learning neural networks
astronomia estrellas universo galaxias astronomy stars universe galaxies
fotosintesis plantas clorofila luz photosynthesis chlorophyll sunlight
musica compositor obras musical canciones composicion composer music songs composition
pintura artista cuadros pintor lienzo painting painter paintings artist canvas
""".strip().splitlines()


def tokens(line):
    return re.findall("[a-z0-9]+", unicodedata.normalize("NFD", line)
                      .encode("ascii", "ignore").decode().lower())


def train():
    docs = [set(tokens(row)) for row in TOPICS]
    vocab = sorted(set().union(*docs))
    catalogue = (Path(__file__).resolve().parents[2] / "search" / "cad-data.js").read_text()
    manuals = [json.loads(row.rstrip(",")) for row in catalogue.split("commands:[")[1].splitlines() if row.startswith("{")]
    docs.extend(set(tokens(x["es"] + " " + x["en"])) for x in manuals)
    counts = np.array([[float(term in row) for row in docs] for term in vocab])
    # Inverse topic frequency then length-normalized term/context matrix.
    idf = np.log((1 + len(docs)) / (1 + counts.sum(1)))
    counts *= idf[:, None]
    counts /= np.maximum(1e-9, np.linalg.norm(counts, axis=0))
    counts[:, len(TOPICS):] *= .15
    u, s, _ = np.linalg.svd(counts, full_matrices=False)
    projection = u[:, :88] * s[:88] ** 1.35
    projection *= np.sign(projection[np.abs(projection).argmax(0), np.arange(projection.shape[1])])
    projection /= np.maximum(1e-10, np.linalg.norm(projection, axis=1, keepdims=True))
    # Single safe ASCII character per component.
    alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_"
    encoded = {term: "".join(alphabet[31 + int(n)] for n in np.rint(vector * 31))
               for term, vector in zip(vocab, projection)}
    print(len(TOPICS), 'topics,', len(manuals), 'manual records,', len(vocab), 'terms,', projection.shape[1], 'dimensions')
    return encoded


if __name__ == "__main__":
    out = Path(__file__).resolve().parents[2] / "search" / "semantic-vectors.js"
    out.write_text("// Generated by research/blackline-search/train_semantics.py\n"
                   "(function(root){const vectors=" + json.dumps(train(), indent=1)
                   + ";\nif(typeof module!=='undefined'&&module.exports)module.exports=vectors;"
                   "else root.BlacklineVectors=vectors;\n})(typeof window==='undefined'?{}:window);\n")
