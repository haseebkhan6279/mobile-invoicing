import { ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PATH_METADATA } from "@nestjs/common/constants";
import { AuthGuard } from "@nestjs/passport";
import type { PermissionAction, PermissionMap, PermissionModule } from "../permissions/modules";
import { PERMISSION_MODULES } from "../permissions/modules";
import { AUTH_ONLY_KEY, MODULE_KEY, REQUIRE_KEY } from "../permissions/permissions.decorator";

type Required = { modules: PermissionModule[]; action: PermissionAction };

// Authenticates the bearer token, then enforces the role's module permissions.
// Deny by default: a guarded route with no module mapping is refused, so a new
// controller can't silently ship open to every role.
@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {
  constructor(private reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const ok = (await super.canActivate(context)) as boolean;
    if (!ok) return false;

    const handler = context.getHandler();
    const cls = context.getClass();
    if (this.reflector.getAllAndOverride<boolean>(AUTH_ONLY_KEY, [handler, cls])) return true;

    const required = this.resolve(context);
    if (!required) throw new ForbiddenException("This endpoint has no permission mapping");

    const req = context.switchToHttp().getRequest<{ user?: { permissions?: PermissionMap } }>();
    const perms = req.user?.permissions;
    if (perms && required.modules.some((m) => perms[m]?.[required.action])) return true;

    const label = PERMISSION_MODULES.find((m) => m.key === required.modules[0])?.label ?? required.modules[0];
    throw new ForbiddenException(`You don't have permission to ${required.action} ${label}`);
  }

  private resolve(context: ExecutionContext): Required | null {
    const handler = context.getHandler();
    const explicit = this.reflector.get<Required>(REQUIRE_KEY, handler);
    if (explicit) return explicit;

    const module = this.reflector.getAllAndOverride<PermissionModule>(MODULE_KEY, [
      handler,
      context.getClass(),
    ]);
    if (!module) return null;

    const method = context.switchToHttp().getRequest<{ method: string }>().method.toUpperCase();
    const raw = this.reflector.get<string | string[]>(PATH_METADATA, handler);
    const path = (Array.isArray(raw) ? raw[0] : raw ?? "").replace(/^\/+|\/+$/g, "");

    let action: PermissionAction;
    if (method === "GET" || method === "HEAD") action = "view";
    else if (method === "POST" && path === "") action = "create";
    else if (method === "DELETE" && path === ":id") action = "delete";
    else action = "edit";
    return { modules: [module], action };
  }
}
