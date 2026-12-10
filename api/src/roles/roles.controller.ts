import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { PermissionModuleOf } from "../permissions/permissions.decorator";
import { RolesService } from "./roles.service";
import { CreateRoleDto, UpdateRoleDto } from "./dto/role.dto";

@Controller("roles")
@UseGuards(JwtAuthGuard)
@PermissionModuleOf("users")
export class RolesController {
  constructor(private roles: RolesService) {}

  @Get()
  list() {
    return this.roles.list();
  }

  @Get("modules")
  modules() {
    return this.roles.modules();
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.roles.get(id);
  }

  @Post()
  create(@Body() dto: CreateRoleDto) {
    return this.roles.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateRoleDto) {
    return this.roles.update(id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.roles.remove(id);
  }
}
