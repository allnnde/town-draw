---
name: architecture-guard
description: Revisa autorización, simplicidad y límites estructurales del cambio contra la policy local. Emite un único veredicto reutilizable cuando existe impacto estructural.
---

# Revisión estructural

Owner asignado por `change-impact-map`; no selecciona roles ni repite el preflight. Consumir solicitud y correcciones originales, alcance, diff relevante y [reglas del stack](references/stack.md). La policy es `AGENTS.md`.

Primero comprobar procedencia: cada comportamiento, tipo, método, contrato, colección, dependencia o estructura agregada debe servir a un resultado autorizado. Un spec, test o revisión creados por agentes no prueban autorización. Comparar con la operación equivalente existente; indicar la diferencia funcional concreta que exige apartarse de ella. Una recomendación de robustez o completitud fuera de scope no es un bloqueo de aceptación.

Después revisar responsabilidades, contratos y simplicidad en el diff. Comprobar que una corrección conserva resultados previos no cancelados, incluyendo selección y cardinalidad. Para consumidores externos usar evidencia de la versión/entorno identificado; un diseño o mock no acredita integración.

Bloquear una contradicción real con el pedido o una invariante aplicable. Proponer el ajuste mínimo dentro del alcance, sin autorizar una ampliación propia. No convertir un caso hipotético de inexistencia, concurrencia o infraestructura en un requisito adicional.

Entregar `aprobado` o `bloqueado`, alcance/evidencia consumida, hallazgos concretos por regla y severidad, ajuste mínimo y riesgo residual. No ejecutar otra suite funcional ni volver a inspeccionar evidencia suficiente que no cambió. QA consume el veredicto; no lo duplica.
