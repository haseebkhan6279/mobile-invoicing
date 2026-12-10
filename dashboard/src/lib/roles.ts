import type { PermissionMap } from "@/lib/permissions";

export type Role = {
  id: string;
  name: string;
  description: string | null;
  isAdmin: boolean;
  userCount: number;
  permissions: PermissionMap;
};

export type UserRow = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  role: { id: string; name: string; isAdmin: boolean } | null;
};
