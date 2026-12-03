# Plan del proyecto — Buscador de Cables

Aplicación web para localizar y gestionar los cables de una planta industrial
(p. ej. una refinería o una central eléctrica). Cada cable (ej. `SH-50`) tiene su ficha con
ubicación (origen/destino), medidas, longitud, sección, color, estado de
instalación (enrollado / tendido), estado de conexión y el historial de quién
hizo qué y cuándo.

- Volumen estimado: ~5.000 cables (Postgres va sobrado; diseñado para escalar a 100k+).
- Usuarios con email + contraseña, sesiones, roles y recuperación de contraseña.
- Más adelante: modo sin conexión (PWA).

---

## Resumen de fases

| Fase | Nombre                        | Versión | Resultado principal                                   |
| ---- | ----------------------------- | ------- | ----------------------------------------------------- |
| 0    | Fundamentos del repositorio   | v0.1.0  | Monorepo, Docker local, lint, tests, CI funcionando   |
| 1    | Autenticación y usuarios      | v0.2.0  | Login, sesiones, roles, recuperación de contraseña    |
| 2    | Modelo de datos y ubicaciones | v0.3.0  | Esquema Prisma, árbol de ubicaciones, catálogos, seed |
| 3    | Carga y edición de cables     | v0.4.0  | Formularios de alta/edición con validación            |
| 4    | Buscador y ficha del cable    | v0.5.0  | Búsqueda tolerante + filtros + ficha completa         |
| 4.5  | CI, GitHub y Pull Requests    | v0.5.1  | Repo en GitHub, PRs a `dev` con CI, tema oscuro       |
| 5    | Estados y trazabilidad        | v0.6.0  | Tendido/enrollado, conectado, historial por usuario   |
| 6    | Diseño responsive y E2E       | v0.7.0  | Menú y vistas para móvil, E2E de las fases 1-5        |
| 7    | Datos reales del proyecto     | v0.8.0  | Cables, bandejas y estado cargados desde los PDFs     |
| 7.5  | Planos y trabajo en campo     | v0.8.1  | Plano con la bandeja marcada, timbrado, dónde está    |
| 8    | Importación masiva y panel    | —       | _Sustituida por la fase 14_                           |
| 9    | Modo sin conexión (PWA)       | —       | _Mejora futura_: consulta offline + cola de cambios   |
| 10   | Producción y endurecimiento   | v1.0.0  | Despliegue Vercel + Railway, seguridad, backups, docs |
| 11   | Conexionado                   | v1.1.0  | Hilos y bornas, hoja original, edición, equipos       |
| 12   | Roles y permisos              | v1.2.0  | Roles editables y permisos extra desde la web         |
| 13   | Uso en campo                  | v1.3.0  | Ficha con el plano primero, colores, buscador único   |
| 14   | Estado diario desde el Excel  | v1.4.0  | Excel del día, pendientes de revisar, panel           |
| 15   | Listados: imprimir y ordenar  | v1.5.0  | Elegir filas, PDF y copiar nombres, ordenar por más   |
| 16   | Guardados y roles             | v1.6.0  | Guardados con carpetas, roles uno al lado del otro    |
| 17   | Repaso de la interfaz, metros | v1.7.0  | Metros y bobinas, una Actividad, fichas y menú        |
| 18   | Bobinas                       | v1.10.0 | Buscador de bobinas: metros, tiradas y pendientes     |
| 19   | Dónde está cada equipo        | v1.11.0 | Sala y plano del equipo, planos con red marks         |

**Total: 21 fases (0 a 19, más la 4.5 añadida el 2026-11-11; la 11 y la 12, el 2026-11-16; de la
13 a la 15, el 2026-11-18; la 16 y la 17, el 2026-11-19; la 18 y la 19, el 2026-11-27).** El 2026-11-13 la fase 6 se
cerró con el diseño y los E2E; la carga de los datos reales del proyecto pasó a ser la fase 7 y
la importación masiva y el panel, la 8. Al terminar la fase 10 se publica la **v1.0.0**.

**Fases 8 y 9 aplazadas (2026-11-13):** la importación masiva con panel y el modo sin conexión
quedan pendientes como mejoras futuras del proyecto, fuera de la v1.0.0. Se pasa directamente a
la fase 10; sus casillas se conservan abajo para retomarlas cuando se decida.

Cada fase termina con todos los tests en verde en `dev`. Desde la fase 4.5, todo llega a `dev`
por Pull Request y con el CI en verde. Las versiones de la tabla son orientativas: lo que llega a
producción y su tag se decide en cada release (ver «Releases y tags» en `CONTRIBUTING.md`).

---

## Fase 0 — Fundamentos del repositorio (v0.1.0)

Objetivo: que cualquiera pueda clonar, ejecutar `pnpm dev` y tener todo funcionando.

- [x] Inicializar Git con ramas `main` y `dev`.
- [x] Monorepo con **pnpm workspaces** + **Turborepo**:
  - `apps/web` → Next.js (App Router, TypeScript estricto).
  - `packages/db` → Prisma (esquema, cliente, migraciones, seed).
  - `packages/shared` → esquemas Zod, tipos y utilidades compartidas.
  - `packages/config` → configuración compartida de ESLint, TypeScript y Prettier.
- [x] `docker-compose.yml` local: PostgreSQL 16 + Mailpit (correo de pruebas).
- [x] Tailwind CSS + shadcn/ui.
- [x] ESLint + Prettier + `tsc --noEmit`.
- [x] Vitest (unitarios/integración) y Playwright (E2E) con tests de ejemplo.
- [x] Husky + lint-staged + commitlint (Conventional Commits).
- [x] GitHub Actions: format → lint → typecheck → test → build en cada push/PR; el job de E2E solo en `dev` y `main` (ver "Política de E2E" en `CONTRIBUTING.md`).
- [x] `.env.example` documentado y validación de variables de entorno con Zod.
- [x] Página de estado con verificación de conexión a la base de datos y endpoint `/api/health`.

**Criterio de aceptación:** `pnpm install && docker compose up -d && pnpm dev` levanta la app;
`pnpm check` (lint + typecheck + tests) pasa en local y en CI. _(El workflow existe desde la
fase 0, pero nunca se ha ejecutado: se activa en la fase 4.5.)_

## Fase 1 — Autenticación y usuarios (v0.2.0)

- [x] **Better Auth** con email + contraseña (sin Google/Apple), adaptador Prisma.
- [x] Sesiones en base de datos (cookie httpOnly, segura, SameSite=Lax).
- [x] Páginas: login, logout, "olvidé mi contraseña", "restablecer contraseña".
- [x] Recuperación de contraseña por email con token de un solo uso y caducidad (1 h).
  - Local: Mailpit. Producción: Resend (u otro SMTP).
- [x] Verificación de email (obligatoria para entrar; enlace de 24 h, se reenvía al intentar entrar).
- [x] Roles: `ADMIN`, `SUPERVISOR`, `TECHNICIAN`, `VIEWER`.
- [x] Registro: cada usuario pide su cuenta con **su propio correo y contraseña**. _(Desde la
      revisión del 2026-11-13 no entra hasta que un administrador la aprueba.)_
      Entra como `VIEWER` (solo consulta) y un `ADMIN` le asigna el rol. El ADMIN también
      puede dar de alta usuarios desde el panel. _(Cambio de decisión del 2026-11-10: antes
      el plan decía "sin registro público".)_
- [x] Panel de administración de usuarios (crear, desactivar, cambiar rol).
- [x] Middleware de protección de rutas + comprobación de permisos en servidor.
- [x] Rate limiting en login y recuperación de contraseña.
- [x] Tests: unitarios de permisos y de integración del servicio de usuarios.
- [x] Tests E2E de registro, login, logout y recuperación de contraseña (escritos en la fase 6).

## Fase 2 — Modelo de datos y ubicaciones (v0.3.0)

- [x] Esquema Prisma completo (ver `docs/ARQUITECTURA.md`). Borrados con `RESTRICT`, historial
      inmutable con trigger e índice trigram sobre el código.
- [x] Ubicaciones jerárquicas: Planta → Área → Unidad (ej. "Reactor X") → Sitio (ej. "Sitio XZ").
- [x] CRUD de ubicaciones (árbol navegable en `/locations`): crear, renombrar (también el
      código), mover a otro padre del mismo nivel con todo su subárbol, y eliminar.
- [x] Catálogos administrables: tipos de cable, colores, fabricantes (`/catalogs`).
- [x] Seed con datos realistas (~5.000 cables de ejemplo) para desarrollo y rendimiento.
- [x] Tests de integración contra Postgres real (base de datos de test en Docker).

## Fase 3 — Carga y edición de cables (v0.4.0)

El "apartado donde cargar el cable".

- [x] Formulario de alta: código (único, ej. `SH-50`), tipo, color, sección (mm²),
      nº de conductores, diámetro exterior (mm), longitud (m), tensión nominal,
      fabricante, ubicación de origen y de destino, notas.
- [x] Normalización del código (`sh50`, `SH 50`, `sh-50` → `SH-50`).
- [x] Edición y baja lógica (soft delete, nunca se borra realmente). La baja la hace un
      `ADMIN` y exige motivo. Cada alta, edición y baja queda en el historial (`CableEvent`), y
      la edición usa `version` para avisar si otra persona guardó antes.
- [x] Validación compartida cliente/servidor con Zod.
- [x] Permisos: solo `TECHNICIAN`+ puede crear o editar.
- [x] Tests: validaciones, Server Actions, servicio contra Postgres y formulario.
- [x] Tests E2E de alta/edición (escritos en la fase 6).

## Fase 4 — Buscador y ficha del cable (v0.5.0)

- [x] Búsqueda por código tolerante a errores (`pg_trgm`): "sh50" encuentra "SH-50". Primero
      por subcadena (con y sin guiones); si no hay coincidencias, códigos parecidos ("shh50").
- [x] Filtros: ubicación (incluye sububicaciones), tipo, color, sección/grosor,
      rango de longitud, estado de instalación, estado de conexión, fabricante.
- [x] Filtros reflejados en la URL (compartibles, botón atrás funciona).
- [x] Paginación en servidor y ordenación (código en orden natural, longitud, sección, fecha).
- [x] Ficha del cable: todos los datos, ruta origen → destino, estado y último movimiento
      (más el historial legible).
