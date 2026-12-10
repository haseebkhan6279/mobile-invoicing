import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { buildPermissionMap, PERMISSION_MODULES } from "../permissions/modules";
import { CreateRoleDto, ModulePermissionDto, UpdateRoleDto } from "./dto/role.dto";

const include = { permissions: true, _count: { select: { users: true } } } as const;

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) {}

  // The module list the role editor renders, so the dashboard never drifts from it.
  modules() {
    return PERMISSION_MODULES;
  }

  async list() {
    const roles = await this.prisma.role.findMany({
      include,
      orderBy: [{ isAdmin: "desc" }, { name: "asc" }],
    });
    return roles.map((r) => this.shape(r));
  }

  async get(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id }, include });
    if (!role) throw new NotFoundException("Role not found");
    return this.shape(role);
  }

  async create(dto: CreateRoleDto) {
    const name = dto.name.trim();
    await this.assertNameFree(name);
    const role = await this.prisma.role.create({
      data: {
        name,
        description: dto.description?.trim() || null,
        permissions: { create: this.rows(dto.permissions ?? []) },
      },
    });
    return this.get(role.id);
  }

  async update(id: string, dto: UpdateRoleDto) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException("Role not found");
    if (role.isAdmin && dto.permissions) {
      throw new BadRequestException("The admin role always has full access");
    }
    if (dto.name !== undefined && dto.name.trim() !== role.name) await this.assertNameFree(dto.name.trim(), id);

    await this.prisma.$transaction(async (tx) => {
      await tx.role.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          description: dto.description === undefined ? undefined : dto.description?.trim() || null,
        },
      });
      if (dto.permissions) {
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        await tx.rolePermission.createMany({
          data: this.rows(dto.permissions).map((r) => ({ ...r, roleId: id })),
        });
      }
    });
    return this.get(id);
  }

  async remove(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id }, include });
    if (!role) throw new NotFoundException("Role not found");
    if (role.isAdmin) throw new BadRequestException("The admin role can't be deleted");
    if (role._count.users) {
      throw new BadRequestException(
        `${role._count.users} user(s) still have this role — move them to another role first`,
      );
    }
    await this.prisma.role.delete({ where: { id } });
    return { id };
  }

  private rows(perms: ModulePermissionDto[]) {
    const seen = new Set<string>();
    return perms
      .filter((p) => !seen.has(p.module) && seen.add(p.module))
      .filter((p) => p.view || p.create || p.edit || p.delete)
      .map((p) => ({
        module: p.module,
        canView: p.view || p.create || p.edit || p.delete,
        canCreate: p.create,
        canEdit: p.edit,
        canDelete: p.delete,
      }));
  }

  private async assertNameFree(name: string, exceptId?: string) {
    const clash = await this.prisma.role.findUnique({ where: { name } });
    if (clash && clash.id !== exceptId) throw new ConflictException("A role with that name already exists");
  }

  private shape(role: {
    id: string;
    name: string;
    description: string | null;
    isAdmin: boolean;
    permissions: { module: string; canView: boolean; canCreate: boolean; canEdit: boolean; canDelete: boolean }[];
    _count: { users: number };
  }) {
    return {
      id: role.id,
      name: role.name,
      description: role.description,
      isAdmin: role.isAdmin,
      userCount: role._count.users,
      permissions: buildPermissionMap(role),
    };
  }
}
