# Design

## Context

La motivación y las decisiones expresas del usuario están en [proposal.md](proposal.md). La última aclaración cambia la interpretación del editor: el usuario dibuja ubicaciones y orientaciones aproximadas para transformarlas, y admite reconstruir cualquier parte necesaria del proyecto. No exige conservar cada punto del trazado en la geometría final.

La base examinada en el análisis inicial era Angular standalone con Signals y PixiJS. `MapGeneratorService.generate` recibe únicamente el boceto y devuelve `GeneratedMapObject[]`. El estado conoce dimensiones, pero no las pasa al motor. La población no tiene representación: el contador residencial usa área por densidad con un máximo de 38 edificios. Cada zona genera una espina y pocas ramas; no hay red global, parcelas ni relaciones de frente/acceso. El inspector muestra datos y no edita densidad o jerarquía; la herramienta de carretera guarda siempre `secondary`.

El JSON versión 1 examinado inicialmente guarda boceto y objetos visuales separados. La importación actual normaliza pinceladas antiguas a polígonos y limita sus coordenadas al mapa; esa normalización puede invalidar el resultado guardado. Se conserva este comportamiento concreto, sin atribuir la invalidación a la mera introducción de opciones nuevas.

### Evidence from the analysis

- Con zonas residenciales cuadradas de 400, 800 y 1200 unidades de lado y densidad 1, las pruebas directas del generador actual produjeron 38 edificios en los tres casos. Una zona de 200 produjo 25.
- En ese caso de 200 unidades, 11 de las 25 huellas rectangulares rotadas tenían alguna esquina fuera del contorno. Es una reproducción concreta, no una estimación de frecuencia general.
- Con una guía horizontal dentro de una zona grande, una calle interna de aproximadamente 992 unidades recorrió unas 318 dentro del corredor combinado de ambas vías. La medición fue un muestreo del solapamiento longitudinal, no una intersección exacta de áreas.
- La prueba actual de separación de calles omite los pares que `pathsTouchOrCross` considera cruzados; no demuestra que esos cruces tengan una unión legítima.
- La ejecución focal de Vitest durante el análisis compiló el bundle, pero terminó con `Timeout starting forks runner` antes de ejecutar tests. Estos datos proceden de llamadas directas en memoria; no hay una suite aprobada que valide el rediseño.

### Contract changes relative to earlier work

Los deltas de este change sustituyen la circulación basada en esqueletos por zona, la prohibición general de alineaciones, el confinamiento exacto al contorno y el cruce agua/carretera por orden temporal. Conservan la separación boceto/resultado, tipos visuales existentes, prioridad de zonas superpuestas y compatibilidad de polígonos/pinceladas. No se modifican ni archivan los changes anteriores como parte de esta propuesta.

### Review of the updated implementation base

Al iniciar apply el 7 de octubre de 2026, main se actualizó a 8575db2. Esta base ya incorpora GeneratedMap con red canónica persistida, JSON v2, normalización de cruces, un planificador de distrito y validadores. Se reutilizan esos contratos; el diagnóstico anterior describe la base de la investigación, no el estado recién actualizado. Siguen pendientes demanda residencial, parcelas, morfologías y boceto orientativo. Los validadores de cobertura exacta y cruces por orden temporal se adaptan al nuevo contrato.

## Goals / Non-Goals

**Goals:**

- Construir una sola representación de circulación sobre la que puedan comprobarse cruces, acceso y ocupación.
- Hacer que la demanda y el terreno determinen extensión, compactación y cantidad de estructuras, con semántica comprensible en el inspector.
- Mantener transformaciones geométricas verificables entre intención, terreno resuelto, red, parcelas y salida visual.
- Admitir reconstrucción del flujo de edición donde lo exija el nuevo contrato, manteniendo el runtime local disponible.

**Non-Goals:**

- Añadir topologías 3D, túneles, pasos elevados sobre otras calles, simulación histórica o entidades de habitantes.
- Convertir la población estimada en una afirmación demográfica real: el mapa no tiene escala geográfica ni hogares simulados.
- Añadir edición manual del grafo o persistir parcelas como entrada independiente; el flujo sigue editando intenciones y regenerando.
- Crear un sistema genérico de plugins, un lenguaje de reglas, un motor remoto o un editor de parámetros técnicos.

## Decisions

### 1. Rebuild the generation workflow within the existing application

