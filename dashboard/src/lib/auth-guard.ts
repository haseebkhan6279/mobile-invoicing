import { cache } from "react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { apiClient, ApiError } from "@/lib/api-client";
import { can, type Me, type PermissionAction, type PermissionModule } from "@/lib/permissions";

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id || !session.apiAccessToken) {
    // ?expired=1 tells the proxy this session is unusable, so it renders the
    // sign-in page instead of bouncing back here on the strength of the cookie.
    redirect("/login?expired=1");
  }
  return { ...session.user, apiToken: session.apiAccessToken };
}

// The signed-in user with role and permissions, fetched once per request.
export const getMe = cache(async (): Promise<Me & { apiToken: string }> => {
  const user = await requireUser();
  try {
    const me = await apiClient.get<Me>("/auth/me", user.apiToken);
    return { ...me, apiToken: user.apiToken };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect("/login?expired=1");
    throw err;
  }
});

// For pages and server actions that need a specific permission.
export async function requirePermission(module: PermissionModule, action: PermissionAction = "view") {
  const me = await getMe();
  if (!can(me.permissions, module, action)) redirect("/?error=" + encodeURIComponent("You don't have access to that"));
  return me;
}
