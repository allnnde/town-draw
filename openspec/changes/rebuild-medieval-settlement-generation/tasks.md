# Tasks

Estas tareas implementan los tres deltas de `specs/` y las decisiones de `design.md`. Los checks marcados incluyen la evidencia de implementación descrita al final; los pendientes conservan su aceptación.

Al iniciar apply, consumir `task-delivery` y `change-impact-map` para continuación, riesgo, roles y validaciones. Reutilizar sus decisiones y los owners de arquitectura/QA; este checklist no duplica sus procedimientos. Conservar trabajo previo y los otros changes. Marcar una tarea completa sólo con su evidencia aplicable; los checks de OpenSpec no prueban funcionamiento del generador.

## 1. Contratos de entrada y proyectos compatibles

- [x] 1.1 Añadir opciones residenciales de demanda/morfología y semilla de proyecto a los modelos persistidos, junto con entrada/resultado de generación separados de los tipos visuales. Verificar compilación estricta y que los tipos no viarios y la red canónica generada y herramientas existentes conservan sus contratos compatibles.
- [x] 1.2 Implementar lectura v1/v2/v3, defaults de densidad/automático y semilla estable, y exportación v3 en `ExportImportService` y estado. Verificar con pruebas focales de round trip, proyectos de polígonos y pinceladas anteriores, conservación de opciones al normalizar y preservación de resultados cuando sólo se añaden defaults.
- [x] 1.3 Validar settings y versiones antes de reemplazar estado. Verificar con imports de targets negativos/fraccionarios, modos desconocidos y versiones no soportadas que el proyecto actual permanece intacto.
- [x] 1.4 Comprobar el arranque del runner focal que falló en el análisis. Verificar que se ejecutan tests reales; si se reproduce el timeout, identificar la causa y resolver la condición mínima necesaria o registrar el impedimento sin declarar checks aprobados.

## 2. Terreno e interpretación orientativa

- [x] 2.1 Incorporar `polygon-clipping` mediante npm y normalizar formas internas con componentes/huecos, corredores y tolerancia común. Verificar operaciones de unión/diferencia con polígonos cóncavos y huecos y comprobar el build con presupuestos vigentes.
- [x] 2.2 Implementar cobertura dominante, campos de preferencia y envolventes locales de adaptación, reutilizando lectura de polígonos y pinceladas. Verificar fixtures de usos superpuestos, márgenes competidores, componentes separados y bordes ruidosos, sin desplazar contenido a otra región ni borrar obstáculos.
- [x] 2.3 Normalizar guías viales y agua, calcular superficie útil y respetar dimensiones del mapa. Verificar guías ruidosas, cauces próximos a límites y zonas parcialmente bloqueadas mediante geometría completa, conservando una copia idéntica del boceto de entrada.

## 3. Núcleo topológico de circulación

- [x] 3.1 Implementar nodos/aristas canónicos, jerarquía, procedencia e índice espacial compartido. Verificar adyacencia y conectividad de casos con cruces en X/T y varios caminos que llegan a un mismo punto.
- [x] 3.2 Implementar inserción con división de cruces, ajuste de extremos, reutilización de tramos coincidentes y rechazo/reorientación de uniones inviables. Verificar extremos próximos, solapamientos parciales, caminos casi paralelos, ángulos agudos y tramos residuales sin aceptar cruces sólo por proximidad visual.
- [x] 3.3 Implementar simplificación que preserve cruces, accesos y extremos de puente. Verificar que rutas y relaciones de acceso permanecen conectadas antes y después de simplificar.

## 4. Demanda y capacidad residencial

