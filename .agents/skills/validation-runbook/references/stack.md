# Validación TownDraw

Usar npm y los comandos realmente disponibles del proyecto. Dependencias: `npm install`; desarrollo: `npm start` en `http://localhost:4200/`.

- Código, templates o arquitectura: `npm run build`, con los budgets de producción de `angular.json`. No subir budgets sólo para aprobar un cambio.
- Tests afectados o regresión que los necesite: `npm test -- --watch=false`; para selección focal disponible en el builder, `npm test -- --watch=false --include=<patrón>`. Conservar `vitest.config.ts` y su corrección de rutas Windows.
- Formato cuando cambie contenido mantenido manualmente: `npx --no-install prettier --check <archivos-afectados>`. No reformatear recursos generados de OpenSpec.
- Gobernanza exclusiva: `python .agents/skills/agent-governance/scripts/check.py --repo .` con Python 3.11+, diff/coherencia/referencias y discovery cuando esté afectado. Sin build/tests del producto ni creación o cierre de changes OpenSpec.

No hay scripts de lint, `check:architecture`, `test:architecture` ni framework E2E configurado. Consumir el veredicto de `architecture-guard`; no ejecutar ni reportar comandos inexistentes.

Para interacción Pixi comprobar en navegador sólo los flujos afectados: herramienta, trazo/zona, selección/borrado, preview, generación y lifecycle. Para import/export comprobar round-trip local y reemplazo mediante `EditorStateService.replaceProject`. Para generación contrastar geometría/datos y separación del boceto, usando las fixtures actuales cuando correspondan. Una suite de servicios o un build no acreditan comportamiento visual.

Un cambio del checker de gobernanza necesita casos positivos y negativos; copiar el checker sin modificarlo sólo requiere ejecutarlo sobre el repo. No activar el workflow de itch.io como prueba: publicación/despliegue requiere autorización específica.
