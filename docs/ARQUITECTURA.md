# Arquitectura

## Stack

| Capa               | Tecnología                                      | Motivo                                              |
| ------------------ | ----------------------------------------------- | --------------------------------------------------- |
| Monorepo           | pnpm workspaces + Turborepo                     | Paquetes compartidos, builds cacheados              |
| Frontend + Backend | Next.js (App Router) + TypeScript estricto      | Un solo despliegue; Server Actions / Route Handlers |
| UI                 | Tailwind CSS + shadcn/ui                        | Rápido, accesible y consistente                     |
| Base de datos      | PostgreSQL 16 (+ extensión `pg_trgm`)           | Robusta; búsqueda tolerante a errores               |
| ORM                | Prisma                                          | Migraciones y tipado                                |
| Validación         | Zod (compartido cliente/servidor)               | Una sola fuente de verdad                           |
| Autenticación      | Better Auth (email + contraseña)                | Sesiones, reset y verificación integrados           |
| Email              | Mailpit (local) / Resend (producción)           |                                                     |
| Tests              | Vitest + Testing Library + Playwright           | Unitarios, integración y E2E                        |
| Offline (fase 9)   | Serwist (service worker) + Dexie (IndexedDB)    | Mejora futura, fuera de la v1.0.0                   |
| Planos (fase 7.5)  | pdf.js + @napi-rs/canvas + sharp, OpenSeadragon | Teselas Deep Zoom servidas solo con sesión          |
| CI                 | GitHub Actions + CodeQL + Dependabot            | Gratis en repo público; activo desde la fase 4.5    |
| Despliegue         | Vercel + Railway + Cloudflare R2 + Resend       | Docker solo en local; ver `docs/DESPLIEGUE.md`      |

### ¿Por qué Next.js "puro" y no una API separada?

Con ~5.000 cables y un único cliente web, una API separada añade complejidad sin beneficio.
La lógica de negocio se aísla en `apps/web/src/server/` y en `packages/*`, sin depender de Next,
así que si en el futuro hace falta una API independiente (app móvil nativa, integraciones),
se crea `apps/api` reutilizando los mismos paquetes.

## Estructura del monorepo

```
buscador-cables/
├── apps/
│   └── web/                      # Next.js
│       ├── src/
│       │   ├── app/              # Rutas (App Router)
│       │   │   ├── (auth)/       # login, forgot-password, reset-password
│       │   │   ├── (app)/        # rutas protegidas: cables, locations, admin
│       │   │   └── api/          # Route Handlers (auth, import/export)
│       │   ├── components/       # UI reutilizable
│       │   ├── features/         # Módulos por dominio (cables, locations, users)
│       │   │   └── cables/
│       │   │       ├── components/
│       │   │       └── actions.ts    # Server Actions (capa fina); las consultas van en server/
│       │   ├── server/           # Lógica de negocio pura (services), permisos
│       │   └── lib/              # auth, env, utilidades
│       └── e2e/                  # Tests Playwright
├── packages/
│   ├── db/                       # Prisma: schema, migraciones, seed, cliente
│   ├── shared/                   # Esquemas Zod, tipos, constantes, normalizadores
│   ├── data/                     # Extracción (y carga) de los datos reales desde los PDFs
│   └── config/                   # eslint, tsconfig, prettier compartidos
├── docs/
├── docker-compose.yml
├── turbo.json
└── pnpm-workspace.yaml
```

Regla de dependencias: `app` → `features` → `server` → `packages/db` y `packages/shared`.
`packages/data` usa `packages/shared` (y `packages/db` para la carga); la app no lo importa.
Nunca al revés. Los componentes cliente no acceden a la base de datos.

## Interfaz: tema oscuro

Decisión del 2026-11-11 (se aplica en la fase 4.5). La app tiene **un único tema, oscuro**:
nada de fondos blancos, sin modo claro ni selector de tema.

- Fondo: gris casi negro con un ligero tono azul, más agradable que el negro puro.
- Texto: gris muy claro, no blanco puro (cansa menos la vista).
- Acento: **azul** para botones, enlaces y foco.
- El **verde esmeralda queda reservado** para "conectado / correcto", el ámbar para estados
  intermedios y el rojo para errores y retirados. Por eso el acento no es verde: en la fase 5
  los estados se distinguen de los botones a simple vista.

Los tokens se definen en `apps/web/src/app/globals.css` (formato `oklch`, compatible con
shadcn/ui). Los valores hex son aproximados, solo de referencia.

| Token                  | Uso                               | `oklch`           | ≈ Hex     |
| ---------------------- | --------------------------------- | ----------------- | --------- |
| `--background`         | Fondo de la página                | `0.19 0.012 255`  | `#101419` |
| `--card`, `--popover`  | Tarjetas, diálogos, menús         | `0.225 0.014 255` | `#171c22` |
| `--muted`, `--accent`  | Filas alternas, hover, secundario | `0.27 0.016 255`  | `#21272e` |
| `--border`, `--input`  | Bordes y campos                   | `0.34 0.018 255`  | `#323941` |
| `--foreground`         | Texto principal                   | `0.93 0.008 255`  | `#e4e8ed` |
| `--muted-foreground`   | Texto secundario                  | `0.72 0.015 255`  | `#9ea5ae` |
| `--primary`, `--ring`  | Botones, enlaces, foco (azul)     | `0.70 0.14 245`   | `#46a6ef` |
| `--primary-foreground` | Texto sobre el azul               | `0.17 0.02 255`   | `#091018` |
| `--success` (nuevo)    | Conectado, activo, correcto       | `0.74 0.15 162`   | `#30c78d` |
| `--warning` (nuevo)    | Estados intermedios               | `0.80 0.14 80`    | `#edb345` |
| `--destructive`        | Errores, bajas, retirados         | `0.68 0.19 25`    | `#f75d59` |
| `--laid` (fase 13)     | Tendido                           | `0.66 0.18 262`   | `#528dff` |
| `--pending` (fase 13)  | Falta, no tendido o sin datos     | `0.70 0.20 325`   | `#da6ae1` |

