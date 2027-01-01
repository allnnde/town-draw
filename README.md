# TownDraw

Editor local de mapas de fantasía medieval con Angular 21 y PixiJS 8.

## Crear un mapa

1. En **Boceto**, dibuja ríos, orientaciones de carretera y zonas de residencia, mercado, bosque o talleres. Las zonas indican dónde quieres cada uso; los trazos y sus bordes son orientativos. El motor organiza la circulación y las estructuras dentro del espacio disponible.
2. Al activar **Carretera**, elige Principal, Secundaria o Sendero antes de dibujar. Los trazos nuevos son principales por defecto. También puedes cambiar la jerarquía de un trazo seleccionado.
3. Usa **Seleccionar** para editar una zona en el inspector. Las zonas residenciales tienen un único modo de demanda activo:
   - **Densidad**: valor de 0 a 1 que solicita ocupación residencial según el área. Los habitantes son una estimación de capacidad.
   - **Habitantes aproximados**: objetivo entero igual o mayor que cero. Su relación con el área determina la presión de ocupación; el motor no simula personas ni vida urbana.
4. Elige organización **Automática**, **Aldea** o **Ciudad**. La organización cambia la forma del asentamiento y conserva la demanda. Mercado, bosque y talleres usan sólo densidad.
5. Pulsa **Generar mapa**. La vista **Mapa** muestra el resultado sin las guías del boceto. El inspector muestra ocupación, viviendas, habitantes solicitados y atendidos, y avisos de espacio, acceso o límite de cálculo.

Cambiar el modo de demanda parte de una demanda equivalente. Si el objetivo de habitantes supera lo representable por densidad, el editor avisa de la reducción. Editar el boceto o la semilla marca el resultado anterior como pendiente de regeneración y oculta sus métricas. Volver a una herramienta activa la vista editable **Boceto**.

La **semilla** permite repetir una generación con las mismas entradas y versión del motor. El boceto se conserva separado del resultado generado.

## Guardar y recuperar proyectos

**Exportar JSON** descarga un proyecto local de formato v3 con dimensiones, boceto, demanda, organización, semilla y resultado visual/red vial. El resumen de capacidad se recalcula al generar y no se guarda como otra fuente de datos.

**Importar JSON** reemplaza el proyecto completo y limpia la selección. Se aceptan archivos v1 y v2: las zonas residenciales anteriores conservan su densidad y reciben modo Densidad, organización Automática y una semilla estable derivada de la identidad del proyecto. Las jerarquías de carreteras importadas se conservan.

Añadir esos valores por defecto conserva un resultado guardado compatible. Los resultados recuperados quedan visibles y pendientes de regeneración para recalcular las métricas que no se guardan. Si las pinceladas antiguas requieren normalización, los contornos se ajustan al mapa o la red guardada es incompatible, el resultado se vacía y se muestra un aviso para regenerar. Regenerar un archivo anterior aplica el motor actual y puede reorganizar sus calles y edificios. Un archivo con versión o ajustes inválidos se rechaza sin sustituir el proyecto abierto.

## Desarrollo

Instalar dependencias y arrancar el editor:

```bash
npm install
npm start
```

Abrir `http://localhost:4200/`.

Build de producción:

```bash
npm run build
```

Tests:

```bash
npm test -- --watch=false
```

El repositorio usa npm y conserva `package-lock.json`.
