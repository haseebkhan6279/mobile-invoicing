// Mirror of api/src/permissions/modules.ts, plus the module → route mapping the
// dashboard uses to filter the nav and gate pages. The API is the real enforcement;
// this only keeps people from landing on screens they can't use.
export const PERMISSION_MODULES = [
  { key: "dashboard", label: "Dashboard", routes: ["/"] },
  { key: "suppliers", label: "Suppliers", routes: ["/suppliers"] },
  { key: "purchase_orders", label: "Purchase orders", routes: ["/purchase-orders"] },
  { key: "stock", label: "Stock", routes: ["/stock"] },
  { key: "customers", label: "Customers", routes: ["/customers"] },
  { key: "invoices", label: "Invoices", routes: ["/invoices"] },
  { key: "returns", label: "Returns / RMA", routes: ["/returns"] },
  { key: "shipments", label: "Shipments", routes: ["/shipments"] },
  { key: "repairs", label: "Repairs", routes: ["/repairs"] },
  { key: "search", label: "Search", routes: ["/search"] },
  { key: "attachments", label: "Attachments", routes: ["/attachments"] },
  { key: "activity_logs", label: "Log analytics", routes: ["/log-analytics"] },
  { key: "settings", label: "Settings (grades & colors)", routes: ["/settings"] },
  { key: "users", label: "Users & roles", routes: ["/settings/users", "/settings/roles"] },
] as const;

export type PermissionModule = (typeof PERMISSION_MODULES)[number]["key"];
export const PERMISSION_ACTIONS = ["view", "create", "edit", "delete"] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];
export type ModuleGrant = Record<PermissionAction, boolean>;
export type PermissionMap = Record<PermissionModule, ModuleGrant>;

export type Me = {
  id: string;
  email: string;
  name: string;
  role: { id: string; name: string; isAdmin: boolean } | null;
  permissions: PermissionMap;
};

export function can(
  perms: PermissionMap | null | undefined,
  module: PermissionModule,
  action: PermissionAction = "view",
) {
  return Boolean(perms?.[module]?.[action]);
}

const routeTable = PERMISSION_MODULES.flatMap((m) =>
  m.routes.map((route) => ({ route, module: m.key as PermissionModule })),
).sort((a, b) => b.route.length - a.route.length);

// Longest matching route prefix wins, so /settings/users maps to "users", not "settings".
export function moduleForPath(pathname: string): PermissionModule | null {
  for (const { route, module } of routeTable) {
    if (route === "/" ? pathname === "/" : pathname === route || pathname.startsWith(`${route}/`)) {
      return module;
    }
  }
  return null;
}