Contraste calculado (WCAG): texto principal sobre el fondo 15:1; texto secundario 7,4:1;
azul sobre el fondo 7:1; texto sobre el botón azul 7,2:1; verde 8,5:1; ámbar 9,7:1; rojo
5,9:1; tendido 5,8:1; falta 6,3:1. Todo supera el mínimo AA (4,5:1). Los valores finales se ajustan al aplicarlos si alguna
pantalla lo pide, sin bajar de AA.

**Colores de estado (fase 13).** Cada estado tiene el mismo color en toda la web: etiquetas,
recorrido, marcas del plano, leyendas, panel y actividad. Azul (`laid`) = tendido; violeta
(`pending`) = falta, no tendido o sin datos; ámbar (`warning`) = a medias (tendido parcial,
conectado en una punta, punta suelta); verde (`success`) = conectado o timbrado correcto; rojo
(`destructive`) = retirado o timbrado con fallo. Azul y violeta se eligieron para destacar sobre
los planos, que son blancos con bandejas verdes y cian; en el plano cada marca es solo un borde
de su color, sin relleno, para que se siga leyendo lo que hay debajo. La correspondencia estado → color está en un solo
sitio, `features/cables/status-tones.ts`, y todo lo demás la usa.

Reglas:

- En los componentes, solo tokens (`bg-card`, `text-muted-foreground`, `text-success`…), nunca
  colores fijos de Tailwind (`bg-white`, `text-black`, `text-emerald-600`). Un test lo vigila.
- `color-scheme: dark` en `:root`, para que el navegador pinte oscuros los controles nativos
  (scroll, selectores de fecha, autocompletado).

## Modelo de datos

> La fuente de verdad es `packages/db/prisma/schema.prisma`; lo de abajo es el diseño
> original. Diferencias importantes: todas las referencias usan `ON DELETE RESTRICT`, la tabla
> `cable_event` rechaza `UPDATE` y `DELETE` mediante un trigger, y `cable.code` tiene un índice
> GIN trigram (`pg_trgm` lo crea la propia migración).

```prisma
enum Role { ADMIN SUPERVISOR TECHNICIAN VIEWER }

enum InstallationStatus { UNVERIFIED NOT_LAID PARTIALLY_LAID LAID RETIRED } // fase 14
enum ConnectionStatus  { DISCONNECTED ORIGIN_ONLY DESTINATION_ONLY CONNECTED }
enum LocationType      { PLANT AREA UNIT SITE }                // central, área, reactor/unidad, sitio

model User {
  id        String   @id @default(cuid())
  name      String
  email     String   @unique
  role      Role     @default(VIEWER)
  active    Boolean  @default(true)
  // + tablas de sesión/cuenta/verificación que genera Better Auth
  events    CableEvent[]
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model Location {
  id       String       @id @default(cuid())
  name     String                       // "Reactor X", "Sitio XZ"
  code     String       @unique         // "R-X", "S-XZ"
  type     LocationType
  parentId String?
  parent   Location?    @relation("LocationTree", fields: [parentId], references: [id])
  children Location[]   @relation("LocationTree")
  path     String                       // materializado: "/PLANTA/AREA-1/R-X" para filtrar subárbol
  cablesFrom Cable[]    @relation("CableOrigin")
  cablesTo   Cable[]    @relation("CableDestination")
  cablesAt   Cable[]    @relation("CableCurrent")
}

model CableType    { id String @id @default(cuid()) name String @unique  cables Cable[] }   // "Potencia", "Control", "Instrumentación"...
model Color        { id String @id @default(cuid()) name String @unique  hex String?  cables Cable[] }
model Manufacturer { id String @id @default(cuid()) name String @unique  cables Cable[] }

model Cable {
  id                 String   @id @default(cuid())
  code               String   @unique            // normalizado: "SH-50"
  description        String?
  typeId             String?
  colorId            String?
  manufacturerId     String?
  conductors         Int?                         // nº de conductores
  crossSectionMm2    Decimal? @db.Decimal(8, 2)  // sección
  outerDiameterMm    Decimal? @db.Decimal(8, 2)  // grosor
  lengthM            Decimal? @db.Decimal(10, 2) // longitud
  voltageRating      String?                      // "0,6/1 kV"
  originId           String?                      // de dónde sale
  destinationId      String?                      // a dónde llega
  currentLocationId  String?                      // sin uso desde la fase 14 (se conserva el dato)
  installationStatus InstallationStatus @default(NOT_LAID)
  connectionStatus   ConnectionStatus   @default(DISCONNECTED)
  // Columnas resumen (desnormalizadas) para mostrar/filtrar en la tabla sin joins pesados.
  // Se actualizan en la misma transacción que crea el CableEvent.
  lastAction         CableAction?
  lastActionById     String?
  lastActionAt       DateTime?
  installedById      String?                      // quién lo tendió por última vez
  installedAt        DateTime?
  connectedById      String?                      // quién lo conectó por última vez
  connectedAt        DateTime?
  notes              String?
  version            Int      @default(1)         // control de concurrencia / sync offline
  deletedAt          DateTime?                    // baja lógica
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
  events             CableEvent[]

  @@index([installationStatus, connectionStatus])
  @@index([originId]) @@index([destinationId]) @@index([currentLocationId])
  // + índice GIN trigram sobre code (migración SQL manual)
}

enum CableAction {
  CREATED UPDATED LAID COILED CONNECTED DISCONNECTED MOVED RETIRED CORRECTION DELETED
  // COILED y MOVED ya no se registran (fase 14): solo quedan en eventos antiguos
}

// Registro INMUTABLE de lo que hace cada usuario sobre un cable (nunca se edita ni se borra).
model CableEvent {
  id                String      @id @default(cuid())
  cableId           String
  userId            String                  // quién lo hizo
  action            CableAction
  fromLocationId    String?                 // para MOVED
  toLocationId      String?
  changes           Json                    // { campo: { from, to } }
  notes             String?
  correctsEventId   String?                 // para CORRECTION: evento que corrige
  clientCreatedAt   DateTime?               // hora real en campo (acciones hechas offline)
  createdAt         DateTime    @default(now())

  @@index([cableId, createdAt])
  @@index([userId, createdAt])
  @@index([action, createdAt])
}
```