El alcance atraviesa generación, modelos, herramientas, estado, inspector, renderizado y JSON. Se conserva el bootstrap Angular/Pixi porque ya proporciona interacción local y capas independientes; no hay una necesidad funcional que exija cambiar de framework. Los componentes afectados pueden reescribirse: la estructura vigente no obliga a conservar el algoritmo ni el inspector actuales.

Alternativas consideradas:

| Alternativa                                                  | Consecuencia                                                             | Decisión                               |
| ------------------------------------------------------------ | ------------------------------------------------------------------------ | -------------------------------------- |
| Ajustar distancias, conteos y ruido del motor actual         | Mantiene rutas sin identidad compartida y colocación sin parcelas        | Descartada para este resultado         |
| Reconstruir el flujo con planificación geométrica compartida | Resuelve conectividad, capacidad y control por boceto en un motor local  | Elegida                                |
| Simular crecimiento histórico, economía y habitantes         | Añade un modelo temporal que el usuario no necesita para dibujar su mapa | Fuera de alcance                       |
| Reemplazar también el framework y crear otra aplicación      | No aporta por sí mismo las reglas urbanas que faltan                     | Sin dependencia funcional identificada |

### 2. Interpret the sketch as bounded intention

Se reutilizan `RiverSketch`, `RoadSketch` y `ZoneSketch`; el significado orientativo cambia el resultado, no exige otro objeto para guardar el mismo trazo.

- Los polígonos y pinceladas residenciales, comerciales, forestales e industriales producen campos de preferencia y una envolvente local de adaptación.
- La envolvente incluye el contorno original y un margen inicial de 12 unidades. El motor puede suavizar pequeños entrantes, omitir detalles inconstruibles y ocupar espacio no asignado dentro de ese margen. No puede trasladar un barrio a otra parte del mapa.
- La prioridad de pintado asigna el uso dominante en la cobertura original superpuesta. Dos márgenes de adaptación que compitan se resuelven por distancia a su cobertura original en celdas de 8 unidades (margen común de 12),, con prioridad de pintado como desempate. Las vías son corredores de circulación, no un uso residencial o forestal añadido.
- El agua resuelta, los límites del mapa y las huellas/corredores aceptados son restricciones físicas. Los márgenes no sustituyen un uso dominante conflictivo.
- Los ríos se normalizan para eliminar ruido sin alejar su cauce más de su semiancho. Su área final pasa a ser un obstáculo geométrico; no se desplaza un río para alojar más casas.
- Las carreteras se simplifican y remuestrean como guías. Su corredor de adaptación admite 20 unidades a cada lado del corredor vial. Fuera de él sólo se crean conexiones adicionales justificadas; una guía no se considera satisfecha por una carretera remota.
- Componentes separados por más que sus márgenes conservan su identidad espacial. La demanda de una zona con varios componentes se reparte proporcionalmente a su superficie útil, con ajustes por capacidad real; no se rellena sólo el componente más cómodo.

La elección del margen es una convención inicial calibrable del perfil, no una exigencia histórica. Se prueba fidelidad espacial con componentes distintos, zonas estrechas y obstáculos. La alternativa de interpretar el contorno como un límite rígido contradice la aclaración del usuario; una influencia ilimitada haría impredecible su dibujo.

### 3. Separate demand, planned compactness and realized occupation

Cada zona residencial mantiene `density` y agrega opciones residenciales opcionales:

```ts
interface ResidentialIntentOptions {
  demandMode: 'density' | 'inhabitants';
  populationTarget?: number;
  morphology: 'auto' | 'village' | 'city';
}
```

Estas opciones pertenecen a `ZoneSketch` sólo cuando `zoneType` es `village`; ese identificador existente representa uso residencial y puede producir aldeas o ciudades. No se añade otro tipo de zona para la misma función. `density` sigue gobernando bosques, mercados e industria.

El modelo usa:

