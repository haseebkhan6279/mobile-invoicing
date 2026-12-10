import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { PermissionModuleOf } from "../permissions/permissions.decorator";
import { UsersService } from "./users.service";
import { CreateUserDto, UpdateUserDto } from "./dto/user.dto";

type AuthedRequest = { user: { id: string } };

@Controller("users")
@UseGuards(JwtAuthGuard)
@PermissionModuleOf("users")
export class UsersController {
  constructor(private users: UsersService) {}

  @Get()
  list() {
    return this.users.list();
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.users.get(id);
  }

  @Post()
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateUserDto, @Req() req: AuthedRequest) {
    return this.users.update(id, dto, req.user.id);
  }

  @Delete(":id")
  remove(@Param("id") id: string, @Req() req: AuthedRequest) {
    return this.users.remove(id, req.user.id);
  }
}