### Datos reales del proyecto (fase 7)

Añadido el 2026-11-13 para cargar los listados y planos del proyecto (estructura en
`docs/DATOS-PROYECTO.md`). Resumen; el detalle está en `schema.prisma`:

- `Cable` gana el **nivel** (`CableLevel`: `L1` instrumentación, `L2` BT, `L3` BT unipolar,
  `L4` MT), número alternativo, revisión, circuito, composición, esquema, longitud pendiente y
  el documento y la página de donde se cargó.
- **Extremos**: `originEquipment`, `originCubicle`, `originGland`, `originFunctionKks`,
  `originInstallationKks` y `originRoom` (y lo mismo con `destination…`). `originId` y
  `destinationId` siguen apuntando al árbol de ubicaciones (sala o edificio). Los equipos tienen
  índice trigram para buscarlos por subcadena.
- `Tray`: bandeja, tubo o canalización. Código único (`99UXA00L22036`), tipo (`TrayKind`),
  nivel de tensión y cota sacados del código, área, edificio y tamaño. `TrayDrawing` dice en qué
  hojas de plano aparece. El código se interpreta con `parseTrayCode` (`packages/shared`).
- `CableRouteStep`: recorrido **ordenado** de cada cable (`position` ≥ 1). Cada paso guarda el
  texto del listado y, si es una bandeja conocida, la bandeja; en instrumentación, además, el
  tramo (`FIELD` campo / `ROOM` sala).
- **Estados finales (fase 14)**: `NOT_LAID` (no tendido), `PARTIALLY_LAID`, `LAID` y `RETIRED`.
  La migración `final_installation_statuses` pasó «En almacén» y «Enrollado» a `NOT_LAID` y
  quitó los permisos `cable:coil` y `cable:move` de los roles. «Enrollar» y «Mover» ya no
  existen; sus eventos antiguos se siguen leyendo (`installationStatusLabel()` da el texto de
  los estados que ya no existen). `currentLocationId` se conserva, pero nada lo escribe ni lo
  muestra, y no cuenta en los filtros por ubicación.
- Estado `UNVERIFIED` (sin revisar): cables sin datos, que no salen en ningún Excel ni nadie ha
  comprobado en campo. No se conecta hasta que alguien registra cómo está (tendido, tendido a
  medias o retirado); el Excel lo pasa a tendido o no tendido.
- Si un cable de los listados no tiene sala, el equipo de cada extremo cuenta como extremo
  conocido para poder tenderlo (`originId ?? originEquipment` al construir el estado).
- Estado `PARTIALLY_LAID` (tendido parcial) y acción del mismo nombre. `Cable.looseEnd`
  (`ORIGIN`/`DESTINATION`) y `Cable.looseEndTrayId` dicen qué punta quedó suelta y en qué
  bandeja espera; la restricción `cable_loose_end_check` exige que solo un cable tendido a
  medias los tenga. El historial guarda el código de la bandeja, no su id.
- `CableType.code`: código del tipo en el listado eléctrico (`C0802`). Los nombres de los tres
  catálogos son únicos sin distinguir mayúsculas (índice único sobre `lower(name)`).
- `CableEvent.source` (`APP` / `PROJECT_LOAD`): quién escribió el evento, una persona en la
  app o la carga del proyecto. La carga lo usa para no pisar lo que alguien corrigió a mano.
  **La carga del proyecto nunca se ve** (fase 14): `VISIBLE_EVENT_SOURCES` (`packages/shared`)
  dice qué orígenes se muestran, y `Cable.lastActionSource` guarda el de la última acción para
  ocultarla también en la tabla y la ficha. En la interfaz, el filtro «Origen» ofrece «En
  campo» (`people`) y «Todo» (`all`).
- **Inicio del historial** (`HISTORY_START` en `packages/shared`, 17/11/2026 00:00 Madrid):
  lo anterior es la carga inicial (el alta de todos los cables) y se guarda pero no se
  muestra. `historyStart()`, `visibleEventsWhere()` y `visibleLastAction()`
  (`server/activity/history-start.ts`) lo aplican, junto con el origen, en Actividad y el
  panel, el detalle de un movimiento (404), el historial, el filtro «Quién» y la «Última
  acción» de la ficha, y los filtros, la columna y el orden de actividad del buscador. No toca «Cambios en las cuentas» ni la búsqueda del motivo de borrado. La
  variable de entorno `HISTORY_START` lo cambia (los tests de integración la ponen en 1970).
- Los límites de longitud de los textos de un cable (`CABLE_TEXT_LIMITS` en `packages/shared`)
  son los mismos en el formulario y en la carga.

### Planos y timbrado (fase 7.5)

