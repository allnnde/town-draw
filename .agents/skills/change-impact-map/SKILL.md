---
name: change-impact-map
description: Decide una vez riesgo, roles y validaciones antes de implementación o QA no trivial. No reinicia el preflight al publicar trabajo ya validado.
---

# Impacto y responsabilidades

Único owner de riesgo, roles, 3A, gates y omisiones. Consumir la solicitud y correcciones, `AGENTS.md`, evidencia acotada y change cuando corresponda. Reutilizar la decisión mientras alcance y riesgos se mantengan; `task-delivery` coordina la ejecución.

1. Identificar resultado autorizado, aceptación y operación equivalente existente. Separar decisiones del usuario de propuestas propias. Clasificar el trabajo solicitado, sin elevar riesgo por complejidad introducida por el agente. Una prohibición o decisión material sin resolver detiene sólo la acción dependiente. Si aún falta esa decisión para iniciar un bloque, obtener sólo el contexto necesario para formularla; no asignar sus roles ni ejecutar gates de implementación todavía. Clasificar por separado los bloques ya ejecutables: una petición nueva pendiente no reinicia la entrega o publicación independiente que ya está autorizada.
2. Clasificar por el riesgo material más alto con [los criterios del repositorio](references/risk.md). Ni cantidad de archivos, capas, uso de herramientas ni lectura de un perfil justifican por sí solos un nivel o una auditoría. La propagación editorial de una regla acordada se evalúa por su efecto; reformar autoridad, routing, roles o permisos en varios repositorios es High.
3. Seleccionar responsabilidades:
   - **Low:** principal implementa y valida; sin agente obligatorio.
   - **Medium:** principal puede implementar. `dev` sólo para un bloque concreto delegable; `architect` cuando una decisión estructural necesite independencia; `qa` cuando la regresión lo necesite. Usar una skill no exige crear un agente.
   - **High:** 3A con `architect`, `dev` y `qa`, con bloques y evidencia concretos. Un Medium requiere 3A sólo si la evidencia revela riesgos equivalentes a High.
4. Asignar un único owner del veredicto estructural: `architect` seleccionado o principal mediante `architecture-guard` cuando aplique. `validation-runbook` consume ese veredicto y decide los comandos adecuados para los gates funcionales seleccionados, sin repetir la revisión estructural.
5. Declarar brevemente riesgo y evidencia, ownership, aceptación/gates y omisiones materiales con su riesgo residual. No crear informes ceremoniales para tareas rutinarias. Para gobernanza, activar `agent-governance`; para contratos o entornos, la skill especializada local sólo si esa responsabilidad está afectada.

Si un rol requerido no puede ejecutarse, corregir el fallo concreto con una capacidad disponible que conserve su responsabilidad y permisos. No rebajar el riesgo ni presentar revisión propia como revisión independiente. Continuar sólo el trabajo autorizado que no dependa del gate faltante y mantener ese cierre pendiente hasta obtener la evidencia requerida.

Handoff mediante `task-delivery`: incluir criterio original del usuario y propuestas separadas, archivos/diff y evidencia suficiente. Los delegados no delegan ni modifican Git, publicación o lifecycle OpenSpec. No reiniciar el preflight desde un rol.
