"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth-guard";
import { apiClient, ApiError } from "@/lib/api-client";
import { PERMISSION_ACTIONS, PERMISSION_MODULES } from "@/lib/permissions";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const back = (path: string, err: ApiError) => redirect(`${path}?error=${encodeURIComponent(err.message)}`);

// Checkboxes are named "<module>.<action>"; unchecked ones are simply absent.
function readMatrix(formData: FormData) {
  return PERMISSION_MODULES.map((m) => {
    const row: Record<string, unknown> = { module: m.key };
    for (const a of PERMISSION_ACTIONS) row[a] = formData.get(`${m.key}.${a}`) === "on";
    return row;
  });
}

export async function createRole(formData: FormData) {
  const { apiToken } = await requireUser();
  let role: { id: string };
  try {
    role = await apiClient.post<{ id: string }>(
      "/roles",
      {
        name: str(formData, "name"),
        description: str(formData, "description") || null,
        permissions: readMatrix(formData),
      },
      apiToken,
    );
  } catch (err) {
    if (err instanceof ApiError) back("/settings/roles", err);
    throw err;
  }
  revalidatePath("/settings/roles");
  redirect(`/settings/roles/${role.id}?ok=Role created`);
}

export async function updateRole(formData: FormData) {
  const { apiToken } = await requireUser();
  const id = str(formData, "id");
  const body: Record<string, unknown> = {
    name: str(formData, "name"),
    description: str(formData, "description") || null,
  };
  if (formData.get("isAdmin") !== "true") body.permissions = readMatrix(formData);
  try {
    await apiClient.patch(`/roles/${id}`, body, apiToken);
  } catch (err) {
    if (err instanceof ApiError) back(`/settings/roles/${id}`, err);
    throw err;
  }
  revalidatePath("/settings/roles");
  redirect(`/settings/roles/${id}?ok=Role saved`);
}

export async function deleteRole(formData: FormData) {
  const { apiToken } = await requireUser();
  const id = str(formData, "id");
  try {
    await apiClient.delete(`/roles/${id}`, apiToken);
  } catch (err) {
    if (err instanceof ApiError) back(`/settings/roles/${id}`, err);
    throw err;
  }
  revalidatePath("/settings/roles");
  redirect("/settings/roles?ok=Role deleted");
}
