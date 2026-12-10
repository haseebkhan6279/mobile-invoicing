"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth-guard";
import { apiClient, ApiError } from "@/lib/api-client";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const back = (path: string, err: ApiError) => redirect(`${path}?error=${encodeURIComponent(err.message)}`);

export async function createUser(formData: FormData) {
  const { apiToken } = await requireUser();
  try {
    await apiClient.post(
      "/users",
      {
        name: str(formData, "name"),
        email: str(formData, "email"),
        password: String(formData.get("password") ?? ""),
        roleId: str(formData, "roleId") || null,
      },
      apiToken,
    );
  } catch (err) {
    if (err instanceof ApiError) back("/settings/users", err);
    throw err;
  }
  revalidatePath("/settings/users");
  redirect("/settings/users?ok=User added");
}

export async function updateUser(formData: FormData) {
  const { apiToken } = await requireUser();
  const id = str(formData, "id");
  const password = String(formData.get("password") ?? "");
  const body: Record<string, unknown> = {
    name: str(formData, "name"),
    email: str(formData, "email"),
  };
  if (formData.has("roleId")) body.roleId = str(formData, "roleId") || null;
  if (password) body.password = password;
  try {
    await apiClient.patch(`/users/${id}`, body, apiToken);
  } catch (err) {
    if (err instanceof ApiError) back(`/settings/users/${id}`, err);
    throw err;
  }
  revalidatePath("/settings/users");
  redirect("/settings/users?ok=User saved");
}

export async function deleteUser(formData: FormData) {
  const { apiToken } = await requireUser();
  const id = str(formData, "id");
  try {
    await apiClient.delete(`/users/${id}`, apiToken);
  } catch (err) {
    if (err instanceof ApiError) back(`/settings/users/${id}`, err);
    throw err;
  }
  revalidatePath("/settings/users");
  redirect("/settings/users?ok=User deleted");
}