- `DrawingSheet`: hoja de los planos de recorrido (plano, hoja, título, página, tamaño en
  puntos, `imageKey` de sus teselas y `fingerprint`). `TrayDrawing.marks` (JSON validado con
  `drawingMarkSchema` de `packages/shared`) dice dónde está la bandeja en la hoja, y
  `TrayDrawing.sheetId` la enlaza con su `DrawingSheet`.
- Las teselas viven fuera de git (`DRAWINGS_DIR`, por defecto `private-data/drawings`).
  `apps/web/src/server/drawings/store.ts` es la única pieza que sabe dónde están: en local,
  esa carpeta; en producción (`DRAWINGS_S3_*`), un bucket privado de Cloudflare R2 que llena
  `pnpm data:upload` y que la app lee con peticiones firmadas (`aws4fetch`). Qué hojas hay lo
  dice el manifiesto del bucket, que cada instancia relee una vez por minuto. La ruta
  `GET /api/drawings/<clave>.dzi` y `…/<clave>_files/<nivel>/<x>_<y>.webp` solo acepta esas
  dos formas de ruta. El descriptor (`.dzi`) siempre comprueba la sesión y deja una cookie
  firmada de 10 minutos (`drawing_access`, `HttpOnly`, solo para `/api/drawings`, se borra al
  cerrar sesión); las teselas solo comprueban esa firma, sin consultar la base cada una
  (`server/drawings/access.ts`). Todo va `private` y con `ETag`, y el 304 llega después de
  comprobar el acceso. El descriptor y la imagen de un cable van con `no-cache` (el navegador
  pregunta siempre); las teselas, con `max-age` de un día, porque cada una era una función de
  Vercel en cada movimiento del plano y se llevaban casi la mitad de la CPU. Al cerrar sesión,
  la respuesta lleva `Clear-Site-Data: "cache"` y el navegador las olvida.
  Si hay hojas cargadas sin imagen, el inicio del administrador lo avisa.
- El visor es OpenSeadragon (BSD), cargado solo en el navegador: zoom con rueda, dos dedos o
  teclado (flechas, + y −, 0; sin girar ni voltear), pantalla completa y marcas superpuestas
  en HTML. Es `role="application"`, con la ayuda de las teclas para los lectores de pantalla. Cada marca es un marco en coordenadas del
  plano (ajustado al texto que marca, con `w`/`h` guardados en la extracción); la flecha y el
  número van a tamaño fijo en pantalla.
- Enlaces: `apps/web/src/lib/links.ts` dice a dónde lleva cada cosa (ubicación → su página,
  equipo → su página (fase 11), nivel → el buscador filtrado, bandeja → su ficha), para que todas las páginas
  enlacen igual.
- `Cable.testStatus` (`NOT_TESTED`, `TESTED_OK`, `TESTED_FAILED`) y la acción `TESTED`
  ("Timbrar", permiso `cable:test` para técnico, supervisor y administrador). Es
  independiente del tendido y la conexión: tender o conectar no lo cambian; solo otro
  timbrado o una corrección. Un fallo exige una nota.
- Una punta suelta en una bandeja que no está en el recorrido previsto se acepta si quien la
  registra lo confirma (`confirmOffRoute`); las correcciones del supervisor no lo piden.

### Conexionado (fase 11)

- `CableWire`: un hilo del cable (`position`, `wire`, `colour`) con regletero y borna en cada
  punta (`originBlock`, `originPoint`, `destinationBlock`, `destinationPoint`) y lo que dice el
  listado en los campos `pdf…`. Una celda está «corregida en campo» si difiere de su `pdf…`.
  `CableJumper`: puentes del listado eléctrico, solo lectura. `Cable.wiringRevision`.
- Modo editar: `editWiringAction` (Server Action) → `server/cables/wiring.ts`. Permiso
  `cable:wiring` (técnico, supervisor, administrador), Zod (`wiringEditSchema`: texto de hasta
  120 caracteres sin caracteres de control ni `<>`), la `version` del cable que abrió el
  usuario y la misma lista de hilos que en la base; si no, conflicto. Bornas repetidas en una
  punta (`findDuplicateTerminals`, solo las que tocan un hilo cambiado) no se guardan sin
  `confirmDuplicates`. Todo en una transacción: los hilos, `version + 1` y un único
  `CableEvent` `WIRING_EDITED` con una entrada por celda (`wire.<n>.<campo>`).
- Actividad: `describeWiringEdit` resume el evento en una línea; `/activity/[id]` enseña cada
  celda. Cualquier usuario con sesión la puede abrir, igual que el historial de la ficha.
- Hoja original: imagen única `cable_<código>.webp` en el almacén de los planos, servida por
  `/api/drawings/<clave>.webp` (solo claves `cable_…`, siempre con sesión) y abierta en el
  mismo visor (`type: "image"`).
- Equipos: `/equipment` (búsqueda por parte del código) y `/equipment/[código]`, con los
  cables por regletero (`server/equipment/group.ts`, funciones puras) y el estado de esa punta.

### Roles y permisos (fase 12)

- El catálogo de permisos es código (`PERMISSIONS`, con su explicación en `PERMISSION_GROUPS`):
  un permiso solo existe si el código lo comprueba. Lo que se edita desde la web es su
  reparto: `Role` (nombre, descripción, `permissions`, `locked`, `system`, `version`) y
  `UserPermissionGrant` (extras de una persona). `User.role` es el id de su rol; los cuatro de
  siempre tienen como id su clave (`ADMIN`…), creados por la migración con los permisos que
  tenían en el código.
- `getCurrentUser` lee en cada petición el rol y los extras y calcula `permissions` con
  `effectivePermissions`: solo permisos conocidos, siempre `cable:read`, y `user:manage` y
  `role:manage` solo para el rol `ADMIN` diga lo que diga la base. Todo `hasPermission` recibe
  a la persona (`{ permissions }`), no un rol.