- [x] Índices en base de datos; objetivo < 200 ms por búsqueda con 5.000+ cables (medido:
      3-25 ms en base de datos y 35-90 ms la página completa).
- [x] Diseño responsive (uso desde tablet/móvil en planta).
- [x] Tests: consultas de búsqueda, filtros, ficha y componentes.
- [x] Tests E2E de búsqueda → ficha (escritos en la fase 6).

## Fase 4.5 — CI, GitHub y Pull Requests (v0.5.1)

Fase añadida el 2026-11-11, antes de empezar la fase 5. Objetivo: que el código esté en GitHub
y que **nada llegue a `dev` sin un Pull Request con el CI en verde**. Los E2E no entran aquí:
empiezan en la fase 6.

### Decisiones (2026-11-11)

- Repositorio **público** en la cuenta de GitHub del responsable. Con cuenta gratuita, solo un
  repo público permite obligar a pasar el CI (protección de ramas) y trae gratis CodeQL, la
  revisión de dependencias y el bloqueo de secretos. El repo no contiene datos reales.
- Rama por defecto del repo: **`dev`** (cambiada a `main` al pasar a producción: ver
  `CONTRIBUTING.md`, «Ramas»). Entonces: los PR apuntan ahí sin tocar nada, y `main` va por
  detrás: está en la fase 1).
- Flujo: `feat/*`, `fix/*`, `chore/*` y `docs/*` → **PR a `dev`** → CI en verde → merge con
  **merge commit** (equivale a `--no-ff`) → se borra la rama. Detalle en `CONTRIBUTING.md`.
- `main` solo recibe `dev` cuando lo pide el responsable, por PR `dev` → `main`. Desde el
  2026-11-15 es producción (reglas actuales en `CONTRIBUTING.md`, «Releases y tags»).
- **Tema oscuro único** con acento azul; nunca fondos blancos. Paleta en
  `docs/ARQUITECTURA.md` → "Interfaz: tema oscuro".

### Orden de trabajo

1. Comprobaciones previas y primer push de `main` y `dev` (sin protección todavía).
2. `chore/ci-workflow`: arreglar y endurecer el CI principal. Es el primer PR: sirve para ver
   fallar y pasar el CI de verdad.
3. Protección de ramas. Va después del paso 2 porque GitHub solo deja marcar como obligatorio
   un check que ya se ha ejecutado alguna vez.
4. `chore/ci-security`: CodeQL, revisión de dependencias y Dependabot.
5. `feat/f4.5-dark-theme`: el tema oscuro, primer cambio de código por el flujo completo.

### 1 — Antes del primer push

- [x] Reescribir el historial antes de publicarlo (decisión del responsable): los 73 commits
      usan el correo noreply de GitHub en lugar del personal, y se quitan las menciones a una
      empresa real. Copia de seguridad previa en un `git bundle`.
- [x] Buscar secretos en el historial con `gitleaks`: ninguno en `dev` ni en `main`.
- [x] Crear el repo público, añadir el remoto `origin` y subir `main` y `dev`.
- [x] Ajustes del repo: rama por defecto `dev`; solo "merge commit" (squash y rebase
      desactivados); borrar la rama al mergear; alertas de Dependabot, secret scanning y push
      protection activados; token de Actions de solo lectura por defecto.

### 2 — CI principal (`.github/workflows/ci.yml`)

El workflow existía desde la fase 0 pero nunca se había ejecutado.

- [x] Primera ejecución y corrección. Falló como se esperaba: `pnpm/action-setup` recibía
      `version: 10` y el `package.json` declara `packageManager: pnpm@10.33.4`. Se quita
      `version` y la acción lee `packageManager`.
- [x] Disparadores: PR a `dev` y `main`, push a `dev` y `main`, y ejecución manual
      (`workflow_dispatch`). Sin `paths-ignore`: un check obligatorio que no llega a ejecutarse
      deja el PR bloqueado para siempre.
- [x] `permissions: contents: read` en el workflow (mínimo privilegio).
- [x] Job `check`: formato → migraciones → lint → typecheck → tests unitarios y de integración
      (Postgres 16 como servicio) → build.
- [x] Cobertura mínima como umbral de Vitest: `pnpm test` (y por tanto `pnpm check` y el CI)
      falla si baja. `packages/shared`: 80 % en todo (hoy 99 %). `server/`: 80 % en líneas,
      sentencias y funciones (hoy 90 %) y 75 % en ramas (hoy 79 %; objetivo, 80 %).
- [x] `pnpm db:check`: falla si `schema.prisma` no coincide con las migraciones (alguien cambió
      el esquema sin crear la migración). Probado con un campo sin migrar: sale con código 2.
- [x] Job `commitlint` sobre los commits del PR. El hook local se puede saltar con
      `--no-verify`; el CI no.
- [x] Caché de Turborepo y de `.next/cache` entre ejecuciones.
- [x] El job `e2e` solo se lanza a mano hasta la fase 6.
- [x] Plantilla de PR (`.github/pull_request_template.md`) con la Definición de Hecho.
- [x] Insignia del CI en el `README.md`.

### 3 — Protección de ramas (ruleset de GitHub)

- [x] Ruleset "Proteger dev y main" (activo desde el 2026-11-11): `dev` y `main` solo cambian
      por PR, con merge commit y con `check` y `commitlint` en verde. Sin force-push ni borrado,
      y sin excepciones (nadie puede saltárselo, tampoco el dueño del repo).
- [x] Sin aprobación obligatoria de otra persona: el equipo es de una persona y GitHub no deja
      aprobar tu propio PR, así que quedaría bloqueado.
- [x] Comprobado con la API de GitHub (`rules/branches/dev` y `main`): se aplican las cuatro
      reglas. El PR que documenta este bloque es el primero que pasa por ellas.
- [x] Añadir CodeQL y la revisión de dependencias a los checks obligatorios. Desde el PR #3, los
      checks obligatorios son `check`, `commitlint`, `codeql` y `dependency-review`.

### 4 — Seguridad (`chore/ci-security`)

- [x] CodeQL (JavaScript/TypeScript, `.github/workflows/codeql.yml`) en cada PR y push a
      `dev`/`main` y los lunes. Resultados en la pestaña Security del repo.
- [x] Revisión de dependencias en cada PR (`dependency-review.yml`): falla si el PR añade una
      dependencia con una vulnerabilidad alta o crítica conocida.
- [x] Dependabot (`.github/dependabot.yml`): los lunes, PRs contra `dev`. Revisa solo la raíz,
      donde están `pnpm-workspace.yaml` y el lockfile. Menores y parches de npm en un PR; las
      versiones mayores, un PR por dependencia para todo el monorepo (ESLint y sus piezas,
      juntos); las GitHub Actions en un solo PR. `@types/node` no sube de versión
      mayor: sigue a Node 24. Además, PRs automáticos de seguridad cuando hay parche.
- [x] Commitlint ignora los commits de Dependabot (sus notas de versión traen líneas de más de
      100 caracteres). Su cabecera ya sigue el formato: `chore(deps): …` y `ci(deps): …`.
- [x] Acciones de terceros fijadas por SHA, con la versión en un comentario. Dependabot propone
      los saltos de versión mayor (hay v6-v7 de casi todas) en PRs con su propio CI.
- [x] Alertas abiertas al subir el repo:
  - `minimatch` 10.2.6 (moderada, DoS): corregida con un override a la 11 en
    `pnpm-workspace.yaml`. Lint, typecheck y el CLI de shadcn funcionan.
  - `deepmerge` 4.3.1 (baja, prototype poisoning): sin versión corregida. Solo la usa el CLI de
    shadcn en desarrollo, nunca llega a la app. Queda abierta hasta que haya parche.

### 5 — Tema oscuro (`feat/f4.5-dark-theme`)

- [x] Sustituir los tokens de `apps/web/src/app/globals.css` por la paleta oscura de
      `docs/ARQUITECTURA.md`. Un único tema: sin modo claro ni selector, y con
      `color-scheme: dark` para que los controles nativos también salgan oscuros. `<html>` lleva
      siempre la clase `dark`, para que las variantes `dark:` de shadcn/ui se apliquen.
- [x] Tokens nuevos `success` y `warning` (más `destructive-foreground`), y variantes del `Badge`
      con esos colores, listas para los estados de la fase 5.
- [x] Quitar los colores fijos: `text-emerald-600` en `users-table.tsx` y `health-card.tsx`.
      El `Badge` usaba `text-white` y dos variables inexistentes (`--signal`, `--line`): los
      estados de la ficha se pintaban sin fondo.
- [x] Test (`app/theme.test.ts`) que falla con colores fijos de Tailwind, con variables CSS sin
      definir, si la paleta deja de ser oscura o si `<html>` pierde la clase `dark`. Comprobado
      contra el código anterior: detecta los cuatro problemas.
- [x] Páginas 404 y de error propias. Las de Next eran negro puro con texto blanco, fuera del
      tema. La de error no muestra el mensaje interno.
- [x] Puntos de color de los cables con borde visible: el negro desaparecía sobre el fondo.
- [x] Repaso en el navegador de login, inicio, buscador, ficha, formulario, ubicaciones,
      catálogos, usuarios y 404. A 375 px, ninguna página tiene fondos claros ni desplazamiento
      lateral (comprobado con un script que recorre los colores calculados).
- Los correos (HTML) quedan fuera: cada cliente de correo aplica sus propios colores.

**Fase 4.5 cerrada el 2026-11-11** (al mergear este bloque en `dev`).

**Criterio de aceptación:** el código está en GitHub; un PR a `dev` ejecuta el CI y no se puede
mergear si falla; `dev` y `main` rechazan el push directo; CodeQL, la revisión de dependencias y
Dependabot funcionan; la app se ve solo en oscuro, sin ningún fondo blanco.

## Fase 5 — Acciones de usuario y trazabilidad (v0.6.0)

**Objetivo principal del login:** que cada usuario registre lo que hace sobre un cable
(lo conectó, lo movió a otro sitio, lo tendió, lo retiró…) y que todos puedan ver quién
hizo cada cosa y cuándo.

### Cómo funciona