- `A`: superficie residencial útil de planificación, obtenida de la cobertura dominante y terreno disponible, con reserva inicial de circulación. El margen adaptativo no infla artificialmente la demanda de una zona pequeña.
- `aLot`: superficie nominal de referencia de 1200 unidades cuadradas. La reserva inicial de circulación es el 20 por ciento de la cobertura útil.
- `C0 = floor(A / aLot)`: capacidad inicial aproximada en unidades residenciales, revisada al resolver calles y parcelas accesibles.
- `q`: habitantes orientativos por unidad residencial; valor inicial 5. Es una convención visual del generador, no un dato demográfico. No se crean cinco personas ni hogares por casa.
- En modo densidad, `N = round(clamp(density, 0, 1) * C0)` unidades demandadas y `P = q * N` habitantes orientativos equivalentes.
- En modo habitantes, `N = ceil(populationTarget / q)` y la presión de ocupación inicial es `N / max(1, C0)`. Si `C0` es cero y hay demanda, se informa inviabilidad; el denominador evita una división indefinida, no inventa capacidad.

La presión y demanda seleccionan el perfil automático y controlan cuántos frentes se habilitan. Cada perfil fija mínimos de parcela, separación vial y huecos. El reparto inicial asigna cuotas por superficie a cada componente; una segunda pasada redistribuye demanda no atendida sobre frentes todavía accesibles. Cuando quedan candidatos viales sin explorar, se prueban parcelas antes de la colocación final: una carencia real habilita una segunda pasada de crecimiento en esos componentes. No se repite crecimiento si todos sus candidatos ya fueron resueltos. La capacidad realizada se calcula al terminar desde las huellas aceptadas. La cantidad solicitada en modo habitantes no cambia durante esas revisiones.

Al terminar se distinguen área realmente organizada, proporción ocupada por huellas, número de edificios, capacidad aproximada `q * edificiosAceptados` y habitantes satisfechos. En modo habitantes, los satisfechos son `min(populationTarget, capacidadAproximada)`; el último edificio puede tener capacidad sobrante. En modo densidad, se reportan las unidades solicitadas y aceptadas y sus habitantes equivalentes. No se presenta una ocupación de edificios como si fuera habitantes por km².

El inspector ofrece densidad como modo inicial. Al cambiar de modo convierte la demanda actual: densidad → habitantes usa `q * N`; habitantes → densidad usa `N / C0` limitado a `[0, 1]`. Si esa conversión pierde demanda por saturación o no hay área, se avisa antes de regenerar. El control inactivo conserva su valor como dato editable pero no gobierna el cálculo. No hay dos controles sumando o imponiendo objetivos simultáneos.

Por qué dos modos: permiten el control visual prioritario y el ejemplo expreso de la misma población en superficies diferentes. Usar sólo densidad no representaría ese segundo caso; usar sólo habitantes obligaría a introducir números para cada pincelada.

### 4. Use a shared staged model and retain visual output contracts

`MapGeneratorService` pasa a ser una fachada de generación sobre una entrada inmutable con boceto, dimensiones y semilla. Devuelve objetos visuales y un resumen. Las etapas son funciones o módulos enfocados; no se crean servicios Angular para cada operación geométrica.

```mermaid
flowchart TD
  A[Boceto, dimensiones y semilla] --> B[Normalizar intenciones y terreno]
  B --> C[Calcular demanda y anclas]
  C --> D[Resolver red principal compartida]
  D --> E[Crecer calles locales según morfología]
  E --> F[Parcelas y frentes accesibles]
  F --> G[Colocar estructuras y vegetación]
  G --> H[Validar geometría, acceso y capacidad]
  H --> I[Objetos visuales y resumen]
  F -->|Revisión acotada de capacidad| E
```

| Responsabilidad en `src/app/generation/` | Datos que produce                                               | Necesidad funcional                              |
| ---------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------ |
| Normalización y geometría                | Coberturas con componentes/huecos, corredores y superficie útil | Diferenciar intención de terreno físico          |
| Planificación de demanda                 | Unidades solicitadas, presión y perfiles                        | Relacionar población y superficie                |
| Construcción y consulta de red           | Nodos, aristas, jerarquía, puentes y adyacencia                 | Resolver cruces y acceso entre zonas             |
| Crecimiento de asentamientos             | Red local y espacios residuales por componente                  | Diferenciar aldeas y ciudades                    |
| Parcelación y colocación                 | Parcelas con frente, huellas y accesos                          | Evitar estructuras aisladas o superpuestas       |
| Validación y proyección                  | Objetos visuales y resumen por intención                        | Dibujar un resultado válido y explicar carencias |

