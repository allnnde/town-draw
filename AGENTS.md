# AGENTS.md

## Autoridad y alcance

La solicitud del usuario y sus correcciones prevalecen sobre esta policy; las skills ejecutan procedimientos subordinados a ella. Los specs de producto documentan el contrato dentro de esa autoridad. Specs históricos de gobernanza, memoria, README e informes aportan contexto, no autorización ni gates paralelos.

- Trabajar sólo en repositorios y superficies incluidos en el pedido. El contexto de otros repositorios no autoriza editarlos ni depender de sus rutas/scripts. Este proyecto es la aplicación Angular CLI existente `town-draw`; no recrearla.
- Resolver autónomamente decisiones locales reversibles respaldadas por evidencia y patrones vigentes. Consultar sólo una decisión material faltante de alcance, comportamiento, contrato, datos, seguridad, arquitectura o entorno; no reabrir decisiones expresas ni pedir datos comprobables en el código disponible. Detener únicamente el trabajo dependiente y continuar el independiente. La autorización previa persiste entre fases.
- Acotar análisis, propuestas e implementación al resultado pedido y sus correcciones vigentes. Antes de recomendar una acción o archivo, identificar qué requisito satisface o qué dependencia necesaria impide cumplirlo sin ese cambio. Si no existe esa relación, omitir la propuesta. Reutilizar flujos, contratos y formas de datos equivalentes; una forma nueva necesita una diferencia funcional concreta. Un spec, test o veredicto de agentes no crea autorización. Hallazgos adyacentes no amplían scope.
- Preservar todos los cambios tracked y untracked, propios o previos, incluidos artefactos OpenSpec y configuración local. Su presencia no bloquea ni exige confirmar. No retirar, revertir, ocultar ni excluir trabajo ajeno para limpiar o reducir el diff.
- No crear clones, copias, checkouts, worktrees ni ubicaciones de recuperación/preservación sin autorización explícita de origen, destino y propósito. No usar stash, reset, rebase, force, clean ni descartes para forzar un flujo.
- El único cambio de rama implícito en una orden de apply es el bootstrap de `task-delivery`; fuera de él requiere autorización específica. Una corrección o continuación usa la rama y PR existentes del mismo trabajo. La rama de integración de TownDraw es `main`.
- Sin commit/push salvo pedido. Incluir todo el worktree versionable autorizado salvo exclusión explícita o riesgo real de secretos o generados prohibidos; resolver ese riesgo antes de publicar. PR lista para revisión salvo pedido de draft.
- Sin deploys, mutaciones externas, cambios de secretos ni acciones destructivas sin autorización explícita de operación y destino. No exponer secretos, credenciales ni datos sensibles en código, logs, capturas o commits.

## Flujo y owners

Usar [task-delivery](.agents/skills/task-delivery/SKILL.md) al implementar, retomar, corregir o publicar. Posee continuación, bootstrap Git y publicación; un pedido de PR sobre trabajo que `dev` ya dio por terminado entra directamente por [publicación](.agents/skills/task-delivery/references/publish.md), consumiendo la evidencia y los pendientes informados. No copiar sus procedimientos en planes, perfiles o specs.

[change-impact-map](.agents/skills/change-impact-map/SKILL.md) decide una vez riesgo, roles y gates antes de implementación o QA no trivial. `architecture-guard` emite el único veredicto estructural; `validation-runbook` posee funcionamiento/regresión; `agent-governance`, policy, skills, perfiles, permisos y discovery. Las skills especializadas se consumen sólo por la responsabilidad afectada. Usar una skill no obliga a crear un subagente.

Agentes canónicos: `architect`, `dev`, `qa` en `.codex/agents/`. El principal posee coordinación, Git/publicación y lifecycle OpenSpec; los delegados no delegan ni los modifican. Los perfiles heredan modelo/esfuerzo. No reiniciar desde un rol un preflight o revisión suficientes.

OpenSpec documenta todo cambio de código del producto, incluidos fixes, refactors y cambios pequeños, independientemente del riesgo o la delegación. Reglas, instrucciones, documentación y gobernanza se corrigen directamente en sus owners, sin crear/actualizar/sincronizar/archivar specs ni bootstrap de change. Analizar o proponer solamente no autoriza código; proponer e implementar expresamente permite continuar ambos workflows sin pedir de nuevo esa autorización. Un pedido explícito sin OpenSpec prevalece.