- [x] 4.1 Implementar unidades residenciales, habitantes equivalentes, reserva vial inicial, presión por superficie y modos excluyentes. Verificar cero demanda, misma área con más habitantes y mismos habitantes con menos área, manteniendo separados objetivo y capacidad estimada.
- [x] 4.2 Implementar reparto por componentes, conversiones entre modos y revisiones acotadas de capacidad. Verificar componentes de tamaños distintos, un componente saturado, conversiones equivalentes y aviso cuando una conversión pierde demanda por falta de área o saturación.
- [x] 4.3 Implementar selección automática y perfiles explícitos aldea/ciudad sin cambiar la demanda. Verificar selección estable y que cambiar sólo morfología no inventa habitantes ni supera mínimos de parcela/huella.

## 5. Red principal y pasos de agua

- [x] 5.1 Derivar anclas y conectar guías/destinos con búsqueda de coste y reutilización de corredores. Verificar mapas con y sin carreteras dibujadas y varias zonas próximas que comparten un acceso continuo.
- [x] 5.2 Resolver candidatos de puente, apoyos terrestres y desvíos, con coste para reutilizar pasos. Verificar cruce válido, río demasiado ancho, puente próximo ya existente y orden carretera/río invertido con idéntica resolución geométrica.
- [x] 5.3 Identificar componentes que no se pueden conectar y conservar circulación local válida. Verificar un distrito aislado por agua y que ningún camino terrestre atraviesa el obstáculo fuera de un puente aceptado.

## 6. Parcelas, frentes y huellas

- [x] 6.1 Derivar suelo parcelable y manzanas/bordes abiertos restando corredores y obstáculos. Verificar regiones cóncavas, calles sin salida y componentes con huecos, preservando espacio residual sin exigir que todo se edifique.
- [x] 6.2 Implementar subdivisión orientada por frente y profundidad, conservando acceso en los hijos o dejando residuos sin construir. Verificar frentes subdivididos, manzanas profundas con retornos y residuos que producirían una parcela interior y propuestas de acceso que deben volver a la red compartida.
- [x] 6.3 Colocar tipologías rectangulares rotadas después de elegir dimensión y frente; validar huella completa y acceso. Verificar centros válidos con esquinas inválidas y aristas que cruzan una concavidad aunque sus esquinas estén permitidas, además de colisiones con otras estructuras y vías.

## 7. Crecimiento de aldeas y ciudades medievales

- [x] 7.1 Implementar crecimiento urbano incremental con campo de orientación, cola de candidatos y restricciones locales. Verificar una ciudad guiada, sus retornos útiles, continuidad de barrios y mayor demanda atendida mediante organización compacta con parcelas accesibles.
- [x] 7.2 Implementar crecimiento de aldea por demanda no servida y frentes de caminos, con extensiones y parcelas abiertas. Verificar agrupaciones dispersas, huecos entre grupos y acceso sin imponer manzanas cerradas.
- [x] 7.3 Integrar los dos perfiles y revisiones de capacidad en un mismo mapa. Verificar aldea y ciudad vecinas, una zona estrecha y una zona de gran superficie con más de 38 edificios válidos, sin esqueletos duplicados por zona.
- [x] 7.4 Calibrar dimensiones, márgenes, variación y umbrales iniciales con fixtures reproducibles. Verificar capturas comparables de baja/alta ocupación y guías distintas; registrar en este diseño los parámetros finalmente utilizados y evidencia de legibilidad y fidelidad espacial.

## 8. Actividades y vegetación

- [x] 8.1 Integrar puestos y pasillos de mercado con la red compartida y validación de huellas. Verificar circulación accesible entre puestos y conexión a un barrio vecino sin duplicar el corredor común.
- [x] 8.2 Integrar estructuras industriales de perfil medieval con parcelas y accesos de servicio. Verificar tamaños, acceso y separación en una zona próxima a residencia y agua.
- [x] 8.3 Generar vegetación tras resolver circulación y estructuras, usando su densidad y huella del símbolo. Verificar usos superpuestos y ausencia de árboles sobre agua, estructuras o corredores; no atribuir habitantes a estos tres usos.

## 9. Fachada, resumen y reproducibilidad

