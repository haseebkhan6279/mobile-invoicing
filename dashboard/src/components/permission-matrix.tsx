import { PERMISSION_ACTIONS, PERMISSION_MODULES, type PermissionMap } from "@/lib/permissions";

// Module × action checkboxes, named "<module>.<action>" (read by actions/roles.ts).
export function PermissionMatrix({
  value,
  disabled,
}: {
  value?: PermissionMap;
  disabled?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-theme-sm">
        <thead>
          <tr className="text-left text-theme-xs uppercase tracking-wider text-gray-400">
            <th className="py-2 pr-4 font-medium">Module</th>
            {PERMISSION_ACTIONS.map((a) => (
              <th key={a} className="w-20 py-2 text-center font-medium">
                {a}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {PERMISSION_MODULES.map((m) => (
            <tr key={m.key}>
              <td className="py-2.5 pr-4">
                <div className="font-medium text-gray-800 dark:text-white/90">{m.label}</div>
                <div className="text-theme-xs text-gray-400">{m.routes.join(", ")}</div>
              </td>
              {PERMISSION_ACTIONS.map((a) => (
                <td key={a} className="py-2.5 text-center">
                  <input
                    type="checkbox"
                    name={`${m.key}.${a}`}
                    aria-label={`${m.label}: ${a}`}
                    defaultChecked={value?.[m.key]?.[a] ?? false}
                    disabled={disabled}
                    className="h-4 w-4 accent-brand-500"
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
