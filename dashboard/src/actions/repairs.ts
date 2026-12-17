"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth-guard";
import { toNumber, toOptionalString } from "@/lib/lookups";
import { apiClient, ApiError } from "@/lib/api-client";
import { parseImeis } from "@/lib/imei";

function imeisFrom(formData: FormData) {
  return parseImeis(String(formData.get("imeis") ?? ""));
}

// The finish form sends its chosen parts as one JSON field.
function partsFrom(formData: FormData) {
  try {
    const parsed = JSON.parse(String(formData.get("parts") ?? "[]"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function stockUnitIdsFrom(formData: FormData) {
  return formData.getAll("stockUnitIds").map(String).filter(Boolean);
}

export async function createRepair(formData: FormData) {
  const { apiToken } = await requireUser();
  let repair: { id: string; repairNumber: string };
  try {
    repair = await apiClient.post(
      "/repairs",
      {
        imeis: imeisFrom(formData),
        stockUnitIds: stockUnitIdsFrom(formData),
        fault: toOptionalString(formData.get("fault")),
        repairer: toOptionalString(formData.get("repairer")),
        notes: toOptionalString(formData.get("notes")),
      },
      apiToken,
    );
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  revalidatePath("/repairs");
  revalidatePath("/stock");
  redirect(`/repairs/${repair.id}?ok=${encodeURIComponent(`${repair.repairNumber} booked in`)}`);
}

export async function addRepairItems(formData: FormData) {
  const { apiToken } = await requireUser();
  const id = String(formData.get("id") ?? "");
  try {
    await apiClient.post(
      `/repairs/${id}/items`,
      { imeis: imeisFrom(formData), fault: toOptionalString(formData.get("fault")) },
      apiToken,
    );
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  revalidatePath(`/repairs/${id}`);
  revalidatePath("/stock");
  redirect(`/repairs/${id}?ok=Units added`);
}

export async function completeRepairItems(formData: FormData) {
  const { apiToken } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const itemIds = formData.getAll("itemIds").map(String);
  if (!itemIds.length) return { error: "Tick at least one unit." };
  const outcome = String(formData.get("outcome") ?? "REPAIRED");
  try {
    await apiClient.post(
      `/repairs/${id}/complete`,
      {
        itemIds,
        outcome,
        parts: partsFrom(formData),
        labourGbpEach: toNumber(formData.get("labourGbpEach")),
        gradeAfter: toOptionalString(formData.get("gradeAfter")),
      },
      apiToken,
    );
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  revalidatePath(`/repairs/${id}`);
  revalidatePath("/repairs");
  revalidatePath("/stock");
  const label = outcome === "REPAIRED" ? "repaired" : "unrepairable";
  redirect(`/repairs/${id}?ok=${encodeURIComponent(`${itemIds.length} unit(s) marked ${label}`)}`);
}

export async function updateRepair(formData: FormData) {
  const { apiToken } = await requireUser();
  const id = String(formData.get("id") ?? "");
  await apiClient.patch(
    `/repairs/${id}`,
    {
      repairer: toOptionalString(formData.get("repairer")),
      notes: toOptionalString(formData.get("notes")),
    },
    apiToken,
  );
  revalidatePath(`/repairs/${id}`);
  redirect(`/repairs/${id}?ok=Saved`);
}

export async function removeRepairItem(formData: FormData) {
  const { apiToken } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const itemId = String(formData.get("itemId") ?? "");
  try {
    await apiClient.delete(`/repairs/${id}/items/${itemId}`, apiToken);
  } catch (err) {
    if (err instanceof ApiError) redirect(`/repairs/${id}?error=${encodeURIComponent(err.message)}`);
    throw err;
  }
  revalidatePath(`/repairs/${id}`);
  revalidatePath("/stock");
  redirect(`/repairs/${id}?ok=Unit removed from repair`);
}

export async function deleteRepair(formData: FormData) {
  const { apiToken } = await requireUser();
  const id = String(formData.get("id") ?? "");
  try {
    await apiClient.delete(`/repairs/${id}`, apiToken);
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 404) redirect("/repairs");
      redirect(`/repairs/${id}?error=${encodeURIComponent(err.message)}`);
    }
    throw err;
  }
  revalidatePath("/repairs");
  revalidatePath("/stock");
  redirect("/repairs?ok=Repair deleted");
}

// ---- Parts price list ----

function partBody(formData: FormData) {
  const sort = String(formData.get("sortOrder") ?? "").trim();
  return {
    name: String(formData.get("name") ?? "").trim(),
    costGbp: toNumber(formData.get("costGbp")),
    ...(sort ? { sortOrder: Number(sort) } : {}),
  };
}

export async function createRepairPart(formData: FormData) {
  const { apiToken } = await requireUser();
  try {
    await apiClient.post("/repairs/parts", partBody(formData), apiToken);
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  revalidatePath("/repairs/parts");
  redirect("/repairs/parts?ok=Part added");
}

export async function updateRepairPart(formData: FormData) {
  const { apiToken } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const active = formData.getAll("active").map(String);
  try {
    await apiClient.patch(
      `/repairs/parts/${id}`,
      { ...partBody(formData), ...(active.length ? { active: active.includes("1") } : {}) },
      apiToken,
    );
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  revalidatePath("/repairs/parts");
  redirect("/repairs/parts?ok=Part saved");
}

export async function deleteRepairPart(formData: FormData) {
  const { apiToken } = await requireUser();
  const id = String(formData.get("id") ?? "");
  try {
    await apiClient.delete(`/repairs/parts/${id}`, apiToken);
  } catch (err) {
    if (err instanceof ApiError) redirect(`/repairs/parts?error=${encodeURIComponent(err.message)}`);
    throw err;
  }
  revalidatePath("/repairs/parts");
  redirect("/repairs/parts?ok=Part removed");
}