- [x] 9.1 Conectar las etapas al `MapGeneratorService` y producir objetos visuales/resumen juntos. Verificar boceto inmutable, reemplazo del resultado anterior, correspondencia entre geometría validada y objetos proyectados y capacidad cumplida calculada únicamente sobre estructuras aceptadas.
- [x] 9.2 Sustituir aleatoriedad por índice y caps por zona por subsemillas espaciales y presupuestos deterministas de trabajo. Verificar igualdad de ejecuciones, round trip, inserción lejana que no cambie restricciones y resultados válidos con aviso al agotar un presupuesto reducido de prueba.
- [x] 9.3 Actualizar regresiones del motor y retirar sus rutas antiguas que ya no participan en el contrato. Verificar tests de separación mediante huellas/topología, sin el atajo de omitir todo par cruzado, y confirmar que la fachada sólo ejecuta el motor nuevo.

## 10. Editor y representación del resultado

- [x] 10.1 Implementar actualización inmutable de intenciones, controles de demanda/morfología en inspector y jerarquía vial antes/después de dibujar. Verificar edición y generación desde UI, inputs inválidos y que una carretera nueva es principal mientras las importadas conservan su jerarquía.
- [x] 10.2 Incorporar vistas boceto/mapa, resumen por intención e indicación de resultado pendiente al editar. Verificar generación, vuelta a dibujo, selección, borrado, limpiar e importación sin presentar métricas antiguas como cumplimiento de inputs nuevos.
- [x] 10.3 Actualizar renderizado de capas, uniones viales y puentes sin cambiar los tipos visuales persistidos. Verificar capturas de X/T, cambios de ancho, acceso a puente y estructuras de frente, y renderizado de objetos antiguos sin campos opcionales.
- [x] 10.4 Documentar en el README el boceto orientativo, modos de demanda, morfologías y efecto de regenerar archivos anteriores. Verificar que las acciones y términos documentados coinciden con los controles implementados.

## 11. Integración y evidencia final

- [x] 11.1 Ejecutar los checks acordados por `change-impact-map`/`validation-runbook`, incluida regresión pertinente del editor, almacenamiento y geometría, build de producción y formato de archivos afectados. Verificar evidencia actual y distinguir cualquier limitación del entorno de un resultado aprobado.
- [x] 11.2 Validar de extremo a extremo los fixtures de concavidad, franja estrecha, componentes separados, zonas adyacentes, población/área, puentes y gran ciudad. Verificar cero huellas inválidas, acceso de todas las estructuras aceptadas, cruces resueltos, fidelidad espacial y avisos de demanda no satisfecha con capturas del resultado.
- [x] 11.3 Revisar trazabilidad entre deltas, decisiones y entrega real. Verificar que cada requisito tiene evidencia o un impedimento explícito y que ningún pendiente se marque completo sólo por compilar, crear archivos o pasar la validación OpenSpec.

## 12. Corrección de corredores coincidentes con coordenadas fraccionarias

Continuación del mismo change y rama por el error reportado el 18 de noviembre de 2026. Riesgo Medium: inserción geométrica localizada dentro de los contratos vigentes, sin migración, cambios de UI ni fronteras arquitectónicas nuevas. Se conserva el veredicto estructural previo para esas fronteras; el principal implementa y valida la corrección. La operación equivalente es `RoadNetworkBuilder.insertPolyline`, que ya debe integrar corredores comunes.

- [x] 12.1 Reproducir el error `Edges ... overlap` con el boceto exportado de Chrome (nueve objetos, semilla 2256282477) y aislar una regresión mínima de coordenadas fraccionarias en el constructor de red.
- [x] 12.2 Corregir la inserción para integrar el corredor común manteniendo nodos, extremos, jerarquía, geometría permitida y metadatos de puentes, sin omitir errores del validador ni descartar una vía válida como solución al solapamiento.
- [x] 12.3 Validar regresión de red/generación, geometría del proyecto original y regeneración en Chrome conservando el boceto, más build y formato de archivos afectados. Registrar evidencia actual y cualquier limitación concreta.

