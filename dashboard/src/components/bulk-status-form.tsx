"use client";

import { BulkSelectedInputs } from "@/components/list-bulk";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { labelStatus } from "@/lib/status";

export function BulkStatusForm({
  action,
  statuses,
  pendingText = "Updating…",
}: {
  action: (formData: FormData) => Promise<void>;
  statuses: readonly string[];
  pendingText?: string;
}) {
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <BulkSelectedInputs />
      <Select name="status" required defaultValue="" className="h-10 w-48">
        <option value="" disabled>
          Set status…
        </option>
        {statuses.map((status) => (
          <option key={status} value={status}>
            {labelStatus(status)}
          </option>
        ))}
      </Select>
      <SubmitButton size="sm" pendingText={pendingText}>
        Update status
      </SubmitButton>
    </form>
  );
}
