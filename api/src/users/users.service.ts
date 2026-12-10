import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { hash } from "bcryptjs";
import { PrismaService } from "../prisma/prisma.service";
import { buildPermissionMap } from "../permissions/modules";
import { CreateUserDto, UpdateUserDto } from "./dto/user.dto";

const withRole = { role: { include: { permissions: true } } } as const;
const publicSelect = {
  id: true,
  email: true,
  name: true,
  createdAt: true,
  role: { select: { id: true, name: true, isAdmin: true } },
} as const;

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  // The signed-in user with their role resolved into a module → action map.
  async findWithPermissions(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, include: withRole });
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role ? { id: user.role.id, name: user.role.name, isAdmin: user.role.isAdmin } : null,
      permissions: buildPermissionMap(user.role),
    };
  }

  list() {
    return this.prisma.user.findMany({ select: publicSelect, orderBy: { name: "asc" } });
  }

  async get(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: publicSelect });
    if (!user) throw new NotFoundException("User not found");
    return user;
  }

  async create(dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    if (await this.findByEmail(email)) throw new ConflictException("A user with that email already exists");
    await this.assertRole(dto.roleId);
    return this.prisma.user.create({
      data: {
        email,
        name: dto.name.trim(),
        passwordHash: await hash(dto.password, 10),
        roleId: dto.roleId || null,
      },
      select: publicSelect,
    });
  }

  async update(id: string, dto: UpdateUserDto, actorId: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, include: { role: true } });
    if (!user) throw new NotFoundException("User not found");

    const data: { name?: string; email?: string; passwordHash?: string; roleId?: string | null } = {};
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase();
      const clash = await this.findByEmail(email);
      if (clash && clash.id !== id) throw new ConflictException("A user with that email already exists");
      data.email = email;
    }
    if (dto.password) data.passwordHash = await hash(dto.password, 10);
    if (dto.roleId !== undefined && (dto.roleId || null) !== user.roleId) {
      if (id === actorId) throw new BadRequestException("You can't change your own role");
      await this.assertRole(dto.roleId);
      if (user.role?.isAdmin) await this.assertNotLastAdmin(id);
      data.roleId = dto.roleId || null;
    }
    return this.prisma.user.update({ where: { id }, data, select: publicSelect });
  }

  async remove(id: string, actorId: string) {
    if (id === actorId) throw new BadRequestException("You can't delete your own account");
    const user = await this.prisma.user.findUnique({ where: { id }, include: { role: true } });
    if (!user) throw new NotFoundException("User not found");
    if (user.role?.isAdmin) await this.assertNotLastAdmin(id);
    await this.prisma.user.delete({ where: { id } });
    return { id };
  }

  private async assertRole(roleId?: string | null) {
    if (!roleId) return;
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new BadRequestException("Role not found");
  }

  private async assertNotLastAdmin(userId: string) {
    const others = await this.prisma.user.count({
      where: { id: { not: userId }, role: { isAdmin: true } },
    });
    if (!others) throw new BadRequestException("At least one admin must remain");
  }
}