## Evidencia de implementación y validación

Preflight reutilizado: riesgo High, colaboración 3A. El único veredicto estructural de arquitectura es aprobado, incluyendo la revisión incremental de ramales cóncavos y continuidad del contorno de pincel. Se conserva Angular standalone, Signals, la red canónica de la base y los cambios previos del worktree.

| Tareas / contrato              | Evidencia verificable                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.\* · Entrada y JSON          | `generation.model.ts`, opciones residenciales y proyecto v3; 26 casos de almacenamiento cubren v1/v2/v3, defaults, pinceladas, validaciones y conservación del mapa canónico. El parser JSON real y regeneración idéntica están cubiertos también en `settlement-generation.spec.ts`.                                                                                                                      |
| 2.\* · Intención y terreno     | `SettlementTerrain` y `surface-geometry` resuelven geometría completa, prioridad de pintado, huecos, margen 12 y guías acotadas. Regresiones de ruido, concavidad, agua, componentes y margen competidor. El boceto permanece idéntico.                                                                                                                                                                    |
| 3._ y 5._ · Red y agua         | Constructor compartido con índice espacial, nodos canónicos, división X/T, ajuste validado, coincidencia y casi paralelismo; seis casos de builder y regresiones de validador. Guías/anclas, conexión distante, reutilización de puente y orden río/carretera idéntico.                                                                                                                                    |
| 4.\* · Demanda                 | Conversión basada en suelo útil descontando agua y usos dominantes, reserva inicial 20%, lote nominal 1200, q=5. Demanda cero, presión por superficie, saturación, reparto de componentes y perfiles independientes probados.                                                                                                                                                                              |
| 6._ y 7._ · Frentes y perfiles | Lotes derivados de frente subdividido; dimensión anterior a validación, huella rotada completa y acceso. Regresiones de ciudad >150 edificios, aldea/ciudad, ciclos, franja estrecha y L pintadas con radio real 56 y brazos 220/280/340/400. El caso 400 antes dejaba un brazo vacío; el crecimiento suplementario lo sirve. El caso 340 reveló y corrigió el cierre del contorno en empates de redondeo. |
| 8.\* · Actividades             | Mercados, talleres y vegetación comparten restricciones y circulación; geometría de usos mixtos, separaciones y bosque de densidad cero probados. Ninguno añade habitantes.                                                                                                                                                                                                                                |
| 9.\* · Resultado               | Fachada única, subsemillas espaciales y presupuestos de cálculo; identidad al regenerar, JSON round trip, intención lejana y resultado parcial válido probados. Se retiraron los planificadores independientes anteriores.                                                                                                                                                                                 |
| 10.1–10.2 · Editor             | Gestos reales Chrome: Principal por defecto, jerarquía editable, modos excluyentes, población negativa rechazada conservando estado, Boceto/Mapa, selección/borrado, limpiar y ocultación de métricas al editar. Estado importado conserva salida y requiere recalcular resumen, cubierto por tests de estado/página.                                                                                      |
| 10.3 · Representación          | Capturas reales `qa-crossing-widths.jpg`, `qa-bridge-water-first.jpg`, `qa-bridge-road-first.jpg` comprueban uniones y accesos; ambos órdenes de puente tienen recorte idéntico. Renderer prueba centrolinea canónica y puente; defaults visuales de objetos antiguos se conservan.                                                                                                                        |
| 10.4 · Uso documentado         | README describe controles existentes, demanda visual, habitantes orientativos, regeneración y compatibilidad JSON. Parámetros finales se registran en design.md.                                                                                                                                                                                                                                           |

Suite oficial final sobre fuentes congeladas, posterior al ajuste del aviso de presupuesto: `npm test -- --watch=false`, **121/121**, 19 archivos, 17.81 s, exit 0 (2026-10-07 20:49:51 UTC). No se modificó configuración del runner. El timeout histórico de arranque no se reprodujo; no se atribuye una causa sin evidencia.