Se reutilizan RoadNetwork y GeneratedMap canónicos de la base vigente. Las parcelas pertenecen a generación y son derivadas de una ejecución; no se persisten por separado. Las opciones persistidas pertenecen a `src/app/map-model/`. Los tipos visuales no viarios existentes y RoadEdge/RoadBridge canónicos bastan para edificios rectangulares rotados, calles, caminos, puentes y vegetación; las parcelas pueden ser irregulares sin exigir huellas edificadas irregulares en esta entrega.

La reutilización de cada subtramo se comprueba después de resolver sus nodos canónicos, contra las mismas posiciones redondeadas que se almacenan en la arista. Comparar antes de esa resolución puede omitir un corredor que se vuelve idéntico al dividir/ajustar extremos fraccionarios. La normalización conserva las prolongaciones válidas, la jerarquía existente y los extremos/metadatos de puente; el validador sigue rechazando una red que no integre sus solapamientos.

El grafo usa nodos con identidad canónica, coordenadas, aristas con extremos, polilínea, ancho, jerarquía y procedencia. Las parcelas conservan lote, huella, acceso, origen y arista de frente. Se cuantizan coordenadas a 0.001 unidades y se usa tolerancia de área 0.02 para operaciones completas; la topología usa 0.01 y un ajuste máximo de 6 unidades.

### 5. Build the principal network from guides, destinations and physical costs

Se detectan anclas por componentes habitables, mercados, industria y extremos útiles de guías. Con guías disponibles, la red comienza por sus recorridos normalizados. Sin guías, cada ancla se une al corredor aceptado más próximo mediante una conexión funcional. La primera crea circulación local; conexiones de más de 320 unidades se clasifican como principales. No hay un corte de distancia que deje fuera destinos accesibles.

Los destinos se conectan mediante búsqueda de coste sobre una rejilla acotada: longitud, disponibilidad de suelo y menor coste sobre corredores aceptados. Primero se prueba un recorrido directo validado; si no es viable se busca sobre una malla de 16 unidades y se simplifica comprobando corredores completos. Agua sin puente y exterior del mapa son imposibles. Se reutilizan corredores aceptados con coste menor, evitando líneas rectas independientes desde cada zona. Una malla de búsqueda aproxima el recorrido; la huella completa de la vía se valida después mediante geometría.

Un árbol de conexiones sirve para garantizar acceso inicial. Las ciudades agregan conexiones de retorno cuando reducen un rodeo importante o sirven nuevas parcelas; no se impone un árbol como morfología urbana final. El orden de resolución usa jerarquía, identidad de origen y claves espaciales estables.

El crecimiento local utiliza una cola determinista de candidatos ordenados por distancia al ancla. La demanda no servida determina cuántos frentes se proponen; las restricciones locales pueden ajustar, unir, dividir o rechazar cada candidato. Las conexiones principales reutilizan el mismo constructor de red y las mismas comprobaciones de terreno.

### 6. Make topology authoritative before rendering

Cada inserción consulta un índice espacial de aristas y aplica:

| Encuentro                                                   | Resolución                                                        |
| ----------------------------------------------------------- | ----------------------------------------------------------------- |
| Cruce terrestre válido                                      | Dividir las aristas en el punto común y reutilizar un nodo        |
| Extremo próximo a una arista o nodo                         | Ajustar al encuentro si mantiene ancho, longitud y ángulo válidos |
| Tramo coincidente o casi paralelo dentro del mismo corredor | Reutilizar o fusionar la vía, conservar la jerarquía más alta     |
| Unión demasiado aguda o tramo residual demasiado corto      | Reorientar localmente o rechazar el candidato                     |
| Agua                                                        | Crear un cruce de puente aceptado o buscar una alternativa        |

La simplificación posterior conserva nodos de cruce, extremos de puente y accesos de parcela. Compartir coordenadas por casualidad no basta para acreditar acceso. Dos corredores que se solapan de forma intencional sólo lo hacen en una unión válida, no como trayectos duplicados.

### 7. Couple local roads and parcels differently for villages and cities

La selección automática usa unidades solicitadas, área y presión de ocupación. El perfil inicial selecciona ciudad cuando hay al menos 30 unidades solicitadas y presión normalizada de al menos 0.6; en los demás casos selecciona aldea. Estos umbrales se calibran con fixtures visuales. Una selección explícita prevalece y nunca cambia por sí misma la demanda.

