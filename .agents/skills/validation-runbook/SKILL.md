---
name: validation-runbook
description: Ejecuta validación funcional y regresión proporcional al cambio, con evidencia observable. Reutiliza gates vigentes y el veredicto estructural existente.
---

# Validación y aceptación

Consumir el preflight existente, solicitud y correcciones, diff, aceptación autorizada y veredicto estructural cuando aplique. No crear otra matriz de riesgo ni repetir arquitectura. Los comandos y límites técnicos están en [validación del stack](references/stack.md); leerlos sólo para ejecutar gates afectados.

1. Contrastar los criterios con el pedido original. Un test de comportamiento inventado por el agente no demuestra que ese comportamiento esté autorizado. Verificar el resultado pedido, los flujos afectados y la conservación de resultados previos no cancelados; no promover mejoras adyacentes a bloqueos de QA.
2. Reutilizar evidencia identificable mientras sus insumos relevantes sigan vigentes. Ejecutar sólo validaciones necesarias por cambios, fallos o aceptación pendiente. Para cambios de reglas exclusivos no correr build/tests del producto; usar `agent-governance` según la profundidad real.
3. Probar comportamiento observable y regresión focal con herramientas existentes. No agregar dependencias, presets, infraestructura o frameworks sólo para facilitar una prueba. No escribir tests triviales que copien la implementación ni cubrir hipótesis fuera de scope para justificar código extra.
4. Separar resultados de sintaxis, build, tests, ejecución funcional, integración con la versión destino y despliegue. Un build o HTTP 200 no verifica interfaz ni comportamiento. Para contratos, identificar versión/entorno de la evidencia; si cambió, revisar sólo el tramo relevante.
5. Un fallo requerido dentro del alcance bloquea el cierre correspondiente. Ante una validación no ejecutable, informar causa concreta y riesgo residual. Fallos preexistentes ajenos no bloquean ni autorizan su arreglo; continuar el trabajo independiente. No repetir rondas aprobadas sin un cambio o preocupación pendiente.

Entregar `aprobado` o `bloqueado`, comandos/resultados y evidencia vigente, fallos en scope separados de baseline ajeno, omisiones materiales y riesgo residual. El principal marca tareas y publica; QA puede producir artefactos de validación, sin editar fuentes/configuración ni lifecycle OpenSpec.
