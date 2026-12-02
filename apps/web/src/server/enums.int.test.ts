import {
  CableAction,
  CableEndSide,
  CableEventSource,
  CableLevel,
  ConnectionStatus,
  ExcelKind,
  InstallationStatus,
  RouteSection,
  SearchScope,
  TrayKind,
} from "@cables/db";
import {
  CABLE_ACTIONS,
  CABLE_END_SIDES,
  CABLE_EVENT_SOURCES,
  CABLE_LEVELS,
  CONNECTION_STATUSES,
  EXCEL_KINDS,
  INSTALLATION_STATUSES,
  ROUTE_SECTIONS,
  SEARCH_SCOPES,
  TRAY_KINDS,
} from "@cables/shared";
import { describe, expect, it } from "vitest";

// The shared constants (Zod schemas, labels, filters) must list exactly the Prisma enum members.
describe("shared constants match the Prisma enums", () => {
  it.each([
    ["InstallationStatus", InstallationStatus, INSTALLATION_STATUSES],
    ["ConnectionStatus", ConnectionStatus, CONNECTION_STATUSES],
    ["CableAction", CableAction, CABLE_ACTIONS],
    ["CableLevel", CableLevel, CABLE_LEVELS],
    ["TrayKind", TrayKind, TRAY_KINDS],
    ["RouteSection", RouteSection, ROUTE_SECTIONS],
    ["CableEndSide", CableEndSide, CABLE_END_SIDES],
    ["CableEventSource", CableEventSource, CABLE_EVENT_SOURCES],
    ["ExcelKind", ExcelKind, EXCEL_KINDS],
    ["SearchScope", SearchScope, SEARCH_SCOPES],
  ])("%s", (_name, prismaEnum, shared) => {
    expect([...shared].sort()).toEqual(Object.values(prismaEnum).sort());
  });
});