**Ciudad compacta:** la guía próxima proporciona orientación; sin guía se usa un eje horizontal inicial. Una espina y candidatos paralelos con separación de 70 unidades forman calles; retornos perpendiculares separan bloques profundos y ofrecen ciclos cuando caben. Restar corredores genera suelo parcelable. Cada frente se subdivide recursivamente en intervalos que conservan acceso a la misma arista; profundidad y dimensiones se eligen antes de validar el lote completo. Los interiores sin frente quedan residuales. Esta parcelación por frentes sustituye la partición jerárquica de caras propuesta inicialmente, conservando el requisito de acceso de todos los hijos construidos.

**Aldea abierta:** los candidatos usan separación de 102 unidades, variación limitada de extremos y ramales del 65 al 95 por ciento de la extensión disponible. Se habilitan frentes según demanda y se reservan huecos deterministas (18 por ciento de candidatos). No se exigen manzanas cerradas. Todas las estructuras aceptadas mantienen el mismo acceso y validación completos que las ciudades.

Cuando los frentes estimados no alcanzan 1.5 veces la demanda, o se activa la revisión de capacidad, se buscan brazos cóncavos sin servicio mediante muestras interiores cada 32 unidades. Se exige distancia al contorno de semiancho vial más 24; los destinos se ordenan por separación a la red ponderada por holgura local. Sólo se considera suelo a más de 0.85 veces la separación del perfil de una vía existente. Cada componente admite como máximo el menor de 24 y `ceil(area / spacing²)` intentos adicionales. Las conexiones usan el mismo buscador, constructor, presupuesto y validación de corredor completo. Si el ancla inicial no permite ninguna calle, un frente interior con mayor holgura inicia esa misma red. Esto evita dejar vacío un brazo estrecho por no coincidir con los offsets regulares.

Los perfiles cambian ocupación y organización, no las reglas de intersección o colisión. Un campo de orientación no acredita topología; cualquier curva integrada pasa por el constructor de red. Ruido y variaciones se aplican después de establecer orientación, tamaño y acceso. Los contornos de pincel calculan cada vértice compartido mediante el mismo índice absoluto de rejilla, evitando que diferencias de coma flotante rompan el cierre al redondear.

Alternativas: Voronoi como partición inicial ayuda a distribuir barrios, pero no garantiza parcelas con frente ni respeta por sí solo las guías; un straight skeleton completo facilita ciertas parcelas profundas, pero añade complejidad que no hace falta si se subdivide conservando acceso y se dejan residuos sin construir. Ninguno es obligatorio para esta primera implementación.

### 8. Use polygon operations for occupied surfaces and validate full geometry

