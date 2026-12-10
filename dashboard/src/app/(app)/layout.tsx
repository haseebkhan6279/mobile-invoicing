import { AppShell } from "@/components/app-shell";
import { getMe } from "@/lib/auth-guard";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const me = await getMe();
  return (
    <AppShell
      userName={me.name || me.email || "Staff"}
      roleName={me.role?.name ?? "No role"}
      permissions={me.permissions}
    >
      {children}
    </AppShell>
  );
}
