# Bootstrap Git del primer apply

Leer sólo al iniciar implementación de un change OpenSpec. El principal ejecuta Git. La gobernanza directa y `status`, `view`, `validate`, `explore`, `sync` o `archive` sin implementación no disparan este flujo. Una solicitud directa de commit/publicación de un trabajo en curso usa su rama o PR existente, aunque el checkout esté en otra rama; sólo si el trabajo no tiene rama propia se considera la rama actual. Una rama nueva se crea únicamente al iniciar trabajo nuevo.

Una continuación exactamente en la rama exclusiva `feature/<change-id>` preparada para ese change la reutiliza, conservando sus cambios locales, sin repetir bootstrap.

En cualquier otro caso, antes del primer apply o de ejecutar por primera vez tareas del change:

1. Registrar estado y diff iniciales, incluidos staging y archivos untracked; exigir HEAD no detached y verificar `origin/main`. `main` es la rama de integración del workflow de TownDraw; no inferirla de un `origin/HEAD` histórico.
2. Actualizar sus refs, cambiar a `main` o crear su tracking local desde `origin/main` si falta. Ejecutar `git pull --ff-only origin main`.
3. Verificar que `main` y `origin/main` apuntan al mismo commit y que la base no contiene commits locales exclusivos.
4. Comprobar que `feature/<change-id>` no existe local ni remotamente y crearla desde esa `main` actualizada.
5. Durante todo el recorrido arrastrar íntegramente los cambios tracked y untracked, incluidos los artefactos OpenSpec; comprobar su conservación al terminar. No exigir worktree limpio ni hacer commits para limpiarlo.

La presencia de cambios locales no bloquea ni requiere confirmación. Detenerse ante un conflicto real que impida conservarlos, divergencia, commits locales en `main`, desalineación con `origin/main`, base no verificable, rama existente fuera de una continuación válida o fallo concreto de Git. Pedir dirección sobre ese problema, sin resolver arbitrariamente trabajo ajeno.

No forzar el flujo con stash, reset, rebase, force, clean, borrar o reutilizar ramas, commits de preservación, push, clones, copias ni worktrees. La autorización de implementar no autoriza esos mecanismos.
