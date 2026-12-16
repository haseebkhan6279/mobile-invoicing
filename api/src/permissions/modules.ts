// The single list of permission modules. Each maps to one area of the app; the
// dashboard keeps a mirror of this list (dashboard/src/lib/permissions.ts) that also
// maps each module to its routes. Keys are stored in RolePermission.module, so never
// rename one in place — add a new key and migrate the rows.
export const PERMISSION_MODULES = [
  { key: "dashboard", label: "Dashboard" },
  { key: "suppliers", label: "Suppliers" },
  { key: "purchase_orders", label: "Purchase orders" },
  { key: "stock", label: "Stock" },
  { key: "customers", label: "Customers" },
  { key: "invoices", label: "Invoices" },
  { key: "returns", label: "Returns / RMA" },
  { key: "shipments", label: "Shipments" },
  { key: "repairs", label: "Repairs" },
  { key: "search", label: "Search" },
  { key: "attachments", label: "Attachments" },
  { key: "activity_logs", label: "Log analytics" },
  { key: "settings", label: "Settings (grades & colors)" },
  { key: "users", label: "Users & roles" },
] as const;

export type PermissionModule = (typeof PERMISSION_MODULES)[number]["key"];
export const MODULE_KEYS = PERMISSION_MODULES.map((m) => m.key) as PermissionModule[];

export const PERMISSION_ACTIONS = ["view", "create", "edit", "delete"] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export type ModuleGrant = Record<PermissionAction, boolean>;
export type PermissionMap = Record<PermissionModule, ModuleGrant>;

type PermissionRow = {
  module: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

export function emptyGrant(): ModuleGrant {
  return { view: false, create: false, edit: false, delete: false };
}

// Resolve a role (or no role) into a full module → action map. Admin roles get
// everything; a create/edit/delete grant implies view, since you can't act on what
// you can't open.
export function buildPermissionMap(
  role: { isAdmin: boolean; permissions: PermissionRow[] } | null | undefined,
): PermissionMap {
  const map = {} as PermissionMap;
  for (const key of MODULE_KEYS) {
    map[key] = role?.isAdmin
      ? { view: true, create: true, edit: true, delete: true }
      : emptyGrant();
  }
  if (!role || role.isAdmin) return map;
  for (const row of role.permissions) {
    if (!(MODULE_KEYS as string[]).includes(row.module)) continue;
    const acts = row.canCreate || row.canEdit || row.canDelete;
    map[row.module as PermissionModule] = {
      view: row.canView || acts,
      create: row.canCreate,
      edit: row.canEdit,
      delete: row.canDelete,
    };
  }
  return map;
}
