---
name: task-delivery
description: Coordina la entrega autorizada de una tarea, desde su alcance hasta su validación o publicación. Usar al implementar, retomar, corregir o publicar trabajo; una publicación terminada entra directamente por publish.
---

# Entrega de tareas

Procedimiento del principal. La policy estable está en `AGENTS.md`; esta skill no añade autoridad ni otra matriz de riesgo. Leer sólo la entrada que corresponde al pedido actual.

## Entrada

- **Analizar o proponer:** investigar y responder primero la pregunta concreta. Antes de presentar cambios, alternativas o preguntas, aplicar el control de alcance de `AGENTS.md` a cada uno; no reservarlo para el diff de implementación. Las correcciones del usuario actualizan ese límite y retiran las propuestas propias incompatibles. No iniciar implementación por inferencia. Si el usuario también autorizó implementar, continuar con esa autorización cuando estén resueltas las decisiones necesarias.
- **Publicar trabajo terminado o corregir su publicación:** ir directamente a [publicación](references/publish.md) y reutilizar la rama/PR del mismo trabajo. Si `dev` ya lo dio por terminado, no reabrir diseño, implementación, QA, validaciones ni OpenSpec para reevaluarlo antes del PR; consumir el handoff y publicar con sus pendientes visibles.
- **Implementar, corregir o continuar:** seguir el flujo siguiente. Para reglas/documentación/gobernanza, aplicar directamente en sus owners; para todo cambio de código del producto, usar el workflow OpenSpec vigente conforme a `AGENTS.md`. No abrir un change sólo para registrar una corrección de policy.

## Implementación y continuación

1. Fijar brevemente el resultado pedido, las decisiones ya autorizadas, las superficies permitidas y qué resultado observable lo acepta. Identificar una operación equivalente existente antes de diseñar una forma nueva. Usar la conversación o el change existente; no crear un manifiesto, plan paralelo o archivo de estado de la tarea.
2. Para trabajo no trivial, consumir una vez `change-impact-map`; reutilizarlo mientras no cambien alcance o riesgo. Su owner decide roles y gates. Cargar sólo las skills especializadas necesarias por su responsabilidad real, no por palabras aisladas. Un error de comando propio no activa una auditoría de entorno.
3. Obtener instrucciones CLI para el workflow OpenSpec que corresponda. Antes del primer apply de código, aplicar [bootstrap Git](references/bootstrap.md). Un cambio de fase o una pausa de una skill generada no anula una autorización previa; consultar sólo la decisión material que aún falte y continuar el trabajo independiente.
4. Implementar con el contrato y flujo equivalente existentes. Antes de agregar un tipo, método, colección, repositorio, fallback o abstracción, comprobar qué diferencia funcional del pedido lo necesita. La coherencia con un spec, un test o una recomendación escritos por agentes no prueba autorización. Retirar la ampliación propia sin respaldo o consultar si resulta indispensable; preservar cambios previos del usuario.
5. Al recibir una corrección, conservar los resultados y restricciones anteriores que no hayan sido cancelados. Revisar selección, cardinalidad, datos devueltos y responsabilidades entre capas/consumidores afectados; resolver la corrección sin reconstruir por intuición el resto del pedido.
6. Contrastar el diff con el resultado autorizado antes de declararlo listo. Consumir un único veredicto estructural cuando aplique y la validación funcional requerida; no usar tests de comportamiento agregado por el agente para legitimar esa ampliación. Un hallazgo adyacente se informa y no se incorpora automáticamente.
7. Completar las tareas después de implementar y validar. Informar resultado, evidencia suficiente y limitaciones materiales. Distinguir implementación local, integración con la versión destino y despliegue efectivo; un build o HTTP 200 no acredita los tres.

El handoff incluye la solicitud original y sus correcciones relevantes, alcance y exclusiones, decisiones autorizadas y propuestas separadas, archivos de ownership, evidencia vigente y aceptación observable. Los agentes no están solos en el checkout: preservan cambios ajenos. No enviar únicamente el plan creado por el principal ni copiar todo el historial. Git, publicación y lifecycle OpenSpec permanecen en el principal.
