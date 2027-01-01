# Riesgo TownDraw

- Low: documentación/gobernanza local o cambio reversible sin comportamiento, contratos, datos, seguridad ni boundary arquitectónico.
- Medium: comportamiento/UI localizados, interacción de herramientas, generación dentro de contratos vigentes, tooling/checker ejecutable o configuración funcional sin condición High.
- High: ruptura de `MapProject` o pérdida de compatibilidad de proyectos guardados, mezcla o mutación destructiva de boceto/generación, migración arquitectónica transversal con efectos materiales, seguridad material, mutación externa/productiva o irreversibilidad. Reforma semántica de gobernanza multi-repo: High.

Todo cambio de código del producto requiere OpenSpec conforme a `AGENTS.md`, independientemente de esta clasificación. Código/templates/arquitectura requieren build; tests y comprobación funcional se eligen por la regresión afectada. Interacción Pixi requiere evidencia en navegador cuando la aceptación depende de punteros, selección, capas o lifecycle; un test de servicio no acredita la interfaz.

Cambios exclusivos de gobernanza consumen `agent-governance`, sin build/tests del producto. No inventar scripts de lint o arquitectura inexistentes; `architecture-guard` aporta revisión estructural. Modificar el checker de gobernanza requiere comprobar casos positivos y negativos.