1. El usuario abre la ficha del cable (o lo selecciona en la tabla) y pulsa una **acción**.
2. Se abre un diálogo corto con los datos de esa acción (ej. "Mover": sitio destino) y una nota opcional.
3. El servidor, en **una sola transacción**:
   - valida sesión, rol y que la acción es válida para el estado actual;
   - actualiza el cable (estado, ubicación…);
   - crea un `CableEvent` **inmutable** con usuario, fecha/hora, acción, valores antes/después y nota;
   - actualiza las columnas resumen del cable (`lastAction`, `lastActionBy`, `lastActionAt`).
4. Los eventos **nunca se editan ni se borran**. Si alguien se equivoca, se registra una
   acción de **corrección** (`CORRECTION`) que deja constancia de ambos.

### Acciones disponibles

| Acción      | Efecto en el cable                                                    | Datos que pide         |
| ----------- | --------------------------------------------------------------------- | ---------------------- |
| Tender      | `installationStatus = LAID`                                           | nota                   |
| Enrollar    | `installationStatus = COILED`, `connectionStatus = DISCONNECTED`      | ubicación actual, nota |
| Conectar    | `connectionStatus` = `ORIGIN_ONLY` / `DESTINATION_ONLY` / `CONNECTED` | extremo(s), nota       |
| Desconectar | `connectionStatus` = `DISCONNECTED` (o un solo extremo)               | extremo(s), nota       |
| Mover       | cambia `currentLocation` (y/o origen/destino)                         | nuevo sitio, nota      |
| Retirar     | `installationStatus = RETIRED`, desconectado                          | motivo (obligatorio)   |
| Corrección  | revierte/ajusta un dato, referencia al evento corregido               | motivo (obligatorio)   |

Reglas de transición (ej.): no se puede conectar un cable en almacén ni retirado; para
retirar hay que desconectar antes (o la propia acción lo hace y lo registra).

### Visibilidad

- **Todos los usuarios autenticados ven todo**: cables, historial completo y quién hizo cada acción.
- Permisos para **ejecutar** acciones:
  - `VIEWER`: solo consulta.
  - `TECHNICIAN`: tender, enrollar, conectar, desconectar, mover.
  - `SUPERVISOR`: lo anterior + retirar + correcciones.
  - `ADMIN`: todo + gestión de usuarios y catálogos.

### En la tabla de cables (buscador)

- Columnas: **Último movimiento** (ej. "Conectado"), **Por** (ej. "Juan Pérez"), **Fecha**.
- Columnas opcionales: "Conectado por", "Tendido por", "Retirado por".
- Filtros: **por usuario** ("cables que conectó Juan"), **por acción**, **por rango de fechas**.

### En la ficha del cable

- Línea de tiempo del historial: "03/02/2026 10:42 — Juan Pérez movió el cable de _Sitio XZ_ a _Reactor X_. Nota: …".

### Tareas

> Ramas: la máquina de estados y el servicio entraron en `dev` en ramas propias. Desde el
> 2026-11-12 la regla es una sola rama por fase, así que todo lo que queda de la fase 5 va en
> `feat/f5-traceability`, que se mergea al terminar la fase.

- [x] Estado de instalación: `IN_STOCK` (en almacén), `COILED` (enrollado), `LAID` (tendido), `RETIRED` (retirado). _(En el esquema desde la fase 2.)_
- [x] Estado de conexión: `DISCONNECTED`, `ORIGIN_ONLY`, `DESTINATION_ONLY`, `CONNECTED`. _(En el esquema desde la fase 2.)_
- [x] Máquina de estados (`packages/shared/src/cable-actions.ts`, rama `feat/f5-state-machine`).
      Funciones puras, sin base de datos:
  - `applyCableAction` calcula el estado nuevo y los cambios `{ from, to }`, o un error en
    español.
  - `canRunCableAction` comprueba el permiso por rol.
  - `cableActionAvailability` dice qué botones ver y por qué están desactivados.
  - `cableActionSchema` (Zod) valida la entrada de los diálogos.

  Reglas acordadas el 2026-11-11:
  - Tender necesita origen y destino, y deja el cable sin ubicación física.
  - Enrollar desconecta el cable y pide dónde queda. Si ya está enrollado, se usa Mover.
  - Conectar solo un cable tendido, extremo a extremo o los dos a la vez. Desconectar quita el
    extremo que se indique.
  - Mover solo un cable en almacén o enrollado. Un cable tendido primero se enrolla.
  - Retirar desconecta en el mismo paso y exige motivo. Un cable retirado solo admite
    Corrección.
  - Corregir (supervisor+) fija el estado, referencia el evento que corrige y exige motivo.
    El estado resultante debe ser coherente.
  - Un cable dado de baja no admite acciones, y una acción que no cambia nada se rechaza.

- [x] Servicio de acciones (`server/cables/field-actions.ts`, rama `feat/f5-cable-actions`).
      En una sola transacción aplica la máquina de estados, crea el `CableEvent` y actualiza las
      columnas resumen. Antes comprueba que la ubicación nueva existe y que el evento que se
      corrige es de ese cable. La Server Action `runCableActionAction` pide el permiso de cada
      acción concreta y valida con `cableActionSchema`.
- [x] `CableEvent` inmutable con `fromLocation`/`toLocation` (al enrollar y mover), `changes`
      (antes/después), nota y `correctsEventId` en las correcciones.
- [x] Columnas resumen en `Cable` (`lastAction`, `lastActionById`, `lastActionAt`), más
      `installedBy`/`installedAt` al tender y `connectedBy`/`connectedAt` al conectar.
- [x] Botones de acción en la ficha, con diálogos (rama `feat/f5-traceability`):
  - Cada rol ve solo sus acciones.
  - Las que no tienen sentido en ese momento salen desactivadas, con el motivo en "Por qué hay
    acciones desactivadas".
  - Cada diálogo pide solo lo necesario: extremo, sitio, motivo o el movimiento que se
    corrige, y la nota.
  - Los estados se ven en colores: verde conectado, ámbar a medias, rojo retirado.
  - Probado en la app: tender → conectar origen → enrollar, también a 375 px.
- [x] Botones de acción también en la tabla del buscador. Cada fila tiene un botón "Acción" que
      abre un selector con lo que el rol puede hacer en ese cable y luego el mismo diálogo de la
      ficha. Las correcciones se hacen en la ficha, donde se ve el historial. El estado sale en
      colores también en la tabla.
- [x] Columnas y filtros de "quién/qué/cuándo" en el buscador:
  - La columna "Último movimiento" (acción, quién y cuándo) ordena por la fecha del último
    movimiento.
  - En "Más filtros", "Movimientos": quién, qué hizo, desde y hasta. Busca en todo el historial,
    no solo el último movimiento, y las condiciones se cumplen en el mismo evento: "cables que
    conectó Juan esta semana".
  - Los días se cuentan en hora de Madrid.
