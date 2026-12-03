/** Datos conocidos que la preparación global carga en `cables_e2e`. */

export const PASSWORD = "E2e-Clave-Segura-1";

export const USERS = {
  admin: { name: "Ada Admin", email: "admin@e2e.test", role: "ADMIN" },
  supervisor: { name: "Sara Supervisora", email: "supervisora@e2e.test", role: "SUPERVISOR" },
  technician: { name: "Tomás Técnico", email: "tecnico@e2e.test", role: "TECHNICIAN" },
  viewer: { name: "Vera Consulta", email: "consulta@e2e.test", role: "VIEWER" },
} as const;

export type UserKey = keyof typeof USERS;

/**
 * Usuario solo para el test de "olvidé mi contraseña": restablecerla cierra todas sus
 * sesiones, así que no puede ser uno de los que guardan sesión en `auth.setup.ts`.
 */
export const RECOVERY_USER = {
  name: "Rita Recupera",
  email: "recupera@e2e.test",
  role: "VIEWER",
} as const;

/**
 * Usuario solo para «Mi cuenta»: cambia su nombre y su contraseña, y cambiarla cierra sus
 * otras sesiones, así que tampoco puede ser uno de los que guardan sesión.
 */
export const ACCOUNT_USER = {
  name: "Marta Cuenta",
  email: "cuenta@e2e.test",
  role: "TECHNICIAN",
} as const;

export const storageStatePath = (user: UserKey) => `e2e/.auth/${user}.json`;

export const LOCATIONS = {
  plant: { id: "e2e-plant", name: "Planta E2E", code: "E2E" },
  area: { id: "e2e-area", name: "Calderas", code: "E2E-CAL" },
  origin: { id: "e2e-origin", name: "Armario A", code: "E2E-CAL-A" },
  destination: { id: "e2e-destination", name: "Bandeja B", code: "E2E-CAL-B" },
  store: { id: "e2e-store", name: "Almacén", code: "E2E-ALM" },
  yard: { id: "e2e-yard", name: "Patio", code: "E2E-PAT" },
} as const;

/**
 * Cables de partida, con códigos KKS inventados (unidad 99) como los del proyecto. Cada test
 * que modifica uno usa el suyo para no depender del orden.
 */
export const CABLES = {
  search: {
    code: "99XAB10T1-W8001",
    level: "L1",
    status: "LAID",
    connection: "CONNECTED",
    ends: ["99XAB10CT001", "99CXJ11"],
  },
  searchSibling: {
    code: "99XAB10T1-W8002",
    level: "L1",
    status: "NOT_LAID",
    connection: "DISCONNECTED",
    ends: ["99XAB10CT002", "99CXJ11"],
  },
  actions: {
    code: "99XAC10W2001",
    level: "L2",
    status: "NOT_LAID",
    connection: "DISCONNECTED",
    ends: ["99BMA", "99XAC10AP001"],
  },
  supervisor: {
    code: "99XAC10W2002",
    level: "L2",
    status: "LAID",
    connection: "CONNECTED",
    ends: ["99BMA", "99XAC10AP002"],
  },
  // Descripción larga y un equipo con un código largo sin espacios: en el móvil no pueden
  // ensanchar la página (regresión del buscador del inicio y de las tarjetas).
  mobile: {
    code: "99XHA10P1-W8001",
    level: "L1",
    status: "NOT_LAID",
    connection: "DISCONNECTED",
    ends: ["99XHA10CP001-CUADRO-LOCAL-DE-MANDO-BOMBAS-DE-ALIMENTACION", "99CXJ12"],
    description:
      "MANDO Y SEÑALIZACIÓN DEL CUADRO LOCAL DE LAS BOMBAS DE ALIMENTACIÓN DESDE EL ARMARIO DE CONTROL",
  },
  concurrency: {
    code: "99XHA20W2001",
    level: "L2",
    status: "NOT_LAID",
    connection: "DISCONNECTED",
    ends: ["99BMB", "99XHA20AP001"],
  },
  partial: {
    code: "99XLB10W2001",
    level: "L2",
    status: "NOT_LAID",
    connection: "DISCONNECTED",
    ends: ["99BMB", "99XLB10AA101"],
    route: ["99UXA00L22036", "99UXA00L22051"],
  },
  // Already partially laid: the destination end waits in a tray of its route.
  waiting: {
    code: "99XLB20W2001",
    level: "L2",
    status: "PARTIALLY_LAID",
    connection: "ORIGIN_ONLY",
    ends: ["99BMB", "99XLB20AA101"],
    route: ["99UXA00L22036", "99UXB00L22001"],
    looseEnd: "DESTINATION",
    looseTray: "99UXB00L22001",
  },
  // Fase 14: el Excel del día de `e2e/__fixtures__` lo pasa a tendido y conectado en origen.
  excel: {
    code: "99XAE10W2001",
    level: "L2",
    status: "NOT_LAID",
    connection: "DISCONNECTED",
    ends: ["99BMD", "99XAE10AP001"],
  },
  // Fase 14: tendido en la web el 12/11; el Excel del 16/11 dice que no: discrepancia.
  review: {
    code: "99XAE10W2002",
    level: "L2",
    status: "LAID",
    connection: "DISCONNECTED",
    ends: ["99BMD", "99XAE10AP002"],
    laidInWebOn: "2026-11-12T09:00:00Z",
  },
  // Fase 11: tabla de conexionado (hilo, regletero y borna en origen y en destino).
  wiring: {
    code: "99XAD10W2001",
    level: "L2",
    status: "LAID",
    connection: "DISCONNECTED",
    ends: ["99BMC", "99XAD10AP001"],
    // Metros reales y bobina, como los trae el Excel: «Metros» tiene así tablas que enseñar.
    actualLengthM: 150,
    reel: "B-E2E",
    wires: [
      ["BN", "X51", "11", "-", "U1"],
      ["BU", "X51", "12", "-", "V1"],
      ["SH", null, "PE", null, "PE"],
    ],
  },
} as const;

/** Lo que escribiría alguien en planta para encontrar `search` y `searchSibling`: sin guion y en minúsculas. */
export const SEARCH_QUERY = "xab10t1w800";

/** Bandejas inventadas para los recorridos. */
export const TRAYS = ["99UXA00L22036", "99UXA00L22051", "99UXB00L22001"] as const;