- Barreras contra subir de nivel: Zod (`roleFormSchema`, `userGrantsSchema` rechazan los
  permisos protegidos), los servicios (`server/roles/service.ts` exige `role:manage`; el rol
  Administrador no se edita), y triggers de la base (`role_protected_permissions`,
  `grant_protected_permissions`) que rechazan esos permisos fuera de `ADMIN` aunque se escriba
  directamente en la base. Las reglas de cuentas ya no usan una escalera de roles: solo quien
  tiene `user:manage` gestiona cuentas.
- Concurrencia: `Role.version` (dos administradores editando el mismo rol no se pisan).
- Auditoría: `UserEvent` admite `PERMISSIONS_CHANGED`, `ROLE_CREATED`, `ROLE_UPDATED` y
  `ROLE_DELETED`, con `roleId` y `details` (rol, permisos añadidos y quitados); `targetId` es
  opcional. Solo la ve quien gestiona cuentas.
- Detalle de un movimiento (`/activity/[id]`): `canSeeCableEvent` (su autor, `activity:view`
  o `cable:read`).

### Excel del día (fase 14)

- **Lector** puro en `packages/shared/src/excel-status.ts`: busca la hoja y las columnas por
  nombre (con alternativas, sin importar mayúsculas, espacios ni tildes) y traduce los estados.
  Lo usa el navegador (`read-excel-file`, solo las hojas que hacen falta) y lo valida el
  servidor. Los metros reales de instrumentación salen de otra hoja, la de las tiradas
  («Table», `readExcelLengths`): de un cable repetido vale la tirada más nueva. La bobina
  estimada del eléctrico sale de su tabla total («Table … TOTAL», que se busca por su forma
  porque la palabra del medio cambia; `findPlannedReelSheet` y `readExcelPlannedReels`).
- **Reglas** puras en `packages/shared/src/excel-import.ts` (`planExcelRow`): qué hace cada fila
  (nuevo, cambio, discrepancia o nada). Una celda vacía no borra datos. Lo marcado por una
  persona antes de la fecha del Excel es discrepancia; el mismo día o después, gana la web.
  El alta de un cable no cuenta como marca; «mantener lo de la web» sí, «aceptar lo del Excel»
  no (el estado vuelve a ser del Excel).
- **Subida por partes**: `startExcelPreview` → `addExcelPreviewPart` (1000 filas, unos 250 KB,
  lejos del límite de una Server Action) → `finishExcelPreview`. Mientras llega
  (`UPLOADING`) no se puede aplicar. Un candado por tipo (`pg_advisory_xact_lock`) evita que
  dos subidas o lotes del mismo Excel se crucen. `startExcelPreview` rechaza un Excel con
  fecha anterior al último aplicado de su tipo.
- **Aplicar por lotes** (`applyExcelBatch`, 200 filas por transacción): cada fila se decide
  otra vez contra la base, por si alguien actuó después de la vista previa.
- Tablas: `ExcelImport` (el Excel, su fecha, quién lo subió y su estado), `ExcelImportRow` (la
  vista previa) y `CableDiscrepancy` (pendientes de revisar). Eventos con origen `EXCEL` y la
  acción `EXCEL_UPDATED`; las decisiones, `EXCEL_REVIEWED`. La carga del proyecto usa el origen
  `PROJECT_LOAD`, que no se muestra.
- **Avisos de lo nuevo**: `User.discrepanciesSeenAt` guarda cuándo abrió cada persona
  «Pendientes de revisar»; el menú y el inicio solo cuentan las discrepancias creadas después
  (por `createdAt`: un Excel que vuelve a contradecir una pendiente la actualiza, pero no la
  hace nueva). La acción que lo marca solo revalida el layout si había algo nuevo.
- **Decidir** (`decideDiscrepancy`): la lista enseña el estado actual del cable y, si cambió
  desde la discrepancia, lo que decía antes. Decidiendo todas a la vez (`blind`) no se acepta
  el Excel en esos cables. En un cable dado de baja no se escribe nada.

### Listados y guardados (fases 15 y 16)

- **Selección** (`components/selection.tsx`): un `SelectionProvider` por lista, fuera de su
  `PendingResults` para que lo elegido sobreviva al cambio de página. «Seleccionar todas» en
  una lista con páginas pide al servidor todos los códigos que cumplen los filtros
  (`searchCableCodes`, `searchTrayCodes`; tope `SELECT_ALL_MAX`). Imprimir usa el diálogo del
  navegador con una hoja que solo enseñan los estilos de impresión (`.printing-selection`).
  La barra admite botones extra (`actions`), que leen lo elegido con `useChosen()`.
- **Guardados**: tablas `SavedFolder` (de una persona, nombre único por persona) y `SavedItem`
  (`kind` + `key`: id del cable, código de la bandeja o del equipo; una vez por carpeta).
  Todo pasa por `server/saved/service.ts`, que filtra siempre por `userId`: no hay permiso
  propio, basta la sesión.
- **Historial de búsquedas** (2026-12-02): tabla `SearchHistory` (persona, buscador
  `SearchScope`, texto, fecha). Cada buscador (inicio, cables, bandejas, equipos, bobinas y
  ubicaciones) guarda las últimas `SEARCH_HISTORY_KEEP` búsquedas de cada persona, una vez cada
  texto sin distinguir mayúsculas, y se borran con la cuenta. `SearchHistoryInput` enseña las
  `SEARCH_HISTORY_SHOWN` (6) más recientes bajo el buscador al tocarlo, filtradas por lo escrito (`matchSearchHistory`): tocar una la
  busca, la flecha la pone en el buscador sin buscar y la ✕ la quita. Se piden la primera vez que
  se toca el buscador, no con la página, y se guardan al enviar su formulario. Están en la cuenta
  y no en el navegador: se ven en cualquier dispositivo, y en una tableta compartida cada uno
  ve solo las suyas.
