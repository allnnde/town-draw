---
name: agent-governance
description: Audita o modifica policy, skills, agentes, routing, permisos y discovery. Verifica alineación explícita entre repositorios y evalúa comportamiento cuando cambia el flujo operativo.
---

# Gobernanza de agentes

Aplicar directamente en sus owners, sin OpenSpec. Una corrección puntual necesita diff, coherencia y referencias afectadas; no dispara una evaluación integral. Usar una herramienta existente no implica auditar su configuración.

## Owners

- `AGENTS.md`: autoridad e invariantes locales.
- `task-delivery`: coordinación, continuación, bootstrap y publicación.
- `change-impact-map`: riesgo, roles y gates; `architecture-guard`: único veredicto estructural; `validation-runbook`: funcionamiento/regresión.
- `.agents/skills/`: skills y recursos; `.codex/agents/`: perfiles; `.codex/config.toml` y scripts internos: configuración/MCP.
- Recursos con `metadata.generatedBy` y `.openspec-target`: generador OpenSpec; regenerar con `openspec update`, sin edición manual.

## Procedimiento proporcional

Inventariar sólo owners, consumers, permisos y referencias afectados. Contrastar condición, obligación, límite y resultado con la solicitud. Eliminar workflows paralelos y duplicación operativa; preservar las invariantes válidas de cada stack. Mantener un core común autónomo en cada repo y diferencias técnicas en sus referencias locales, sin enlaces ni dependencia runtime de otro checkout.

Comprobar frontmatter, TOML, referencias y discovery en un proceso nuevo. Distinguir permisos declarados de los efectivos. Verificar MCP sólo si está afectado y sin obtener secretos como evidencia. Perfiles breves: responsabilidad, ownership y retorno; modelo/esfuerzo se heredan salvo decisión explícita.

Para estructura local ejecutar `python .agents/skills/agent-governance/scripts/check.py --repo .` con Python 3.11+. Para alineación pasar `--repo <ruta>` una vez por cada repositorio expresamente incluido; el checker es read-only y no descubre hermanos. Compara core/perfiles, comprueba referencias y marcadores generados; permite diferencias en las reglas técnicas locales. No prueba semántica, sandbox efectivo ni buen desempeño del modelo. Al modificar el checker comprobar también casos negativos en fixtures sintéticos.

Una reforma semántica del flujo requiere escenarios representativos derivados de fallos reales: dar a una ejecución independiente sólo pedido y artefactos iniciales, sin respuestas esperadas ni historial del diagnóstico. Comprobar archivos/resultados y traza de herramientas, incluyendo continuación, detención y publicación con evidencia vigente. Mantener fixtures/evaluación fuera del producto si no son infraestructura pedida. Casos guiados, sintaxis o hashes no sustituyen esta prueba.

Si se mide mejora, comparar misma tarea, superficie, modelo, esfuerzo y condiciones; separar tokens cacheados, contexto y tiempo de herramientas. Menos caracteres no acredita menos retrabajo ni una reducción de minutos. Informar límites y métricas no disponibles; una métrica opcional no bloquea una corrección válida.

El principal conserva Git/publicación/lifecycle. No ampliar scope, permisos, configuración global ni credenciales sin autorización específica. No recrear plataformas retiradas ni aliases legacy. Entregar owners/cambios, verificaciones y evidencia comparable, diferencias locales justificadas y riesgos residuales.
