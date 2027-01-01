# Proposal

## Why

TownDraw genera calles y objetos por zona sin un modelo urbano compartido: aparecen cruces sin resolver, corredores duplicados, edificios sin acceso y una cantidad de contenido limitada por constantes ajenas al espacio disponible. El usuario quiere transformar un boceto orientativo en aldeas y ciudades medievales coherentes, con ocupación y densidad relacionadas con la población y la superficie.

## What Changes

- Reconstruir el flujo de generación completo, junto con los modelos internos, controles de edición, renderizado y persistencia que necesite ese flujo. La autorización permite sustituir partes del proyecto; el diseño utiliza la aplicación Angular/Pixi existente como soporte.
- **BREAKING, comportamiento al regenerar:** las zonas y carreteras del boceto expresan intención de ubicación, uso y orientación. El motor puede suavizar límites, adaptar recorridos y reorganizar el contenido; el boceto original sigue siendo editable y no se modifica al generar.
- Sustituir esqueletos independientes por una red compartida con jerarquía, nodos de intersección, conexiones válidas y tratamiento geométrico de agua y puentes.
- Organizar núcleos compactos mediante calles, manzanas y parcelas, y aldeas mediante crecimiento y parcelas con frente a caminos. Conservar bosques, mercados y zonas industriales, con accesos compatibles con esa red.
- Relacionar habitantes orientativos, demanda de espacio, superficie útil y ocupación. Ofrecer densidad como control predeterminado y población objetivo como alternativa; una sola entrada gobierna cada zona residencial. No simular personas ni actividad cotidiana.
- Sustituir los límites fijos de edificios y ramas por capacidad espacial y presupuestos de cálculo explícitos. Una demanda imposible produce un resultado válido y un aviso de capacidad insuficiente.
- **BREAKING, comportamiento al regenerar:** resolver cruces entre agua y carreteras por geometría y necesidad de conexión, independientemente del orden en que se dibujaron. Conservar la prioridad de pintado entre tipos de zona superpuestos.
- Mantener importación de proyectos existentes y los tipos visuales generados; versionar las opciones nuevas y conservar el resultado guardado cuando la normalización geométrica vigente no obligue a invalidarlo.

### Scope and non-goals

El alcance es el flujo local boceto → mapa medieval generado de `D:\Repositorios\town-draw`. Incluye ajustes funcionales de herramientas/inspector, motor, dibujo y JSON necesarios para expresar y conservar la intención del usuario. No incluye simulación de habitantes, tráfico, economía, evolución histórica, murallas, edificios emblemáticos nuevos, generación regional, 3D, servicios remotos, despliegue ni cambios de gobernanza o CI.

### Authorized decisions and planning choices

El usuario confirmó reconstrucción amplia, población como habitantes y ocupación con prioridad en densidad, boceto orientativo y cobertura de aldeas y ciudades medievales. Este diseño propone dos modos de demanda, adaptación limitada alrededor del boceto, selección automática o explícita de morfología y compatibilidad JSON. Son decisiones de diseño de esta propuesta, todavía sujetas a revisión del artefacto; no son autorización para implementar.

### Acceptance criteria

- El mapa conserva la intención espacial de las zonas y la orientación de las carreteras, admitiendo ajustes locales que produzcan geometría construible.
- Cada cruce terrestre tiene una unión topológica válida; no quedan carreteras superpuestas como duplicados ni calles flotantes dentro de un mismo componente accesible.
- Cada estructura tiene una huella válida y acceso a la circulación apropiada. Ninguna invade agua, otra estructura o un corredor de circulación.
- En condiciones comparables y factibles, más población sobre la misma superficie aumenta la demanda y ocupación; la misma población sobre menos superficie aumenta la densidad. No existe el techo fijo de 38 edificios por zona.
- Se distinguen aldeas abiertas y ciudades compactas; mercados, industria y bosques conservan su función dentro del conjunto.
- Entradas y semilla iguales producen el mismo resultado. Los proyectos anteriores siguen importándose; generar no modifica el boceto.

## Capabilities

### New Capabilities

Ninguna. Las capacidades existentes poseen este comportamiento.

### Modified Capabilities

- `basic-map-generation`: interpretación del boceto, demanda y capacidad, morfologías, red compartida, parcelas/acceso, geometría de cruces y proyección visual determinista.
- `semantic-map-editor`: dibujo de intenciones y controles de población/densidad, morfología y jerarquía vial; presentación del resultado y sus limitaciones.
- `project-json-storage`: persistencia versionada de las opciones de generación y migración compatible de proyectos anteriores.

## Impact

- `src/app/generation/`: reemplazo del núcleo de `MapGeneratorService` por etapas de planificación y geometría; actualización de pruebas y fixtures de regresión.
- `src/app/map-model/`: opciones semánticas y contratos internos necesarios para demanda, red, parcelas y resultado. Se reutiliza `GeneratedMap` con la red canónica y los tipos no viarios de la base vigente.
- `src/app/editor/` y `src/app/tools/`: estado, inspector y gestos necesarios para configurar y visualizar intenciones y resultados.
- `src/app/rendering/`: representación de vías conectadas y estructuras adaptadas al trazado.
- `src/app/storage/`: versión nueva y lectura compatible de datos actuales. La red canónica permanece en GeneratedMap; las parcelas son derivadas y no se persisten como una segunda fuente de verdad.
- Las operaciones geométricas pueden justificar una dependencia local especializada; su elección y necesidad se concretan en el diseño. Se conservan Angular standalone, Signals, PixiJS y npm.
- Los changes previos `replace-zone-stamps-with-polygons` e `improve-zone-shapes-and-district-roads` permanecen intactos. Sus contratos de circulación por ramas y confinamiento al contorno quedan reemplazados, para regeneraciones futuras, por este diseño; su compatibilidad geométrica sigue siendo necesaria.