- [x] Línea de tiempo del historial en la ficha:
  - Cada evento se lee como una frase ("Juan movió el cable de A a B", "conectó el extremo de
    origen").
  - Las correcciones dicen qué movimiento corrigen.
  - Los cambios salen en el orden del formulario, porque `jsonb` no conserva el orden de las
    claves.
- [x] Página "Mi actividad" (`/activity/me`, para todos): lo que ha registrado el usuario, con
      filtros de acción y fechas. La persona nunca se toma de la URL.
- [x] Página "Actividad reciente" (`/activity`) para supervisores y administradores (permiso
      nuevo `activity:view`): todas las acciones, con filtros de persona, acción y fechas. Las
      dos páginas usan las mismas frases que la ficha.
- [x] Control de concurrencia con `version`: si dos personas actúan a la vez, solo entra una y la
      otra recibe aviso para recargar. Probado con dos acciones simultáneas contra Postgres.
- [x] Tests:
  - máquina de estados y redacción del historial;
  - servicio de acciones, búsqueda por quién/qué/cuándo y actividad contra Postgres real,
    incluidos concurrencia y días en hora de Madrid en invierno y en verano;
  - Server Action y componentes: diálogos, selector de la tabla, filtros y listas.
  - Al cerrar la fase, `pnpm check` da 401 tests en verde.
  - Los E2E de cada acción se escriben al empezar la fase 6.

**Fase 5 cerrada el 2026-11-12** (al mergear `feat/f5-traceability` en `dev`).

## Fase 6 — Diseño responsive y E2E (v0.7.0)

### Antes de los E2E: navegación, responsive y estados (2026-11-13)

Pedido por el usuario al empezar la fase. Va en la misma rama de la fase, `feat/f6-e2e-import`.

- [x] Menú: la sección actual resaltada (texto claro sobre fondo suave, `aria-current`) y el
      resto en el color normal hasta pasar el ratón.
- [x] Por debajo de 1280 px (móvil y tablet) el menú es un panel lateral con enlaces grandes,
      el usuario y "Cerrar sesión"; se cierra al navegar. Cabecera fija arriba.
- [x] Buscador en móvil: solo el campo de búsqueda y un botón "Filtros (n)" que despliega el
      resto; los resultados son tarjetas con el botón "Acción". Tabla desde 768 px.
- [x] Usuarios: la tabla se apila como tarjetas en móvil.
- [x] Controles a tamaño táctil en móvil (40 px) y normales desde 768 px; selects y áreas de
      texto con los mismos estilos que los campos.
- [x] Estados hover, pulsado y foco en botones, enlaces, filas de tabla, desplegables y
      opciones del diálogo de conectar.

### Tests E2E (decisión del 2026-11-11)

Los E2E empiezan aquí, con la app ya completa hasta la fase 5. A partir de esta fase, cada fase
cierra con sus E2E escritos y en verde en el CI. Cómo funcionan: `CONTRIBUTING.md`.

- [x] Infraestructura: base propia `cables_e2e` con datos conocidos, app compilada en el puerto
      3100, una sesión guardada por rol, correos leídos de Mailpit y proyectos escritorio y
      móvil (Pixel 7).
- [x] Flujos de la fase 1: registro, verificación de correo, cuenta sin confirmar, contraseña
      incorrecta, logout y recuperación de contraseña.
- [x] Flujos de la fase 3: alta, edición y baja de un cable, y el aviso de edición simultánea.
- [x] Flujos de la fase 4: buscar → filtrar → abrir la ficha, que los filtros sobrevivan al
      botón atrás, ordenar y limpiar.
- [x] Flujos de la fase 5: tender, conectar los dos extremos, enrollar, mover, retirar y
      corregir, su reflejo en el historial y en las páginas de actividad, y el aviso de dos
      movimientos a la vez.
- [x] Permisos: un `VIEWER` no ve ni puede usar las acciones de edición; un técnico no entra
      en "Actividad"; las páginas sin permiso llevan al inicio.
- [x] Móvil: menú, filtros desplegables, tarjetas y acción desde una tarjeta.
- [x] Job `e2e` del CI activado en cada PR a `dev` y en cada push a `dev`/`main`, con Mailpit.

**Fase 6 cerrada el 2026-11-13** (al mergear `feat/f6-e2e-import` en `dev`, PR #27). Por
decisión del usuario, la importación, la exportación y el panel salen de esta fase: la carga
de los datos reales es la fase 7 y lo demás, la fase 8.

## Fase 7 — Datos reales del proyecto (v0.8.0)

Fase añadida el 2026-11-13. Rama única: `feat/f7-project-data`. El usuario pasa **tres PDFs
del proyecto real**, con los cables, las bandejas y el estado del proyecto. Objetivo: que la
app trabaje con esos datos y se adapte a lo que el proyecto necesita de verdad.

### Confidencialidad (obligatorio)

El repositorio es público. Los datos reales **nunca** se suben:

- Los PDFs y todo lo que se extrae de ellos viven en `private-data/`, ignorada por git; solo
  se versiona su `README.md`. `.gitignore` bloquea además cualquier `.pdf`, `.xlsx`, `.xls`
  o `.csv` fuera de las carpetas `__fixtures__`.
- El nombre del cliente no aparece en el código, los tests, la documentación ni los commits.
- Los tests usan datos inventados con la misma forma que los reales.
- La carga en una base de datos se hace en local o en el entorno del cliente, nunca en CI.

### Primero: analizar los PDFs

- [x] Leer los tres PDFs y documentar su estructura, sin datos reales: qué tablas hay, qué
      columnas, qué unidades y qué códigos. En `docs/DATOS-PROYECTO.md`: dos listados de
      cables (instrumentación L1; eléctricos L2-L4), una página por cable, ~4.460 cables; y los
      planos de bandejas, tubos y canalizaciones con el código de cada tramo.
- [x] Comparar con el modelo actual (tabla en `docs/DATOS-PROYECTO.md`). Faltan las bandejas,
      el recorrido ordenado de cada cable, los datos de cada extremo (equipo, cubículo, KKS,
      sala), el nivel L1-L4 y saber hasta dónde llegó un cable tendido a medias. Los PDFs no
      traen el estado en campo: lo registra la app.
- [x] Proponer al usuario los cambios de modelo y de pantallas. Aprobados el 2026-11-13: ver
      "Decisiones" en `docs/DATOS-PROYECTO.md`. Prototipo de extracción probado sobre los PDFs
      reales (fuera del repo): ~1 minuto para todas las páginas.

### Después: carga y adaptación

Orden de trabajo, todo en `feat/f7-project-data`:

- [x] Esquema y migración `add_trays_routes_and_cable_ends`: `Tray`, `TrayDrawing`,
      `CableRouteStep`, datos de cada extremo, campos nuevos del cable (nivel, nº alternativo,
      revisión, circuito, composición, esquema, longitud pendiente, documento y página), código
      en `CableType` y `looseEndTrayId` (bandeja de la punta suelta). Comprobaciones en la base
      de datos (posición ≥ 1, nivel de tensión 1-4) e índices trigram para buscar por bandeja y
      por equipo. `parseTrayCode` y `parseTraySize` en `packages/shared`, probados además contra
      los ~2.500 códigos reales: solo falla uno con errata. Nuevo test que comprueba que los
      enums de Prisma y las constantes compartidas coinciden.
- [x] Estado _tendido parcial_ y acción "Tender a medias" (migración
      `add_partially_laid_status`). Reglas acordadas:
  - Se puede tender a medias desde almacén, enrollado o tendido. Pide qué punta queda suelta y
    la bandeja donde espera, que tiene que existir y, si el cable tiene recorrido, estar en él.
  - La punta suelta no puede estar conectada; solo se conecta la que llegó.
  - Volver a "Tender a medias" con otra bandeja lleva la punta más adelante.
  - "Tender" termina el tendido y conserva lo que ya estaba conectado; enrollar o retirar
    quitan la punta suelta.
  - La base de datos lo garantiza con una comprobación: solo un cable tendido a medias tiene
    punta suelta y bandeja.
  - Historial: "tendió el cable a medias: la punta de destino espera en la bandeja X", "llevó
    la punta suelta de la bandeja X a la Y", "terminó de tender el cable". Insignia ámbar.
  - El diálogo sugiere las bandejas del recorrido y admite escribir el código. Las correcciones
    también fijan la punta suelta.
  - Tests de la máquina de estados, del servicio contra Postgres, de componentes y un E2E del
    flujo completo. El E2E encontró que la Server Action no leía los campos nuevos.
- [x] Seed y E2E con datos inventados de forma real, en lugar de los códigos `SH-50`:
  - `generateSeedData` crea ~4.500 cables L1-L4 de una central de ejemplo (unidad `99`): KKS de
    cables, equipos y salas, ~500 bandejas codificadas como en los planos con su hoja de plano,
    ~30.000 tramos de recorrido, extremos como en los listados y estados de campo variados
    (también tendidos a medias con la punta en una bandeja del recorrido).
  - Árbol de ubicaciones: Planta → grupo de edificios → edificio → sala.
  - `parseCableSpec` (`packages/shared`) saca conductores, sección y tensión del texto del tipo
    de cable; probado contra los ~120 tipos reales (lee 106; el resto son fibra, coaxial o AWG).
  - Origen y destino pueden ser la misma sala.
  - Probado en una base temporal: ~14 s, y una segunda ejecución no duplica nada.
  - E2E con códigos KKS inventados; la búsqueda tolerante se prueba con `xab10t1w800`.
- [x] Script de extracción repetible `pnpm data:extract` (paquete `packages/data`, TypeScript
      y `pdfjs-dist` 6.4): lee `private-data/source/*.pdf` y deja `cables.json`, `trays.json` e
      informe en `private-data/extracted/`. Reconoce cada página por su contenido. Con los PDFs
      reales: ~4.460 cables, ~3.000 bandejas y ~37.000 tramos, 0 errores, en menos de un
      minuto y medio. Detalle en `docs/DATOS-PROYECTO.md`.
- [x] Validación con Zod de cada cable y bandeja, con informe de errores y avisos por fichero,
      página y código (`report.md` y `report.json`).
- [x] Estado _sin revisar_ (`UNVERIFIED`, migración `add_unverified_status`), decidido por el
      usuario el 2026-11-13: los PDFs no dicen el estado en campo, así que los cables reales
      entran sin revisar y el técnico registra lo que encuentra. No se mueve ni se conecta antes
      de revisarlo. Si el listado no da la sala, el equipo de cada extremo basta para tender.
- [x] Carga idempotente `pnpm data:load` (`packages/data/src/load`), firmada por un usuario
      (`--as <correo>`, por defecto `SEED_ADMIN_EMAIL`):
  - crea o actualiza por código cables, bandejas (con sus hojas de plano) y tipos de cable;
  - rellena el árbol de ubicaciones desde los KKS: Planta → grupo de edificios → edificio →
    sala (`parseRoomCode`/`parseBuildingCode` en `packages/shared`);
  - los cables nuevos entran _sin revisar_ con su evento de alta; los cambios de ingeniería
    (longitud, revisión, recorrido…) dejan un evento de edición;
  - nunca toca lo registrado en campo: estado, conexión, ubicación, punta suelta, notas ni
    "último movimiento"; los cables dados de baja no se tocan;
  - avisa de los cables cargados antes que ya no están en los listados (no los borra).
  - Probada con los datos reales en una base temporal: 4.459 cables, 3.017 bandejas, 328
    ubicaciones y 37.435 tramos en 12 s; la segunda ejecución no cambia nada (1 s).
- [x] Pantallas:
  - Ficha del cable: nivel y nº alternativo; tarjetas de origen y destino con equipo,
    cubículo/prensaestopas, KKS y sala; recorrido tramo a tramo (campo / sala) con lo tendido en
    verde, la bandeja donde espera la punta suelta y lo que falta (`routeProgress` en
    `packages/shared`); revisión, circuito, composición, esquema y listado y página de origen.
  - Buscador: el cuadro busca también por equipo de cualquier extremo y por nº alternativo;
    filtros de nivel, bandeja (cables que pasan) y "solo con la punta suelta" (en esa bandeja).
    Cada resultado enseña el equipo de los extremos y dónde espera la punta suelta.
  - Bandejas (`/trays`, en el menú): listado por código con tipo, nivel, tamaño, edificio,
    cables y cuántos esperan; ficha con planos y hojas, cables que esperan en ella y cables que
    pasan, con enlace al buscador filtrado.
  - Repasado en el navegador con el seed nuevo (escritorio y 375 px, sin desplazamiento
    lateral ni errores en consola).
- [x] Tests:
  - extracción con PDFs inventados (generados en memoria por los tests, no en `__fixtures__`);
  - validación con Zod y normalización;
  - carga contra Postgres (primera carga, recarga sin cambios, actualización sin pisar el campo,
    conflictos);
  - servicios de bandejas y filtros del buscador contra Postgres; ficha y recorrido;
  - E2E de las pantallas nuevas (`e2e/trays.spec.ts`): ficha con extremos y punta suelta, de
    la ficha a la bandeja y al buscador, listado de bandejas y búsqueda por equipo y nivel.
- [x] Documentación: estructura de los datos y uso de los scripts en `docs/DATOS-PROYECTO.md`;
      modelo en `docs/ARQUITECTURA.md`; entrada en `docs/REVISIONES.md`.

**Fase 7 cerrada el 2026-11-13** (al mergear `feat/f7-project-data` en `dev`). Los datos reales
no están cargados en ninguna base: se cargan con `pnpm data:load` en local o en el entorno del
cliente cuando se decida.

### Revisión de las fases 0 a 7 (2026-11-13)

Rama `fix/review-f0-f7`. Lista de hallazgos y lo que se hizo con cada uno en
el PR #29; resumen en `docs/REVISIONES.md`.

- [x] Hallazgos altos y medios corregidos, con tests: redirección tras el login, aprobación
      de cuentas por un administrador, bloqueo del cambio de nombre, coherencia del estado al
      editar, carga que respeta lo corregido en la app, tipos renombrados, límites de texto,
      búsqueda de bandejas y límite de intentos por cuenta.
- [x] Hallazgos bajos corregidos; los que dependen del despliegue pasan a la fase 10.

### Repaso de estilos (2026-11-13)

Rama `feat/ui-style-review`.

- [x] Paginación común en cables, bandejas y actividad, con «Página X de Y» abajo.
- [x] Cursor de mano en todo lo que se pulsa y de «no permitido» en lo desactivado.
- [x] Lectura más fácil: estados con un punto de color (tendido en azul), datos de la ficha en
      tarjeta con etiquetas pequeñas y valores destacados, códigos enlazables en el color de
      acento, tarjetas de bandeja pulsables enteras y «Eliminar» en rojo suave.
- [x] Selector «Por página» en cables (25/50/100), bandejas (60/120/240) y actividad
      (50/100/200), en la URL (`?size=`) y validado; al cambiarlo se recalcula la página para
      seguir viendo los mismos elementos.

### Catálogos, bandejas e inicio (2026-11-13)

Rama `feat/ui-catalogs-dashboard`.

- [x] Catálogos en pestañas, con el formulario de alta arriba y un buscador en las listas
      largas: ya no hay que bajar hasta el final (ni en el móvil) para añadir o encontrar algo.
- [x] Ficha de bandeja: «Ver y filtrar en el buscador» arriba a la derecha de la lista.
- [x] Inicio como panel según el rol. Todos: búsqueda rápida de cable y bandeja y avance de la
      obra (tendidos y conectados). Técnicos: su actividad reciente. Supervisores: desglose por
      estado enlazado al buscador y actividad del equipo. Administradores: cuentas pendientes de
      aprobar, usuarios activos por rol y estado del sistema. Lo que un rol no ve no se consulta.

## Fase 7.5 — Planos y trabajo en campo (v0.8.1)

Añadida el 2026-11-14. Rama `feat/f7.5-drawings-field`. Objetivo: que en campo se vea en el
plano dónde está cada bandeja y cada cable, y que el técnico registre lo que encuentra.

### Cómo se localiza una bandeja en el plano

Hay dos tipos de plano en el PDF de recorridos:

- **Instrumentación**: el código de la bandeja está escrito junto a la bandeja dibujada. Se marca
  esa posición.
- **Eléctricos**: la planta lleva banderas con el número de sección ("015") y unas tablas
  (en la misma hoja o en otra del mismo plano) dicen qué bandejas forman cada sección. Las tres
  últimas cifras del código son la sección. Se marca la bandera.

Las posiciones salen del texto del PDF, en proporción al tamaño de la hoja: si cambian los
planos, se sustituye el PDF y se repite `data:extract` → `data:render` → `data:load`.

### Tareas

- [x] Posiciones de bandejas y banderas por hoja en la extracción, con informe.
- [x] `pnpm data:render`: cada hoja en teselas de imagen (Deep Zoom) en `private-data/drawings/`
      (fuera de git); solo se vuelven a dibujar las hojas que cambian.
- [x] Hojas de plano en la base de datos y marcas por bandeja.
- [x] Teselas servidas solo con sesión; visor con zoom en la ficha de bandeja, centrado en la
      bandeja marcada.
- [x] Timbrado: estado nuevo (sin timbrar / OK / con fallo), acción «Timbrar» para técnicos,
      supervisores y administradores, filtro en el buscador y recuento en el inicio.
- [x] «Indicar dónde está»: en «Tender a medias», las bandejas del recorrido como botones
      numerados; una bandeja fuera del recorrido se acepta si se confirma.
- [x] Recorrido del cable sobre el plano: bandejas numeradas, tendido / falta / dónde está.
- [x] Tests (posiciones con PDFs inventados, carga, timbrado, visor) y E2E.
- [x] Repaso (2026-11-14): marca sin parpadeo; filas de tabla enmarcadas enteras; el ancho
      de bandeja delante de una etiqueta ya no se toma por sección; enlaces de cada ubicación a
      sus cables; Actividad y Mi actividad por días, con la acción en color, periodos rápidos y
      enlaces a cable, persona, bandeja y ubicaciones.
- [x] Repaso de enlaces (2026-11-14): página de cada ubicación (`/locations/[id]`) con su
      ruta, lo que contiene, sus cables y sus bandejas; equipos (filtro exacto `?equipment=`),
      salas, edificios, niveles, tipo, color y fabricante enlazados en el buscador, la ficha del
      cable y la de bandeja; origen y destino etiquetados en el buscador.
- [x] Marcas del plano ajustadas al texto marcado (bandera, código o fila de tabla): crecen y
      se encogen con el plano; la flecha y el número de lo buscado se ven a cualquier zoom, y
      los demás números se ocultan con la hoja entera a la vista.
- [x] Selector con buscador (`SearchableSelect`) para las listas largas (tipo, ubicación,
      color, fabricante, persona): escribir "2x2,5" filtra sin importar mayúsculas, tildes,
      espacios ni coma decimal. Con menos de 12 opciones sigue el selector nativo, que en el
      móvil abre el del sistema.
- Fotos de los técnicos: mejora futura (necesitan almacenamiento privado).

### Revisión antes de desplegar (2026-11-15)

Rama `fix/review-f7.5`. Lista de hallazgos y lo que se hizo con cada uno en
el PR #33; resumen en `docs/REVISIONES.md`.

- [x] Códigos reales sustituidos por inventados y test que vigila todo el repositorio.
- [x] Recarga idempotente de las marcas; teselas con un pase firmado por hoja y revalidadas
      con `ETag`; límite de conexiones por instancia.
- [x] Bajos corregidos (documentación, orden de las etiquetas, claves de imagen, visor con
      teclado). Lo que depende del despliegue pasa a la fase 10.

## Fase 8 — Importación masiva y panel (mejora futura)

> **Sustituida por la fase 14** (decisión del 2026-11-18). La carga del Excel y el panel pasan
> a la fase 14, pensados para un Excel que cambia cada día. La exportación y los QR se
> descartan de momento. Las casillas se conservan como estaban.

Viene de la fase 6, de donde salió el 2026-11-13.

- [ ] Importación masiva desde CSV/Excel con previsualización y validación fila a fila.
- [ ] Informe de errores descargable.
- [ ] Exportación de los resultados de búsqueda a CSV/Excel y a PDF.
- [ ] Dashboard: totales por estado, por ubicación, cables pendientes de conectar.
- [ ] Generación de código QR por cable (para etiquetas en campo) — opcional.
- [ ] Tests: parser de importación con ficheros de ejemplo, y E2E de importación y panel.

## Fase 9 — Modo sin conexión (PWA) (mejora futura)

> **Pendiente, mejora futura** (decisión del 2026-11-13): no entra en la v1.0.0.

- [ ] PWA instalable (Serwist / service worker).
- [ ] Cacheo de la app y copia local de cables y ubicaciones en IndexedDB (Dexie).
- [ ] Búsqueda offline sobre los datos locales.
- [ ] Cola de cambios offline (cambios de estado) que se sincroniza al recuperar la conexión.
- [ ] Resolución de conflictos (el servidor manda, con aviso al usuario) usando `version`/`updatedAt`.
- [ ] Indicador visual de online/offline y de cambios pendientes.
- [ ] Tests: E2E con red desactivada en Playwright.

## Fase 10 — Producción y endurecimiento (v1.0.0)

Rama `feat/f10-production`. Decisiones del 2026-11-15: **Vercel** (web) + **Railway**
(PostgreSQL) + **Cloudflare R2** (planos) + **Resend** (correo); registro abierto con
aprobación, eligiendo el rol al aprobar; errores en los logs (Sentry, más adelante). Cómo se
despliega, paso a paso: `docs/DESPLIEGUE.md`.

### En el código

- [x] Planos en producción: teselas en un bucket privado de R2 (`DRAWINGS_S3_*`), servidas por
      la app con sesión; `pnpm data:upload` sube solo las hojas que cambian. El inicio del
      administrador avisa de las hojas sin imagen.
- [x] Migraciones automáticas en el despliegue: `apps/web/vercel.json` aplica
      `prisma migrate deploy` (con `DATABASE_URL_MIGRATE`) antes de compilar.
- [x] CSP completa con un nonce por petición, y revisión OWASP básica (cabeceras, cookies,
      validación y autorización ya revisadas en F0-F7 y F7.5).
- [x] Registro de auditoría de las cuentas (`user_event`, inmutable): quién creó, aprobó,
      cambió de rol, desactivó o reactivó a quién. Visible en Usuarios.
- [x] Aprobar una cuenta eligiendo su rol, con la guía de qué puede hacer cada rol siempre a
      la vista en Usuarios.
- [x] Límite de intentos: IP del cliente solo de la cabecera que pone el proxy
      (`AUTH_IP_HEADERS`; en Vercel, `x-real-ip`).
- [x] Limpieza diaria (Vercel Cron, `/api/cron/cleanup` con `CRON_SECRET`) de tokens de
      verificación, sesiones caducadas y contadores de intentos.
- [x] Que la web no salga en buscadores: `robots.txt` y `X-Robots-Tag: noindex`.
- [x] Conexiones a la base: `DATABASE_POOL_MAX` (3 en Vercel).
- [x] Logs de errores del servidor en JSON (`instrumentation.ts`). Sentry queda como mejora.
- [x] Copia y restauración de la base probadas (`pg_dump` / `pg_restore`, ver el manual).
- [x] Manual de usuario (`docs/MANUAL-USUARIO.md`) y manual de despliegue
      (`docs/DESPLIEGUE.md`).
- [x] Documentación unificada: un solo registro de revisiones (`docs/REVISIONES.md`).
- No se hace el `Dockerfile` de servidor propio: el despliegue es en Vercel. Se puede añadir si
  algún día hace falta una intranet.

### Marca, cargas y avisos (2026-11-16)

Rama `feat/brand-notifications`.

- [x] Logo propio (lupa con cable y conector), favicon, icono de iPhone y manifiesto.
- [x] Vista previa al compartir el enlace (WhatsApp, X…): título, descripción e imagen.
- [x] Cargas con el logo y cajas translúcidas con la forma de cada página.
- [x] Ojo para ver la contraseña en todos los campos de contraseña.
- [x] Correos con el logo y un aspecto común; bienvenida con el rol, cambio de rol,
      desactivación, reactivación, contraseña cambiada y administrador nuevo. Quién recibe
      qué: `docs/ARQUITECTURA.md`, «Correos y avisos».
- [x] Número de cuentas pendientes junto a «Usuarios» en el menú, y un punto en el móvil.

### Planos, seguridad del CI y README (2026-11-16)

Rama `feat/drawings-sheets-security-readme`.

- [x] Marcas del plano ajustadas al código también cuando está escrito en vertical (el
      recuadro se comía las columnas vecinas) y número debajo, sin tapar el código de al lado.
- [x] Selector de hojas con título y una tarjeta por hoja, igual en la ficha del cable y en
      la de bandeja; en el móvil se desliza de lado.
- [x] CI de seguridad: secretos en todo el historial (gitleaks), `pnpm audit` de producción y
      OpenSSF Scorecard; `SECURITY.md`.
- [x] README nuevo.

### Lo que hace el responsable (cuentas y claves)

Desplegado el 2026-11-15 (PR #35) en `cables.lsbstack.com`.

- [x] Llevar `dev` a `main` por PR (producción sale de `main`).
- [x] Railway: base de datos, migraciones y usuario `cables_app` sin propiedad ni `TRUNCATE`.
- [x] Cloudflare R2: bucket privado, tokens de escritura (local) y de lectura (Vercel);
      `pnpm data:upload`.
- [x] Resend: dominio verificado y API key.
- [x] Vercel (plan Pro: es para un cliente): proyecto con raíz `apps/web`, rama de producción
      `main`, variables de entorno y dominio.
- [x] Primer administrador (`pnpm db:seed` con `NODE_ENV=production`) y carga de los datos
      reales (`pnpm data:load`).
- [x] Comprobaciones del manual (salud, planos, correos de alta y aprobación, cron).
- [x] Copias de seguridad: el plan de Railway no las incluye; copia diaria cifrada en R2 con
      GitHub Actions (`backup.yml`, ver `docs/DESPLIEGUE.md`, «Copias de seguridad»).
- [x] Publicar la **v1.0.0** (tag y GitHub Release, publicados el 2026-11-18 sobre el PR #35).

## Fase 11 — Conexionado (v1.1.0)

Añadida el 2026-11-16. Rama `feat/f11-conexionado`. Objetivo: que los conexionistas usen la
web para conectar cada cable, con la hoja original del listado siempre a la vista.

### Decisiones (2026-11-16)

- **Los datos ya están en los listados.** Cada ficha de cable de los dos listados trae la
  tabla de conexionado: por cada hilo (número y color, o código de color), el regletero o
  bloque y la borna o punto en origen y en destino. Los eléctricos traen además los puentes
  (`JUMPERS`). Hasta ahora no se cargaba.
- **La hoja original manda.** La página del PDF de cada cable se muestra como imagen, con el
  mismo visor con zoom que los planos (`data:render` → R2 → servida con sesión), para que el
  conexionista compruebe siempre contra el papel. Imagen y no PDF: Android no muestra PDFs en
  la página y cada hoja pesa cientos de KB, no los 20-30 MB del listado.
- **El cable es el mismo.** El conexionado es otra pestaña de la ficha del cable, con los
  mismos estados: si alguien timbró el cable, el conexionista lo ve timbrado. Conectar no
  exige timbrar antes, ni al revés: en campo unos timbran y otros conectan.
- **Se marca por punta, no por hilo.** Como ahora: conectado en origen, conectado en
  destino. Los hilos y las bornas se muestran, pero no se marcan uno a uno.
- **Modo editar bornas.** Si en campo un hilo está en otra borna que la del listado, el
  conexionista activa el modo editar (interruptor), corrige el regletero o la borna y
  guarda. Se avisa antes de guardar si dos hilos de la misma punta quedan en la misma borna
  (se puede guardar igual, confirmando). Cada celda guarda también el valor del listado, y la
  tabla marca lo que se ha cambiado en campo. Una recarga de los listados actualiza los
  valores del listado, pero no pisa lo corregido en campo.
- **Actividad clara.** Un guardado es una sola línea en la actividad ("cambió 3 bornas del
  origen"), y cada evento tiene una página de detalle con el antes y el después de cada
  hilo.
- **Equipos.** Página por equipo (cuadro, caja, armario) con los cables que llegan a él,
  agrupados por regletero, con el estado de esa punta. Es como trabaja el conexionista:
  armario a armario.

### Tareas

- [x] Extracción: tabla de hilos (y puentes) de las fichas de instrumentación y eléctricas,
      revisión del conexionado, con tests sobre PDFs inventados e informe. Con los listados
      reales: 4.458 cables con tabla, 34.027 hilos, 105 puentes y 0 errores.
- [x] Modelo: hilos del cable (`CableWire`, con valor de campo y valor del listado) y
      puentes (`CableJumper`); migración; carga idempotente que respeta lo corregido.
- [x] Hojas originales: `data:render` y `data:upload` de la página de cada cable; visor en la
      ficha con revisión y fecha.
- [x] Ficha del cable: pestañas Recorrido y Conexionado; tabla por punta con puentes y los
      botones de siempre (conectar origen/destino, timbrar).
- [x] Modo editar bornas: validación con Zod en el servidor, aviso de bornas repetidas,
      permisos (técnico, supervisor, administrador) y evento en el historial.
- [x] Actividad: resumen de una línea y página de detalle de cada evento.
- [x] Equipos: página por equipo agrupada por regletero, enlazada desde la ficha y el
      buscador.
- [x] Tests (extracción, carga, edición, permisos) y E2E; manual de usuario y
      `docs/DATOS-PROYECTO.md`.

Hecho también: permiso nuevo `cable:wiring` («corregir bornas», técnico y superiores; en la
fase 12 se podrá dar o quitar desde la web) y hojas de cable como **una imagen** por cable en
vez de teselas (≈4.460 ficheros en lugar de más de 150.000).

### Repaso antes del merge (2026-11-16)

- [x] Menú del escritorio: ya no cabía con «Equipos». Fila principal, menú **Gestión**
      (Catálogos, Usuarios y, en la fase 12, Roles) y menú con el nombre (Mi actividad, Cerrar
      sesión).
- [x] Filtros y orden en las URL (Zod, `packages/shared/src/list-filters.ts`) y un único
      componente `FilterForm`: cuentas (25 por página), cambios en las cuentas (página propia
      `/admin/users/events`), historial de la ficha del cable, equipos y actividad; filtros
      del conexionado en la propia tabla (hilo o borna, solo corregidos, orden por borna).
- [x] Pantalla completa del navegador en todos los visores (planos y hoja original), con la
      de la ventana donde no la hay (iPhone), botón «Salir» visible y la página quieta detrás.

- [x] Conexionado directo desde el buscador (enlace en cada cable) y el equipo de cada punta
      encima de la tabla de hilos.
- [x] Fichas largas: barra «Ir a» fija, bloques plegables (sin recordar el estado: siempre
      empiezan abiertos) y listas largas cortadas a 10 filas con «Ver los N» (hilos, tramos,
      historial, cables de bandeja, equipo y ubicación).

### Lo que hace el responsable al desplegar la fase 11

Desplegado el 2026-11-17 junto con la fase 12 (PR #49).

- [x] Las migraciones se aplican solas en el despliegue (`vercel.json`).
- [x] `pnpm data:extract` → `pnpm data:render` (dibuja también las hojas de cable) →
      `pnpm data:upload` → `pnpm data:load --as <correo>` contra producción.

## Fase 12 — Roles y permisos desde la web (v1.2.0)

Añadida el 2026-11-16. Rama `feat/f12-roles`. Objetivo: que el administrador decida desde la
web qué puede hacer cada rol, cree roles nuevos y dé permisos extra a una persona concreta, sin
tocar el código y sin abrir ningún agujero de seguridad.

### Decisiones (2026-11-16)

- **Las acciones siguen en el código; lo que cambia es quién las tiene.** El catálogo de
  permisos (`PERMISSIONS`) es fijo: un permiso solo existe si el código lo comprueba. El admin
  asigna permisos a roles y a personas; nunca inventa uno nuevo.
- **Roles en la base de datos** (`Role`: nombre, descripción y permisos). Los cuatro de hoy
  (Administrador, Supervisor, Técnico, Consulta) se crean en la migración con los permisos que
  tienen ahora, así que nadie nota el cambio. Cada usuario apunta a un rol (`User.roleId`).
- **Permisos extra por persona** (`UserPermissionGrant`): lo que su rol no trae. Lo que puede
  hacer una persona es su rol más sus extras. En Usuarios se ve como «Técnico +2».
- **Nadie se sube de nivel.** Gestionar usuarios y gestionar roles solo los tiene el rol
  Administrador: no se pueden dar a otro rol ni como extra. El rol Administrador no se edita ni
  se borra, y siempre queda al menos un administrador activo.
- **Siempre en el servidor.** Cada petición lee de la base los permisos de quien la hace (sin
  esperar a que cierre sesión); cada cambio pasa por Zod, por el permiso `role:manage` y por la
  `version` del rol (dos admins a la vez no se pisan). Ver cables es obligatorio en todo rol.
- **No se borra un rol con personas**: primero se les cambia de rol.
- **Auditoría inmutable**: crear, editar o borrar un rol y dar o quitar extras quedan en
  «Cambios en las cuentas», con quién, qué y cuándo.
- **Pantallas solo del admin**, en Gestión → «Roles y permisos»: lista de roles con cuántas
  personas tienen; ficha del rol con los permisos agrupados por tema y explicados en palabras
  de obra; «Crear rol» copiando otro. En Usuarios, la ficha de cada persona con lo que puede
  hacer y sus extras.

### Tareas

- [x] Modelo: `Role`, `UserPermissionGrant`, `User.roleId`; migración que crea los cuatro
      roles con sus permisos actuales y pasa cada usuario a su rol; auditoría ampliada.
- [x] Permisos efectivos: sesión con los permisos de la base; `hasPermission` sobre ellos en
      todo el código (páginas, Server Actions y servicios); reglas de no subir de nivel.
- [x] Página «Roles y permisos»: lista, ficha con permisos por tema, crear (copiando), editar,
      borrar sin personas.
- [x] Usuarios: rol con «+N», ficha de la persona con lo que puede hacer y sus extras.
- [x] Tests (reglas de seguridad, servicios, permisos efectivos, intentos de saltarse las
      reglas con peticiones a mano) y E2E; manual de usuario y arquitectura.

Hecho también: «Quién ve qué» en el manual (la auditoría de cuentas y de roles es solo del
administrador; la actividad del equipo, de quien tenga ese permiso; el detalle de un
movimiento, de su autor o de quien ve el cable) y triggers en la base que impiden dar la
gestión de cuentas o de roles fuera del rol Administrador.

Repaso de listas e historial (2026-11-17, sin cambios en la base ni en los datos):

- [x] El historial empieza el 17/11/2026 (`HISTORY_START`): la carga inicial no se muestra en
      ningún sitio, sin borrarla.
- [x] Filtro «Origen»: «En campo» en vez de «Personas»; fuera el aviso «N entradas ocultas».
- [x] «Cargando…» en el lugar de la lista al filtrar, ordenar o paginar (`PendingListProvider`).
- [x] Barra común (`ListToolbar`) en Ubicaciones, Bandejas y Equipos; «Limpiar» y «Quitar
      filtros» reinician de verdad los campos.
- [x] Bandejas: filtros por tipo, nivel y cables esperando, y orden. Equipos: orden Z-A.
- [x] Ubicaciones: búsqueda, filtros y orden; árbol plegado por defecto, con guías, tipo como
      etiqueta, «Expandir / Contraer todo» y menú de acciones en pantallas táctiles.
- [x] Flecha en «Filtros» y «Más filtros» del buscador de cables; sin badges «Fijo» / «De
      siempre» en la lista de roles.

## Repaso de la web (2026-11-18, `fix/ui-review`)

- [x] Conexionado: al cancelar o salir del modo editar, la tabla vuelve a lo guardado (antes
      seguía mostrando lo escrito sin guardar).
- [x] «Ir a»: fuera de la página de equipos (eran muchos botones); en el resto ocupa una sola
      línea y al saltar ya no tapa el título del bloque.
- [x] Usuarios: la caja «Qué puede hacer cada rol» empieza a la altura de la de Cuentas.

## Fase 13 — Uso en campo (v1.3.0)

Añadida el 2026-11-18. Rama `feat/f13-field-ux`. La web se usa sobre todo en el móvil, en obra,
para buscar y mirar planos: que lo importante esté arriba y se vea bien, también para quien
no está acostumbrado a usarla.

- [x] Colores de estado únicos en toda la web (planos, etiquetas, bandejas, equipos, panel),
      con los estados finales de la fase 14 (No tendido, Tendido a medias, Tendido, Retirado).
      En el plano, marcas que destaquen sobre el dibujo: hoy «Falta» (gris) casi no se ve y
      «Tendido» (verde) se confunde con las bandejas.
- [x] Ficha del cable: pestañas Recorrido / Conexionado claras; en Recorrido, el
      plano primero; en Conexionado, el estado de cada punta y la tabla de bornas plegada.
- [x] Acciones en un botón fijo abajo que abre un panel, en vez de ocupar el principio de la
      ficha.
- [x] Bloques plegables más claros: toda la barra se pulsa, con «Mostrar» / «Ocultar».
- [x] Bandejas y equipos con el mismo criterio: el plano arriba, lo secundario plegado.
- [x] Buscador único en el inicio: cables, bandejas, equipos y ubicaciones con sugerencias
      agrupadas mientras se escribe; un código exacto lleva directo a su ficha.
- [x] Tests y E2E.

Hecho también: en el móvil, los formularios de filtros (listas de bandejas, equipos y
ubicaciones; un equipo, el historial, usuarios) enseñan el primer campo y despliegan el resto
con «Más filtros»; cada extremo del cable dice si esa punta está conectada.

Repaso de estilos con el usuario (2026-11-19), igual en cable, bandeja, equipo y ubicación:

- [x] Cabecera corta: el código (más pequeño) y su estado; servicio, nivel y marcado
      alternativo pasan a «Datos del cable».
- [x] «Editar» y «Ver sus cables en el buscador» al lado del código, como texto subrayado; si
      no caben, bajo él. Las barras de los bloques solo pliegan y despliegan, y son más finas.
- [x] Planos y hoja original siempre a la vista (sin plegar) y primero; en Conexionado, la
      hoja original arriba del todo.
- [x] Selector de hojas compacto: botones pequeños en una fila y una línea con lo que muestra.
- [x] Marcas del plano: un solo borde de color, sin relleno.
- [x] Pestañas más bajas y con color; «Ir a» en azul. En el escritorio, pestañas y
      «Registrar acción» con un ancho limitado.

## Fase 14 — Estado diario desde el Excel (v1.4.0)

Añadida el 2026-11-18; sustituye a la fase 8. Rama `feat/f14-excel-status`. El estado del
proyecto llega en dos Excel (eléctrico e instrumentación) que se suben cada día desde la web.

Decisiones que siguen valiendo:

- **Lectura en el navegador** (`read-excel-file`): manda solo los datos que hacen falta, por
  partes; el servidor lo vuelve a validar todo. Hojas y columnas por nombre, con alternativas;
  si falta una, lo dice y no aplica nada. La fecha del Excel sale del nombre del archivo y se
  puede cambiar. No se aplica un Excel más antiguo que el último aplicado de su tipo.
- **Estados**: «Tendido» o «No tendido», y la conexión por puntas (solo el eléctrico la trae).
  «Tendido a medias» y la punta suelta se marcan en campo. Se ignoran «Check», «Error» y
  «Correcto/Incorrecto». Fuera «En almacén», «Enrollado», «Enrollar» y «Mover».
- **Qué cambia el Excel**: estado, conexión, fecha de tendido, empresa, bobina y metros reales;
  nunca origen, destino, tipo ni longitud del listado. Una celda vacía no borra nada. Metros
  reales: en el eléctrico, por tramo (total / número de secciones); en instrumentación, de la
  hoja «Table» («PULLED [m]»), y de una tirada repetida vale la más nueva.
- **Vista previa guardada** (Cambios, Nuevos, Discrepancias): se desmarcan filas, y las
  desmarcadas vuelven con el siguiente Excel; se aplica por lotes, decidiendo cada fila otra
  vez. Los cables nuevos llevan la etiqueta «Solo datos del Excel».
- **Discrepancias**: una persona marcó en la web, antes de la fecha del Excel, algo que el Excel
  contradice (el mismo día o después, gana la web). El cable conserva lo de la web hasta que
  alguien decide en «Pendientes de revisar» («Mantener lo de la web» o «Aceptar lo del Excel»,
  una a una o varias a la vez). Nunca se cierran solas. La tarjeta enseña el estado actual del
  cable y avisa si alguien lo cambió después; «Seleccionar todas» no acepta esas.
- **Avisos**: el inicio y «Pendientes de revisar» solo cuentan las discrepancias abiertas desde
  que cada persona abrió esa pantalla; no van al botón del menú ni a «Gestión».
- **Carga del proyecto**: la primera carga (solo administradores) se guarda con su origen y no
  se ve en la actividad, el historial ni la última acción.
- **Historial**: nunca se borra nada; lo del Excel sale con su fecha y quién lo subió, y cada
  decisión con quién decidió y qué corrige.

- [x] Estados finales, lector de los dos Excel y datos nuevos del cable (empresa, bobina,
      metros reales, fecha de tendido).
- [x] Importación: vista previa, aplicar por lotes, carga del proyecto oculta.
- [x] «Pendientes de revisar», avisos solo de lo nuevo y decisiones en bloque.
- [x] Panel: fecha del último Excel y discrepancias nuevas.
- [x] Repaso de estilos con el usuario: componentes comunes, sin textos de ayuda.
- [x] Tests, E2E y manual de usuario.

## Fase 15 — Listados: imprimir, copiar y ordenar (v1.5.0)

Añadida el 2026-11-19. Rama `feat/f15-lists`. Va antes que guardados y roles (decidido el
2026-11-19). Toca todas las pantallas con listas o tablas (cables, equipos y su ficha,
bandejas, ubicaciones…).

Decisiones (2026-11-19):

- **Elegir**: un botón «Seleccionar» enseña las casillas y una barra fija abajo con cuántas
  hay, «Copiar» e «Imprimir». Sin él, la lista se ve y se pulsa como siempre.
- **Seleccionar todas**: una sola casilla, encima de la lista (y en la cabecera de la tabla).
  En una lista con páginas elige todo lo que cumple los filtros, no solo la página (lo da el
  servidor). Lo elegido se mantiene al cambiar de página y se vacía al cambiar los filtros.
- **Imprimir**: el diálogo del navegador con una hoja limpia (título, fecha y los códigos);
  desde ahí se imprime o se guarda como PDF. Sin dependencias nuevas.

- [x] Elegir filas: casillas en cada fila y «Seleccionar todas».
- [x] «Imprimir»: PDF solo con los nombres o códigos principales de lo elegido (sin más datos).
- [x] «Copiar»: copia esos mismos nombres y avisa con «✓ Copiado».
- [x] Repaso de la ordenación en todos los listados: «más cables primero» y «menos» en
      bandejas, y lo mismo donde tenga sentido; siempre respetando los filtros activos.
- [x] Tests y E2E.

Hecho también: en las fichas con dos listas (bandeja) solo se elige en una a la vez; lo que
se copia de una ubicación es su código y su nombre; el texto de la lista de equipos dice
cuáles de los 60 enseña según el orden elegido.

## Fase 16 — Guardados y roles (v1.6.0)

Añadida el 2026-11-18. Rama `feat/f16-saved-roles`. Sin prisa. Era la fase 15: pasó detrás
de los listados el 2026-11-19.

Decisiones (2026-11-19):

- **Carpetas de un solo nivel**, de cada persona (nadie más las ve), con cables, bandejas y
  equipos.
- **Guardar** desde la ficha (cable, bandeja, equipo) y, de golpe, desde la barra de lo
  elegido en una lista (fase 15).
- **Una cosa puede estar en varias carpetas**; «Mover» la pasa de una carpeta a otra.

- [x] Guardados: cada persona guarda cables, bandejas y equipos en carpetas suyas (crear,
      renombrar, mover, quitar, borrar).
- [x] Roles uno al lado del otro: en portátil, tabla con los permisos en filas y los roles en
      columnas; en móvil, dos roles frente a frente con las diferencias resaltadas.
- [x] Tests y E2E.

Hecho también: «Solo diferencias» en la comparación de roles, que es una sola lista de
permisos, sin títulos de sección (decidido con el usuario). Guardar no recarga la ficha, para
que su aviso se vea.

---

## Fase 17 — Repaso de la interfaz y metros (v1.7.0)

Añadida el 2026-11-19. Rama `feat/f17-ui-polish`. Cada cambio visual se enseñó antes en capturas.

Decisiones que siguen valiendo:

- **Menú**: en la fila, lo de cada día (Inicio, Cables, Bandejas, Equipos, Ubicaciones,
  Guardados, Excel del día); en «Gestión», primero «Metros» y «Actividad». Quien no tiene
  «Gestión» ve «Actividad» en la fila. En el móvil, una sola lista en ese orden, sin grupos.
- **Actividad**: una sola página; quien ve la de todos elige persona («Yo» primero).
- **Metros**: avance (cables tendidos con su longitud prevista: reales si los hay, si no los del
  listado), desviación (bien hasta ±10 %, revisar desde ±25 %; por nivel y por área donde empieza
  el cable: su origen o su primera bandeja) y bobinas (metros gastados; no se sabe lo que
  traían). Los metros reales vienen de los dos Excel del día.
- **Fichas**: una caja por bloque; las acciones con icono; «Añadir a carpetas» en vez de
  «Guardar». «Seleccionar» en su propia línea encima de cada lista (desde el 2026-11-20).
- **«Carga del proyecto»**: ya no se ofrece al subir un Excel.

- [x] Fichas, selección, actividad, Excel del día, filtros, inicio y menú.
- [x] «Metros»: avance, desviación y bobinas, con enlaces desde el inicio, la ficha y el buscador.
- [x] Tests y E2E.

## Repaso tras la fase 17 (2026-11-20, `fix/menu-meters-hint`)

- [x] Menú del móvil: si no cabe, se difumina abajo con una flecha hasta el final de la lista.
- [x] Inicio: «Ver metros» junto a «Ver cables»; «Metros tendidos» ya no es un enlace.
- [x] Sesión hasta el domingo a las 00:00 (Madrid), sin alargarse al usar la web; quien entra a
      menos de 12 horas sigue hasta el domingo siguiente.
- [x] Encima de cada lista, el número y «Por página» en una fila (dos tamaños: cables 50/100,
      bandejas 60/120, actividad 50/100); el número de página, solo abajo.
- [x] «Seleccionar» se convierte en «Seleccionar todas (N)» en el mismo sitio: la lista no salta.
- [x] La página no se mueve al abrir el menú ni al alargarse: el hueco de la barra sigue
      reservado y el bloqueo de scroll ya no deja otro.

## Repaso de los Excel (2026-11-21, `fix/excel-circuit-sections`)

Cruzados los dos Excel del 16/11 con la web, columna a columna.

- [x] El eléctrico nombra el circuito y la web lo tiene en tramos (`….1`, `.2`…): la fila se
      aplica a cada tramo, y la copia sin nivel que creaba la carga se da de baja.
- [x] No se puede dar de alta a mano un cable con el código de un circuito que ya está en tramos.
- [x] «Metros» cuenta los cables en paralelo de cada tramo (L3 y L4), como el Excel.
- [x] Instrumentación: la conexión sale de los conectores instalados en cada punta.
- [x] «Subir Excel del día»: «Quitar archivo» y «Cancelar» mientras se prepara la vista previa.

Decidido no cambiar (2026-11-21): «Check» y «Error» se siguen ignorando, aunque traigan fecha y
metros. Los cables que solo están en el Excel o solo en la web, y los metros reales del doble de
lo previsto, son datos del Excel o de los listados.

## Binder IC nuevo (2026-11-27, `fix/ic-binder-header`)

- [x] La copia de trabajo del listado de instrumentación pone «Code: 40 of 131» en la cabecera:
      sin código de listado, el documento de la ficha es el nombre del PDF (también arregla 45
      fichas eléctricas que tenían un número de página como documento).
- [ ] Cargarlo en producción (`data:render` → `data:upload` → `data:load`).

## Fase 18 — Bobinas (v1.10.0)

Añadida el 2026-11-27. Rama `feat/f18-reels`. Cada cambio visual se enseñó antes en capturas.

Decisiones:

- **Solo los dos Excel del día.** Cada uno trae sus bobinas en «Seguimientos Bobina cable» (las
  cifras de las que se siguen) y «DrumsR01» (todas, con sus metros recibidos), y sus tiradas en
  la hoja de tiradas («Bobina-Tag» en el eléctrico, «Table» en instrumentación). Otros listados
  de bobinas que circulan son extractos de «DrumsR01»: no se suben.
- Una bobina se distingue por su número de almacén en el eléctrico y por drum y número en
  instrumentación (un drum entregado en dos trozos, «3» y «3B»). Los dos Excel numeran desde 1:
  un cable solo se cruza con las bobinas de su Excel.
- Las cifras de una bobina son las del seguimiento; sin seguimiento, lo recibido menos lo de
  sus tiradas. Si el seguimiento y las tiradas no cuadran, la ficha lo dice con las dos cifras.
- El tramo de una tirada eléctrica sale del conductor («…T3C2»: tramo 3); «Núm. Circt.» es el
  total de tramos. Un tramo que la web no tiene no se lleva a otro.
- Los pendientes de una bobina: los cables por tender cuya bobina estimada es ella.
- Las bobinas nunca bloquean el Excel del día: si faltan sus hojas o columnas, se sube igual,
  las bobinas quedan como estaban y el formulario lo avisa.
- «Metros» pierde su pestaña «Bobinas»: sus enlaces llevan a la página nueva.

- [x] Lector de las hojas de bobinas y de tiradas, y envío con el Excel del día.
- [x] Tablas `reel` y `reel_pull`, escritas al aplicar el Excel.
- [x] «Bobinas»: buscador, filtros, ficha con metros, tiradas y pendientes; enlaces desde la
      ficha del cable.
- [x] Tests unitarios, de integración y E2E.

## Fase 19 — Dónde está cada equipo (v1.11.0)

Añadida el 2026-11-27. Rama `feat/f19-equipment-location`. Cada cambio visual se enseñó antes.

Decisiones:

- Con lo que ya hay, sin esperar a otros Excel de equipos: la sala sale de los extremos de sus
  cables y la posición, de su código escrito en las hojas del plano de recorridos.
- Si una hoja no tiene el código entero, vale el de su instrumento («…CF001A1» por
  «…CF001A1-B01»); nunca un sistema suelto. La ficha lo dice («En el plano como …»).
- Las red marks de calidad son un PDF escaneado por plano, con sus páginas en el orden de las
  hojas. Cada página se gira, escala y mueve hasta encajar con su hoja y se dibuja del mismo
  tamaño: las marcas de bandejas y equipos caen en su sitio. Si no encaja, o encaja casi igual
  con la hoja de al lado, no se dibuja y se avisa.
- Los recuadros y líneas rojas son dibujo: la web no lee qué equipo marcan.

- [x] Ficha del equipo: «Dónde está», con su sala y el plano con el equipo marcado.
- [x] Extracción y carga de los equipos en los planos (`equipment.json`, `equipment_drawing`).
- [x] Hojas con red marks (`pnpm data:render`) y selector «Plano / Con red marks» en el visor.
- [x] Tests unitarios, de integración y E2E.

## Repaso del menú (2026-11-27, `fix/nav-manage-excel`)

- [x] La fila del menú se montaba con el nombre: «Excel del día» pasa a «Gestión» y se llama
      «Excel» (no se sube cada día), entre «Metros» y «Actividad». Con la fila más corta, los
      botones van más separados y la cabecera sigue alineada con el contenido.

## Solicitudes de cuenta (2026-12-02, `feat/account-requests`)

- [x] El punto de «Usuarios» en el menú y el aviso del inicio solo cuentan las solicitudes
      nuevas desde que se abrió «Usuarios» (`accountsSeenAt`, aparte de las discrepancias).
- [x] Una solicitud se puede ignorar (sigue aprobable) o bloquear (no entra ni vuelve a pedir
      cuenta); desbloquear la deja pendiente. Cada cosa queda en el historial y tiene su filtro.
- [x] Historial de búsquedas en los buscadores de inicio, cables, bandejas, equipos, bobinas y
      ubicaciones: tocar una la busca, la flecha la pone en el buscador y la ✕ la quita.
- [x] Se ven 6 búsquedas recientes, y cada buscador tiene su ✕ para borrar lo escrito.
- [x] Los textos largos no ensanchan la página en el móvil, y los filtros con buscador tienen
      borde de foco al abrirse y ✕ para borrar lo escrito.

## Bobinas en el buscador, selección y ✕ (2026-12-03)

- [x] El filtro «Bobina» de «Cables» comparaba el texto exacto de la bobina real del cable:
      la solicitud que se ve en «Bobinas» («…DRUM 10») o una parte no encontraban nada. Ahora
      vale cualquier nombre de la bobina (número, drum, solicitud o código) o una parte, y da
      sus cables como su ficha: tirados de ella (por las tiradas o su bobina real) y los
      estimados para ella. El aviso enlaza la bobina encontrada.
- [x] El filtro «Bandeja» acepta una parte del código cuando ninguna bandeja tiene el entero.
- [x] «Seleccionar» (copiar, imprimir y añadir a carpetas) en «Bobinas» y en las tiradas y
      pendientes de su ficha; las bobinas se pueden guardar en carpetas (`SavedKind.REEL`) y
      su ficha tiene «Ver sus cables en el buscador».
- [x] ✕ para borrar lo escrito también en los filtros de texto: bandeja, equipo y bobina en
      «Cables», «Nombre o correo» en «Usuarios» y el filtro de cables de un equipo.

---

## Entornos

| Entorno    | Web            | Base de datos        | Email   | Rama     |
| ---------- | -------------- | -------------------- | ------- | -------- |
| Local      | `pnpm dev`     | Postgres en Docker   | Mailpit | `feat/*` |
| Staging    | Vercel Preview | Railway (staging)    | Resend  | `dev`    |
| Producción | Vercel         | Railway (producción) | Resend  | `main`   |

El entorno de staging estaba previsto al terminar la fase 1, para probar en real desde el
principio. A 2026-11-11 sigue sin conectar: la fase 4.5 sube el código a GitHub, pero no
despliega nada.
