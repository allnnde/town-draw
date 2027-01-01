# Arquitectura TownDraw

Aplicar las invariantes de `AGENTS.md` y los contratos actuales del editor. Angular 21 standalone, TypeScript estricto, Signals, templates externos, Tailwind 4 y PixiJS 8.

- UI, lifecycle Pixi y estado viven en `src/app/editor/`; datos semánticos en `src/app/map-model/`; herramientas en `src/app/tools/`; generación en `src/app/generation/`; dibujo en `src/app/rendering/`; import/export en `src/app/storage/`.
- Mantener estado semántico separado del dibujo. `EditorStateService` posee el estado; el viewport delega interacción a `ToolDispatcherService`; los renderers dibujan las capas. No duplicar esas responsabilidades en componentes o herramientas.
- Generar objetos no modifica el boceto. Conservar separación entre boceto, preview, generación y selección, además de la limpieza del lifecycle Pixi al desmontar el viewport.
- Respetar los contratos `EditorTool`, `SketchObject`, `GeneratedMapObject` y `MapProject`, incluida la compatibilidad con geometrías existentes. Verificar selección/cardinalidad y datos exportados antes de introducir un modelo o wrapper nuevo.
- Mantener componentes standalone con imports explícitos y rutas de imports existentes. No introducir NgModules, aliases, barrels o dependencias sólo para una reestructura editorial.
- Justificar abstracciones por utilidad actual demostrable y ubicar por responsabilidad. No trasladar contratos HTTP, migración React, reglas .NET o infraestructura AWS de los repositorios de referencia.

Esta revisión emite el único veredicto estructural; TownDraw no tiene un checker automatizado de arquitectura. Build/tests no sustituyen el juicio semántico ni acreditan el resultado visual de Pixi.