- **Borrar lo escrito en un buscador** (2026-12-03): todos los buscadores usan `SearchInput`,
  con su propia ✕ mientras hay texto, igual en todos los navegadores (la del navegador solo salía
  en Chrome y Edge, y se ocultó en `globals.css`). Vacía el campo como si se escribiera
  (`onChange`), sin enviar el formulario; con historial, vuelven a salir todas las recientes.
- **Textos largos en el móvil** (2026-12-03): una rejilla sin columnas en el móvil
  (`grid sm:grid-cols-2`) tiene una columna `auto`, que crece hasta lo que mide su texto más largo en
  una línea (`truncate`, un `select`, un código sin espacios) y ensancha la página. Por eso toda
  rejilla empieza por `grid-cols-1` y sus columnas flexibles son `minmax(0,1fr)`, no `1fr`; un
  texto con `truncate` dentro de un `flex` lleva `min-w-0`, y los códigos sin espacios en las
  tarjetas, `break-words`. El E2E de móvil lo comprueba con una descripción y un equipo largos.
- **Filtros con buscador** (`SearchableSelect`): abiertos, llevan el borde de foco, como un
  select nativo (el foco está en su buscador), y su buscador tiene la ✕ para borrar lo escrito.

### Interfaz y metros (fase 17)

- **Cajas de las fichas** (`Section` en `components/detail.tsx`): una sola caja con el título
  como cabecera. «Seleccionar» (`SelectionControl`) va lo primero dentro de la caja, con su
  `SelectionProvider` alrededor, y al pulsarlo se convierte en «Seleccionar todas (N)» en el
  mismo sitio y tamaño: la lista no salta. La barra de lo elegido y su hueco se pintan al
  final del `body` (portal): ningún margen de la página la despega del borde.
- **Una sola «Actividad»** (`/activity`): con `activity:view` se filtra por persona («Yo»
  primero, `features/activity/people.ts`); sin él, el servidor fija `actor` a la persona.
  `/activity/me` redirige conservando los filtros.
- **Metros** (`server/meters/service.ts`, `/meters`): consultas SQL agregadas sobre `cable`.
  Lo tendido solo cuenta cables `LAID` con `lengthM` (con `actualLengthM` si lo hay), para
  comparar con el mismo conjunto que lo previsto; los retirados y dados de baja no cuentan. El
  área de un cable es la de su origen o, si no lo trae, la de la primera bandeja de su
  recorrido. Umbrales y textos de la desviación en `packages/shared/src/meters.ts`. Las
  bobinas tienen su página desde la fase 18.
- **Pestañas en forma de pastilla**: `components/tab-links.tsx` (Metros, vista previa del
  Excel, Pendientes de revisar y Catálogos).
- `effect` forzado a ≥ 3.22.1 en `pnpm-workspace.yaml` (GHSA-7589-6fvf-x4pw, llega por
  Prisma): quitar el override cuando Prisma lo traiga por sí mismo.

### Bobinas (fase 18)

- **Lectores** puros en `packages/shared/src/excel-reels.ts`: `readExcelReels` (seguimiento y
  lista de almacén, unidas por `reelKey`) y `readExcelReelPulls` (la hoja de tiradas). Columnas
  por nombre; las cabeceras que cambian de palabra («… TAG NUMBER») se buscan por patrón.
- **Subida**: las bobinas van en `startExcelPreview` (`ExcelImport.reels`, JSON validado) con el
  número de tiradas que llegarán (`reelPullCount`); las tiradas, por partes
  (`addExcelReelPullsPart`, a `reel_pull`). `finishExcelPreview` comprueba que han llegado
  todas. Las bobinas nunca bloquean el Excel: sin sus hojas, `reels` y `reelPullCount` son null.
- **Al aplicar** (`server/reels/apply.ts`, en el último lote): las bobinas sustituyen a las de su
  tipo conservando su id (`@@unique([kind, key])`) y se borran las tiradas de los Excel
  anteriores de su tipo. Solo cuentan las tiradas de Excel aplicados.
- **Cruce** al consultar (`server/reels/service.ts` y `packages/shared/src/reels.ts`): cada
  tirada busca su bobina (`createPullReelFinder`) y su cable (`pullCableCode`: el tramo, si no
  el código); los pendientes salen de la bobina estimada (`createReelMatcher`,
  `pendingByReel`). El tipo de un cable sale de su nivel (L1 instrumentación) o, sin nivel, de
  su último evento del Excel.
- Páginas `/reels` y `/reels/[id]`; la ficha del cable enlaza sus bobinas
  (`reelLinksOfCable`).

### Dónde está cada equipo (fase 19)

- **Sala**: `getEquipment` junta las ubicaciones de los extremos de sus cables que acaban en él.
- **Plano**: `drawnTags` (`packages/data/src/parse/drawing-marks.ts`) lee los códigos de planta
  de cada hoja con su posición; `buildEquipment` (`extract/equipment.ts`) los cruza con los
  equipos de los listados (exacto, o el instrumento más largo que empieza el código) y deja
  `equipment.json`. `data:load` lo sustituye entero en `equipment_drawing`, enlazado a
  `drawing_sheet`.