Build final: `npm run build`, exit 0, inicial **344.01 kB**, transferencia estimada 93.26 kB, 4.897 s (2026-10-07 20:50:44 UTC). Presupuestos vigentes aprobados; tres avisos CommonJS de dependencias Pixi y polygon-clipping, sin errores de compilación. Formato: `npx --no-install prettier --check` sobre los 51 archivos afectados existentes, todos aprobados. `git diff --check` y validación OpenSpec estricta aprobados.

Calibración visual final con gestos reales, semilla 37 y densidad 1:

| Fixture / captura                                                                                       | Resultado                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L interior · `qa-concave-interior-sketch-final.jpg`, `qa-concave-interior-map-final.jpg`                | Gesto mundo (600,150) → (260,150) → (260,550), pincel radio 56, 96 vértices. Calles y viviendas en ambos brazos, 51 edificios, 295 solicitados / 255 atendidos, área útil 89317, ocupación 19%, 8 unidades pendientes.                          |
| Ciudad amplia · `qa-city-large-postfix-final.jpg`                                                       | 368 edificios, 1840 solicitados / 1840 atendidos, área útil 552338, ocupación 22%, sin demanda pendiente. Regeneración del mismo boceto/semilla con recorte idéntico SHA256 `e92a67c78aea5be077d9a2e77fe92371585e0150b3bae5b3e723c86245b220ca`. |
| Aldea de baja demanda · `qa-village-drawn.jpg`                                                          | Densidad 0.2, 8 viviendas, 40/40 habitantes orientativos y ocupación 5%; huecos abiertos conservados.                                                                                                                                           |
| Demanda saturada · `qa-demand-overflow.jpg`                                                             | 4000 solicitados / 190 atendidos, 38 viviendas y 762 unidades pendientes; el resumen conserva objetivo y distingue carencia de capacidad.                                                                                                       |
| Puente y jerarquías · `qa-crossing-widths.jpg`, `qa-bridge-water-first.jpg`, `qa-bridge-road-first.jpg` | Cruces y transiciones de ancho continuos; un puente con accesos en ambos órdenes de trazado, con recorte idéntico.                                                                                                                              |

La regresión de presupuesto ahora exige el aviso de límite de cálculo y prohíbe atribuir la demanda pendiente sólo a falta de espacio cuando la ejecución se agota. Los fixtures automatizados comprueban huellas completas frente a agua, límites, corredores y otras estructuras, accesibilidad y topología; las capturas complementan esa evidencia sin sustituirla.

Evidencia UI y capturas en `.angular/cache/21.2.10/town-draw/qa/`; el reporte de QA detalla comandos, métricas y límites. Las capturas de concavidad previas al gesto interior corresponden a un brazo fuera del mapa y se retiraron como evidencia de un defecto. Las regresiones interiores del motor son independientes de ese falso positivo.

Limitación de entorno aceptada: el selector nativo de Importar JSON no se ejecutó porque la extensión Chrome requiere permiso de acceso a archivos locales. Los contratos de parser, importación, estado y round trip están probados; esto no acredita el picker nativo. Exportar inició una descarga real y recibió todos sus bytes, pero no se observó la finalización del guardado nativo. No se cambiaron permisos del navegador.

Cierre: arquitectura y QA funcional aprobados, con las omisiones nativas anteriores explícitas. Los tres deltas corresponden a la entrega y a la evidencia por tarea; no se introdujeron gates ni capacidades desde specs históricos. Implementación local en `feature/rebuild-medieval-settlement-generation` sobre `main` 8575db2; sin commit, push, PR ni despliegue. No se modificaron configuración de tests, strictness, budgets de build ni workflow de publicación.

### Seguimiento del error de solapamiento · 18 de noviembre de 2026