Skills completas en `.agents/skills/`, perfiles en `.codex/agents/`, rutas internas relativas y autónomas. Sin `.codex/skills`, aliases legacy, symlinks/junctions ni dependencia runtime de otro checkout. Los seis recursos `openspec-*` con `metadata.generatedBy` y `.openspec-target` pertenecen a OpenSpec: regenerar sólo con `openspec update` usando su runtime compatible; no editar manualmente ni mantener consumers de plataformas retiradas.

## Contexto y comandos del repositorio

- Angular 21 standalone, TypeScript estricto, PixiJS 8 y Tailwind 4. `src/main.ts` llama a `bootstrapApplication(App, appConfig)`; no existe `AppModule`.
- El root `src/app/app.ts` importa `EditorPageComponent`; `src/app/app.html` renderiza el editor. `src/app/app.routes.ts` contiene actualmente rutas vacías. `src/app/app.spec.ts` comprueba la shell del editor.
- Los estilos globales están en `src/styles.css`; Tailwind se importa con `@import 'tailwindcss';` y PostCSS se configura en `.postcssrc.json`.
- Usar sólo npm: `packageManager` es `npm@11.11.0` y `package-lock.json` está versionado. Dependencias: `npm install`; PixiJS ya está declarado en `package.json`.
- Desarrollo: `npm start` en `http://localhost:4200/`. Build de producción: `npm run build`; presupuesto inicial de `500kB` warning y `1MB` error, estilos por componente de `4kB` warning y `8kB` error.
- Tests: `npm test -- --watch=false`, builder Angular con Vitest y `vitest.config.ts`. `tsconfig.spec.json` aporta los globals de Vitest.
- No hay scripts de lint ni checker automatizado de arquitectura. Formato: `npx --no-install prettier --check <archivos-afectados>`; `.prettierrc` usa single quotes, `printWidth: 100` y parser Angular para HTML.
- `.github/workflows/itchio-release.yml` valida, versiona y publica en itch.io al fusionar en `main` o por ejecución manual. Cambiar el flujo o ejecutarlo requiere alcance y autorización correspondientes.

## Arquitectura y contratos de TownDraw

- Mantener Angular standalone con `imports` explícitos y Signals en el estado. No agregar NgModules, bibliotecas de estado ni reestructuras sin necesidad funcional autorizada. TypeScript conserva `strict`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `isolatedModules` y Angular `strictTemplates`.
- El editor es semántico: las herramientas crean objetos editables, no pintura de píxeles. `sketchObjects` y `generatedObjects` permanecen separados; generar el mapa no modifica el boceto.
- UI y estado en `src/app/editor/`; modelos semánticos en `src/app/map-model/`; interacción en `src/app/tools/`; generación en `src/app/generation/`; dibujo Pixi en `src/app/rendering/`; JSON local en `src/app/storage/`.
- `EditorStateService` posee Signals de herramienta, selección, boceto, objetos generados y dimensiones. `PixiViewportComponent` posee el lifecycle Pixi, las capas `sketchLayer`, `generatedLayer`, `uiLayer` y eventos de puntero; delega comportamiento a `ToolDispatcherService`. `SketchRendererService` y `GeneratedMapRendererService` poseen el dibujo de sus objetos.
- Las herramientas iniciales son `select`, `river`, `road`, `zone-village`, `zone-market`, `zone-forest` y `erase`. El contrato vigente `EditorTool` también incluye `zone-industrial`; conservar las herramientas existentes y sus datos sin ampliar su alcance por esta policy.
- Boceto: ríos con puntos y ancho, caminos con puntos y tipo, zonas con geometría/tipo/densidad y marcadores con posición/tipo. Conservar la compatibilidad vigente entre polígonos y `brushStamps` al leer proyectos existentes; una migración de geometría pertenece a su cambio de producto.
- Conservar los tipos generados vigentes de ríos, caminos, árboles, edificios, puestos de mercado, estructuras industriales, caminos internos y puentes según `generated-object.model.ts`.
- Import/export JSON usa `Blob`, `URL.createObjectURL` y file input estándar; reemplazar estado mediante `EditorStateService.replaceProject`. Mantener el contrato `MapProject`, sus dimensiones, versión, boceto y objetos generados salvo pedido explícito.

## MCP y operaciones externas

El MCP de Angular CLI se configura localmente en `.codex/config.toml` y `.vscode/mcp.json`. Consumir el runtime instalado del proyecto; consultas read-only por defecto. No incorporar endpoints, cuentas ni scripts AWS/Grafana de e-learning. itch.io y GitHub conservan sus owners y autorización específica para operaciones externas.