- **Red marks** (`render/render-red-marks.ts`): un PDF por plano en
  `private-data/source/redmarks/`. `alignPage` busca giro, escala y desplazamiento (en grueso y
  luego en fino) con la proporción de líneas del escaneo que caen sobre las de la hoja; exige
  `MIN_FIT` y ganar a las hojas vecinas por `MIN_MARGIN`. Las teselas van a `<clave>_redmarks`
  con el tamaño de la hoja; `renderSheets` no las borra (`isRedMarksKey`) y `data:upload` las
  sube como cualquier hoja. La web sabe si existen por el manifiesto (`redMarksOf`), sin tocar
  la base, y `DrawingViewer` enseña el selector cuando recibe `redMarksKey`.

## Marca, cargas y avisos

- **Logo** (una lupa cuyo mango es un cable con su conector): `apps/web/public/brand/logo.svg`
  y, igual en código, `components/brand-logo.tsx` (con los tokens del tema). De él salen el
  favicon (`app/favicon.ico`, `app/icon.svg`), el icono de iPhone (`app/apple-icon.png`), los
  del manifiesto (`public/brand/logo-192.png`, `logo-512.png`), el de los correos
  (`public/brand/logo-email.png`) y la imagen al compartir el enlace
  (`app/opengraph-image.png` y `twitter-image.png`, 1200 × 630). Si cambia el logo, se
  regeneran las PNG desde el SVG con `sharp`. Todo esto es público: lo piden el navegador,
  los clientes de correo y WhatsApp o X sin sesión (`PUBLIC_PATHS`).
- **Cargas:** cada sección tiene su `loading.tsx` con el logo y un anillo que gira
  (`BrandLoader`, sin girar si se prefiere menos movimiento) y cajas translúcidas con la
  forma de la página (`Skeleton`, en `components/loading.tsx`).
- **Barra de carga global:** `NavigationProgress` (en el layout de la app) pinta una barra fina
  arriba en cuanto se pulsa un enlace interno o un formulario navega
  (`startNavigationProgress()`), y la quita cuando cambia la URL. Solo se ve si la espera pasa
  de 120 ms, para no parpadear. Así ninguna página parece congelada con una red lenta.
- **Pestañas de la ficha del cable** (`CableViewTabs`): Recorrido y Conexionado son la misma
  página con otro `?vista=`; la pestaña pulsada se marca al momento y el contenido muestra
  «Cargando…» (`PendingListProvider`).
- **Cargas dentro de una página:** `loading.tsx` no sale cuando solo cambian los parámetros de
  la URL (filtrar, ordenar, paginar). Para eso, `components/pending-list.tsx`:
  `PendingListProvider` envuelve el formulario y su lista; los formularios navegan con
  `usePendingNavigation()` (un `router.push` dentro de `startTransition`), la paginación, el
  tamaño de página y las cabeceras de orden con `PendingLink`, y `PendingResults` pone
  «Cargando…» en el lugar de la lista mientras llega la página nueva. Si `PendingResults`
  envuelve varios elementos, lleva el `space-y-*` que tenía el contenedor.
- **Barras de las listas:** `ListToolbar` (`components/list-toolbar.tsx`) es la barra común de
  Ubicaciones, Bandejas y Equipos: búsqueda, orden, filtros (select o casilla), «Buscar»,
  «Limpiar» y recuento. `FilterForm` sigue para los filtros en rejilla (historial, usuarios,
  ficha de un equipo). Las dos son GET que funcionan sin JavaScript, con campos no
  controlados: una `key` con los valores de la URL los reinicia al «Limpiar» o al volver
  atrás. El filtrado de Ubicaciones es una función pura (`filterLocationTree`,
  `sortLocationTree` en `@cables/shared`) sobre el árbol que ya se carga entero.
- **Contraseñas:** todos los campos usan `PasswordInput`, con un ojo para ver lo escrito.
- **Lo pendiente, a la vista:** quien gestiona usuarios ve en el menú, junto a «Usuarios»,
  cuántas solicitudes de cuenta nuevas esperan aprobación, y un punto en el botón del menú del
  móvil; también el aviso del inicio. Solo cuentan las pedidas desde que abrió «Usuarios»
  (`User.accountsSeenAt`, con la misma idea que `discrepanciesSeenAt` pero su propio campo: ver
  una página no da por visto lo de la otra). En «Usuarios» se ven siempre todas las pendientes.

### Correos y avisos

Todos con el mismo aspecto (`lib/email-templates.ts`): logo y nombre arriba, tarjeta clara,
los datos importantes en una tabla, un botón y versión en texto. Quién recibe qué lo decide
`server/account-notifications.ts`:

| Qué pasa                                        | A quién                           | Qué lleva                                                |
| ----------------------------------------------- | --------------------------------- | -------------------------------------------------------- |
| Alguien pide una cuenta                         | La persona                        | Enlace para confirmar el correo (24 h)                   |
| Confirma el correo y queda pendiente            | Los administradores activos       | Nombre, correo, cuándo la pidió, cuántas esperan, enlace |
| Intenta registrarse con un correo que ya existe | El dueño de ese correo            | Enlace para restablecer la contraseña                    |
| Un administrador aprueba la cuenta              | La persona                        | Bienvenida, su rol y qué puede hacer, enlace para entrar |
| Un administrador da de alta a alguien           | La persona                        | Bienvenida, rol, cómo cambiar la contraseña temporal     |
| Cambia el rol                                   | La persona                        | Rol de antes y de ahora y qué puede hacer                |
| Alguien pasa a ser administrador                | Los demás administradores activos | Quién, quién lo hizo, enlace a la auditoría              |
| Se desactiva o se reactiva una cuenta           | La persona                        | Qué significa y qué hacer                                |
| Pide restablecer la contraseña                  | La persona                        | Enlace (1 h, un solo uso)                                |
| La contraseña cambia                            | La persona                        | Aviso de seguridad: si no fue ella, qué hacer            |