El proyecto exportado desde Chrome contenía nueve objetos y semilla 2256282477. La regresión completa reprodujo exactamente los IDs y el error informado. Una instrumentación temporal, retirada antes del cierre, mostró dos aristas idénticas entre (75.593,414.417) y (74.238,450.333), con los mismos nodos de origen/destino. La comparación previa a la canonicalización no detectaba la coincidencia que producía el redondeo al dividir la vía existente.

La corrección en `insertPolyline` resuelve primero los nodos compartidos y compara las posiciones que realmente almacenará la arista. Reutiliza el tramo común y mantiene sus prolongaciones; no silencia el validador ni elimina carreteras como reparación. La prueba mínima falló en ambos sentidos antes de la corrección y pasa después, comprobando conectividad y longitud total. La fixture `overlapping-corridors-regression.fixture.ts` conserva exclusivamente las entradas del generador del proyecto original. Su prueba verifica además las huellas completas y la inmutabilidad del boceto.

Validación actual: `npm test -- --watch=false`, **124/124**, 19 archivos, exit 0, 22.04 s; `npm run build`, exit 0, inicial **344.06 kB**, 6.961 s y presupuestos vigentes aprobados. Persisten los tres avisos CommonJS conocidos. El primer intento focal del runner Angular falló al arrancar forks sin ejecutar tests; la reproducción se obtuvo con Vitest threads y la suite oficial posterior pasó sin modificar configuración ni variables de entorno.

En Chrome se exportó el JSON, se importó de nuevo por el selector nativo y se recuperaron los nueve objetos y la semilla original. La importación aplicó su normalización de zonas vigente y mostró su aviso; el archivo exportado original permanece intacto. La comprobación final de generación en pantalla quedó interrumpida por la pulsación física Escape del usuario. Se detuvo Computer Use y la tarea 12.3 conserva ese pendiente; no se afirma generación visual verificada. No se hicieron commits ni operaciones externas.

### Cierre de 12.3 · 1 de enero de 2027

En Chrome 159 sin interfaz, con el build de itch.io, se cargaron las entradas de la fixture en formato v3 mediante el control de archivo. Tras normalizar la geometría, dos generaciones con vuelta a Boceto entre ambas conservaron los nueve objetos y la semilla 2256282477. El JSON del mapa y las capturas del lienzo coincidieron. Se obtuvieron 139 tramos, dos puentes, 61 viviendas, 30 puestos y nueve talleres. Hay capacidad para 305 de los 495 habitantes solicitados. El inspector informa de dos trazos con tramos inviables y áreas sin conexión exterior. El aviso que pedía regenerar después de importar ahora desaparece únicamente al generar con éxito.

Un segundo boceto mostró que el rechazo de cruces agudos también interrumpía curvas suaves en un extremo compartido. Las dos pruebas de la carretera con puente fallaron antes de corregirlo. La inserción conserva la continuación cuando los tramos salen del extremo en sentidos opuestos y sigue rechazando bifurcaciones agudas. El caso original reveló además un falso portal. El crecimiento sólo marca una entrada cuando la vía añadida alcanza un nodo compartido con una carretera del boceto. El validador permanece activo. El ejemplo de diez objetos con semilla 37 conserva el puente y el camino entre la ciudad y la aldea, con 94 viviendas, 15 puestos, cinco talleres y 269 árboles.

Revisión estructural incremental y QA aprobadas. Con Node 22.23.2 y tres workers, `npm test -- --watch=false` pasó 126 pruebas en 19 archivos en 19,54 s. Las dos pruebas que validan todos los pares de huellas de los proyectos grandes superaron cinco segundos al ejecutar Chrome y build simultáneamente. Su tiempo máximo individual es ahora de 20 segundos, con las mismas comprobaciones y sin cambios globales. En la ejecución final tardaron 4,392 s y 3,888 s. `npm run build -- --base-href ./` generó 344,35 kB iniciales dentro de presupuesto, con los tres avisos CommonJS ya documentados. Prettier aprobó los 51 archivos revisados.
