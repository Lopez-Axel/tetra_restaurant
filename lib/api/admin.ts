import { apiFetch } from "@/lib/api/http";
import type { components } from "@/types/api";

type DatabaseResetRequest = components["schemas"]["DatabaseResetRequest"];
type DatabaseResetResponse = components["schemas"]["DatabaseResetResponse"];

export const adminApi = {
  resetDatabase(confirmation: string) {
    const body: DatabaseResetRequest = { confirmation };
    return apiFetch<DatabaseResetResponse>("/admin/reset-database", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
};