**Sin correo, a propósito:** el trabajo de campo con los cables (tender, conectar, timbrar…)
está en la actividad y el historial: un correo por movimiento sería ruido. Tampoco los
inicios de sesión ni la limpieza diaria. Un administrador desactivado nunca recibe avisos.
Si un envío falla, el cambio se hace igual y el fallo queda en el log (`scope: "email"`).

## Seguridad

- Contraseñas con hash (gestionado por Better Auth, scrypt/argon2).
- Tokens de recuperación de un solo uso, con caducidad y almacenados con hash.
- La respuesta de "olvidé mi contraseña" es siempre la misma, exista o no el email (no revela usuarios).
- Cualquiera puede **pedir** una cuenta, con verificación de email obligatoria, pero no entra
  hasta que un administrador la **aprueba** en `/admin/users` (decisión del 2026-11-13: la app
  guarda los datos reales del cliente). La cuenta nueva es `VIEWER` e inactiva (lo fuerza un
  hook en el servidor, el cliente no puede elegir rol ni estado); `User.approvedAt` distingue
  "pendiente de aprobación" de "desactivada". Al confirmar el correo se avisa a los
  administradores, y al aprobarla, al usuario. El administrador elige el rol al aprobarla
  (nunca uno superior al suyo), con la guía de roles (`ROLE_DESCRIPTIONS`) a la vista.
  Registrarse con un correo que ya existe da la misma respuesta y solo avisa por correo al
  dueño real.
- Una solicitud que no se aprueba se puede **ignorar** (`ignoredAt`: deja de avisar y queda en
  «Solicitudes ignoradas», se puede aprobar o bloquear) o **bloquear** (`blockedAt`: no entra ni
  avisa a los administradores, y el correo sigue ocupado, así que no puede volver a pedir cuenta
  con él). Desbloquear la deja otra vez pendiente. No se borra: una cuenta con historial no se
  puede borrar, y borrarla dejaría libre el correo. A la persona no se le envía nada: para ella,
  una ignorada sigue «pendiente de aprobación» y una bloqueada, «desactivada». El estado sale de
  `accountRequestOf` (`@cables/shared`) y los cambios, de `server/users/requests.ts`.
- Auditoría de cuentas: cada alta, aprobación, cambio de rol, desactivación o reactivación, y
  cada solicitud ignorada, bloqueada o desbloqueada, queda en `UserEvent` (quién, a quién, roles), en la misma transacción que el cambio. Un
  trigger rechaza `UPDATE` y `DELETE`, como en `cable_event`.
- Las cuentas pendientes o desactivadas no pueden abrir sesión (hook `session.create.before`).
- Las sesiones acaban el domingo a las 00:00 (Madrid), la misma hora para todos, y no se alargan
  al usar la web (`disableSessionRefresh`); quien entra a menos de 12 horas de ese domingo sigue
  hasta el siguiente (`lib/session-expiry.ts`). Decidido el 2026-11-20 para no pedir la
  contraseña a diario.
- Nadie cambia su propio nombre, correo o imagen: el historial enseña el nombre actual de
  quien hizo cada cosa, así que `POST /api/auth/update-user` se rechaza (hook
  `user.update.before`). Los nombres los fija el registro o un administrador.
- Toda Server Action / Route Handler valida la sesión, el rol y la entrada (Zod) en el servidor.
  Los cargadores que comparten `generateMetadata` y la página pasan por `whenSignedIn`: el
  proxy solo comprueba que exista la cookie.
- Límite de intentos en los endpoints de autenticación, con contadores en base de datos (tabla
  `rateLimit`), en dos niveles:
  - **por IP**: 30 inicios de sesión por minuto (toda la planta comparte IP), 3 registros y 3
    peticiones de recuperación;
  - **por cuenta**: 10 contraseñas incorrectas seguidas bloquean ese correo 15 minutos, venga
    de la IP que venga, exista o no la cuenta (`server/login-throttle.ts`).

  La IP sale solo de las cabeceras de `AUTH_IP_HEADERS`, las que pone el proxy de delante
  sustituyendo lo que mande el cliente (en Vercel, `x-real-ip`). Cada día, Vercel Cron llama a
  `/api/cron/cleanup` (con `CRON_SECRET`), que borra tokens de verificación y sesiones
  caducados y contadores de más de un día.

- La redirección tras el login solo acepta rutas internas, resueltas como las resuelve el
  navegador (`safeNextPath`).
- Cabeceras en todas las rutas: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy` y `X-Robots-Tag: noindex, nofollow` (más `robots.txt`: herramienta
  interna).
- CSP completa en las páginas (`lib/csp.ts`, la pone el proxy): scripts solo de la propia app
  y con el nonce de cada petición (`strict-dynamic`), nada de otros sitios, `frame-ancestors
'none'`, `object-src 'none'`. Por eso todas las páginas se generan en cada petición (el
  layout raíz llama a `connection()`): una página estática no llevaría el nonce.
- Visitas con Vercel Web Analytics (`components/web-analytics.tsx`), solo en Vercel: sin
  cookies, su script sale de la propia web (`/_vercel/insights`) y cada visita se manda sin la
  query ni el `#` (`withoutQuery`), que pueden llevar búsquedas o tokens.
- Logs del servidor en JSON, una línea por evento (`server/log.ts`); los errores no
  controlados llegan por `onRequestError` (`instrumentation.ts`), con la ruta sin la query.
- La app usa en producción un usuario de la base sin propiedad de las tablas ni `TRUNCATE`
  (no puede saltarse los triggers); las migraciones van con otro (`DATABASE_URL_MIGRATE`).
- Ningún secreto en el repositorio; solo `.env.example`. El seed se niega a crear en
  producción el administrador con el correo o la contraseña de ejemplo.