Se incorpora `polygon-clipping` mediante npm para unión, intersección y diferencia de polígonos con componentes y huecos. Su [documentación primaria](https://github.com/mfogel/polygon-clipping) describe estas operaciones; no aporta offsets, búsqueda de rutas ni parcelación, que siguen siendo responsabilidad del motor.

Los corredores se construyen como unión de rectángulos de segmento y remates poligonales; los márgenes se forman a partir de esas bandas. Restar corredores de circulación y agua genera suelo parcelable. Esta construcción evita implementar un offset genérico para todas las formas. El índice espacial se puede implementar como rejilla de celdas del tamaño de parcela sin añadir una segunda dependencia.

Las formas se normalizan en orden y precisión antes de operaciones booleanas. La simplificación puede reducir ruido del boceto, pero no debe borrar huecos físicos, unir componentes a través de agua ni convertir una concavidad relevante en casco convexo. El espacio edificado se prueba por área de diferencia/intersección de huellas completas, con tolerancia compartida; comprobar centros o sólo esquinas es insuficiente.

Primero se eligen tipología, tamaño y frente de una estructura; después se valida y acepta su huella. Si una variación la invalida, se reintenta de forma acotada, se reduce dentro de mínimos del perfil o se omite. No se redimensiona una estructura aceptada sin volver a validarla.

Mercados usan agrupaciones de puestos con pasillos; industria usa parcelas de servicio y tamaños apropiados de talleres/almacenes medievales. Ambos comparten red y validación. La vegetación se coloca después, con densidad propia y huella aproximada del símbolo de árbol, evitando agua, estructuras y circulación; no necesita acceso vial.

### 9. Resolve water crossings by route need and bridge geometry

Se buscan cruces cuando una guía principal o una conexión funcional entre componentes necesita pasar de una ribera a otra. Los candidatos tienen dos apoyos terrestres, luz dentro del máximo del perfil, un solo tramo continuo de agua y aproximaciones con longitud y ángulo válidos. Se penaliza cada puente para reutilizar uno existente antes de abrir otro cercano.

El tramo sobre agua es una arista de puente del mismo grafo. La polilínea de carretera continúa sobre él y se conserva metadata `RoadBridge` en las aristas y se dibuja el puente; las calles locales usan sus accesos, no generan cruces particulares. El cauce queda intacto. Si falla el cruce, se intenta un desvío terrestre dentro del ámbito permitido y, si tampoco existe, se informa la separación.

Un marcador `bridge` ya presente puede orientar la búsqueda cercana cuando su posición sea viable. Los marcadores existentes se conservan; este change no añade herramientas de puertas, torres o murallas ni atribuye esas funciones al generador. La decisión de puente es independiente del orden carretera/río; el orden sigue teniendo significado para usos de zonas superpuestas.

### 10. Keep reproducibility and explicit work limits

La semilla de proyecto y las identidades de origen alimentan subsemillas por componente espacial y etapa. Se eliminan índices del array del boceto de las claves aleatorias. La prioridad de zonas sigue siendo una relación semántica de pintado, no una fuente de aleatoriedad.

Las operaciones se resuelven en orden estable y los ids visuales se derivan de origen y claves espaciales. Un elemento lejano que no modifica cobertura, destinos conectados o campos locales no cambia una manzana existente. Si una nueva vía sí cambia la red compartida, el cambio de distribución es legítimo; no se promete estabilidad absoluta ante una restricción nueva.

Los presupuestos usan contadores deterministas para celdas de búsqueda, candidatos de vía y candidatos de colocación. Escalan con superficie y demanda hasta un límite global de cálculo. Cada límite alcanzado se registra; no equivale a un techo silencioso de edificios por zona. La ejecución acepta geometría válida por etapas y conserva esa validez al detenerse. No se usa tiempo de reloj como criterio aleatorio de terminación.

La primera entrega no añade un worker ni un motor de caché persistente. Si las mediciones focales demuestran que la ejecución acotada bloquea de forma inaceptable el editor, se optimiza el índice y la resolución antes de cambiar la arquitectura de ejecución.

### 11. Present intentions, outcomes and limitations through the editor

El estado añade opciones residenciales editables, jerarquía de carretera activa, semilla de proyecto, vista boceto/mapa y resumen derivado. Se mantiene Signals y la actualización inmutable del objeto seleccionado. La carretera nueva usa `main` por defecto; las importadas conservan su tipo.

La acción de generación pasa una instantánea del boceto, dimensiones y semilla a la fachada y reemplaza objetos/resumen juntos. Al editar una entrada se identifica el resultado anterior como pendiente de regenerar. La vista generada oculta las guías, y activar una herramienta de dibujo devuelve al boceto. El inspector usa términos de mapa: densidad, habitantes estimados, área sin acceso y demanda que no cabe; no expone algoritmos ni nodos del grafo.

El renderizador ordena agua, circulación/puentes, estructuras y vegetación y dibuja uniones continuas a partir de extremos canónicos. Las vías se proyectan en los tipos visuales existentes con anchos coherentes. La continuidad de color/opacidad en encuentros no reemplaza las comprobaciones de conectividad del motor.

### 12. Version only the persisted inputs that change

`MapProject.version` pasa de 2 a 3 al exportar y agrega `generationSeed`. Se conserva `generatedMap` con su red canónica y objetos, sin reintroducir arrays planos de carreteras. `ZoneSketch` agrega el bloque opcional de opciones residenciales. Se mantienen ids, dimensiones, metadatos y arrays existentes. Las nuevas opciones deben sobrevivir a la normalización de zonas en `ExportImportService`, que actualmente reconstruye el objeto con una selección fija de campos.

La lectura acepta versiones 1, 2 y 3; la migración vigente de salida plana v1 a GeneratedMap sigue invalidando la salida incompatible y lo comunica. Los resultados canónicos v2 se conservan si su geometría no requiere normalización. Versión 1 sin opciones se interpreta como densidad vigente y morfología automática; la semilla faltante se deriva del id de proyecto. Esas opciones no invalidan por sí mismas `generatedMap`. La conversión de pinceladas y corrección de coordenadas conservan sus reglas actuales de invalidación. Opciones numéricas no finitas, targets negativos/fraccionarios, modo habitantes sin target, modos desconocidos y versiones no soportadas rechazan el archivo antes de reemplazar estado.

El resumen no se persiste: un mapa recién importado conserva sus objetos visuales pero sólo muestra métricas del nuevo motor después de regenerar. Las operaciones internas no necesitan un segundo archivo de grafo o parcelas. La reproducibilidad prometida es para la misma versión del motor, no entre el motor anterior y el reconstruido.

### Algorithm references and adaptation

Estas fuentes fundamentan decisiones, no definen contratos de TownDraw. Se adoptan principios y se implementan con las entradas y salidas de este proyecto.

| Fuente primaria                                                                                                                                                                                            | Principio que se adopta                                                          | Adaptación o límite                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [Parish y Müller, 2001](https://people.eecs.berkeley.edu/~sequin/CS285/PAPERS/Parish_Muller01.pdf) y [explicación de Sean Barrett](https://nothings.org/gamedev/l_systems.html)                            | Objetivos globales y restricciones locales en generación incremental             | Cola de prioridad explícita, sin un lenguaje L-system                                                 |
| [Chen et al., 2008](https://www.peterwonka.net/Publications/pdfs/2008.SG.Chen.InteractiveProceduralStreetModeling.pdf)                                                                                     | Campos de orientación editables para modelar calles                              | Guías aproximadas del usuario; cada curva propuesta se normaliza en la red                            |
| [ProbableTrain MapGenerator](https://github.com/ProbableTrain/MapGenerator/blob/master/docs/algorithmoverview.md)                                                                                          | Campos, integración de calles, intersecciones y polígonos en TypeScript          | La topología se conserva desde cada inserción, evitando depender de arreglarla después de simplificar |
| [Watabou TownGeneratorOS](https://github.com/watabou/TownGeneratorOS)                                                                                                                                      | Separación entre partición urbana, topología, rutas y geometría de barrios       | La fuente pública corresponde a una versión histórica; no acredita el algoritmo del producto actual   |
| [Fantasy Town Generator](https://docs.fantasytowngenerator.com/createSettlement/algorithm/)                                                                                                                | Demanda lógica antes de ubicar contenido; red, lotes y distribución por distrito | Se usa demanda aproximada de espacio, sin personas, relaciones ni empleo simulados                    |
| [CityEngine: crecimiento vial](https://doc.arcgis.com/en/cityengine/latest/help/help-grow-a-street.htm) y [parcelación](https://doc.arcgis.com/en/cityengine/latest/help/help-layers-block-parameters.htm) | Jerarquía, ajuste de encuentros, manzanas y parcelas con frente                  | Perfiles medievales locales, no importación de un motor 3D                                            |
| [Emilien et al., 2012, página de los autores](https://perso.liris.cnrs.fr/apeytavi/website/publication/hal-00694525/)                                                                                      | Crecimiento de aldeas por atracción entre asentamiento, caminos y parcelas       | Apoya el modo abierto; el análisis consultó el resumen de autores, no una lectura íntegra del PDF     |
| [Galin et al., 2010](https://perso.liris.cnrs.fr/egalin/Articles/2010-roads.pdf)                                                                                                                           | Búsqueda de rutas con costes físicos y geométricos                               | Terreno 2D con agua y curvatura; no se agrega elevación                                               |
| [Azgaar: routes-generator](https://github.com/Azgaar/Fantasy-Map-Generator/blob/master/src/generators/routes-generator.ts)                                                                                 | Destinos dispersos, costes y reutilización de conexiones                         | Útil para acceso principal; su escala regional no sustituye las calles urbanas                        |
| [Houdini Labs Road Generator](https://www.sidefx.com/docs/houdini/nodes/sop/labs--road_generator)                                                                                                          | Separación entre curvas y superficies de cruces                                  | Se adopta la separación geométrica; no se añade Houdini como dependencia                              |

WFC modular y los modelos de calles aprendidos fueron considerados en el análisis previo. No proporcionan directamente el control de demanda, acceso y fidelidad a estas intenciones que exige la entrega. Su uso posterior para apariencia no es una tarea de este change.

### Final parameters and implementation evidence

Los perfiles utilizan edificios de 14–18 por 18–23 unidades en ciudad y 14–18 por 20–27 en aldea; puestos de 11–14 por 9–12 y talleres de 24–30 por 26–34. Frentes mínimos: ciudad 24, aldea 32, mercado 18, industria 42. La profundidad del lote es la altura elegida más 8; los extremos de frente dejan libre semiancho vial más 5 para respetar cruces. Calles/pasillos/talleres usan separaciones 70/42/94; aldea 102. Los anchos son principal 10, secundaria 7, sendero 4, calle 7, aldea/pasillo 5, servicio 7. Los árboles validan un símbolo de radio 9.

Un puente admite río de ancho nominal hasta 64, luz total hasta 90, aproximación terrestre mínima 16 y seno de ángulo de cruce al menos 0.65. Si hay uno cercano (desvío total menor de 140), la búsqueda intenta reutilizarlo. El constructor conserva sus extremos canónicos; simplificar sucede antes de insertar o sobre corredores validados.

Para U unidades solicitadas y S superficie útil agregada, el límite vial es min(1600, max(64, ceil(S/4000 + U/2))); colocación min(30000, max(256, ceil(U*40))); búsqueda min(50000, max(512, ceil(width*height/32))). Overrides de test permiten agotar cada presupuesto sin usar reloj. Son límites globales de cálculo con aviso, sin caps de habitantes/edificios por intención.

La regresión nueva de settlement-generation comprueba ciudad de lado 700 con más de 150 edificios, morfologías con demanda idéntica y ciclos urbanos, huellas completas, concavidad, franja estrecha, componentes, agua ancha, margen competidor, usos mixtos, puente compartido, estabilidad espacial y presupuesto parcial. La interfaz valida edición, modos excluyentes, métricas pendientes y generación mediante gestos reales. Las capturas y omisiones finales se registran en la evidencia de entrega del checklist.

## Risks / Trade-offs

- **La envolvente orientativa puede alejar el resultado del dibujo** → margen local explícito, prioridad de usos, medición de distancia a intención y fixtures de componentes separados.
- **La reserva vial inicial puede sobreestimar capacidad** → revisar parcelas accesibles en pasadas limitadas y distinguir objetivo de cumplimiento real.
- **La estimación de habitantes puede interpretarse como simulación** → etiquetarla como orientativa, documentar la convención y mantener una sola entrada de demanda activa.
- **Concavidades y tolerancias pueden producir residuos o encuentros inválidos** → operaciones booleanas normalizadas, huellas completas y validación independiente antes de proyectar.
- **El crecimiento urbano puede parecer una retícula impuesta o ruido sin estructura** → campos guiados, variedad limitada y comparación visual entre aldea, ciudad y guías distintas.
- **Cambiar topología puede propagar cambios a barrios vecinos** → subsemillas espaciales y estabilidad condicionada a que no cambien restricciones compartidas.
- **La dependencia geométrica puede aumentar el bundle** → uso directo de las operaciones necesarias y build de producción con los presupuestos existentes; no añadir paquetes para duplicar capacidades.
- **Un presupuesto de trabajo puede dejar demanda sin resolver** → avisar el motivo, conservar geometría válida y medir casos grandes que superen claramente el límite anterior.
- **El runner de tests no inicia en el entorno actual** → validar su arranque antes de consumir evidencia de tests durante apply; no atribuir un fallo de infraestructura al algoritmo ni afirmar tests aprobados.

## Migration Plan

1. Implementar modelos/opciones y lectura v1/v2/v3 antes de conectar el motor nuevo al editor. Mantener intactos los proyectos de entrada y fixtures existentes.
2. Construir y validar terreno, red y parcelas como partes del núcleo nuevo; conectarlas a la fachada cuando sus contratos estén cubiertos. No dejar dos generadores seleccionables como producto final.
3. Integrar controles, resumen y renderizado, conservando los tipos no viarios y la red canónica existentes y las herramientas existentes.
4. Exportar en versión 3 con semilla y opciones. Importar versión 1 con defaults estables, sin escritura destructiva de archivos originales.
5. La primera regeneración de un proyecto antiguo adopta el comportamiento nuevo de forma explícita. Los resultados antiguos conservados se pueden visualizar, pero no se prometen sus mismas calles después de regenerar.

Si la implementación requiere corrección o retirada, se hace mediante cambios de código autorizados en el mismo trabajo; esta planificación no autoriza reset, descartes, restauraciones destructivas ni publicación. No hay despliegue externo dentro del alcance.
