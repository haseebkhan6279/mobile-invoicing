import { SetMetadata } from "@nestjs/common";
import type { PermissionAction, PermissionModule } from "./modules";

export const MODULE_KEY = "perm:module";
export const REQUIRE_KEY = "perm:require";
export const AUTH_ONLY_KEY = "perm:authOnly";

// Class-level: the module a controller belongs to. The action is then derived from
// the route: GET → view, POST on the collection → create, DELETE on ":id" → delete,
// anything else (sub-resource POST/PATCH/DELETE, e.g. payments, lines) → edit.
export const PermissionModuleOf = (module: PermissionModule) => SetMetadata(MODULE_KEY, module);

// Route-level override. With several modules, any one granting the action is enough
// (used for shared pickers, e.g. the customer list on the invoice form).
export const RequirePermission = (
  modules: PermissionModule | PermissionModule[],
  action: PermissionAction,
) => SetMetadata(REQUIRE_KEY, { modules: Array.isArray(modules) ? modules : [modules], action });

// Route-level: any signed-in user, no module check (e.g. /auth/me, activity ingest).
export const AuthenticatedOnly = () => SetMetadata(AUTH_ONLY_KEY, true);
