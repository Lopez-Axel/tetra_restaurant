import { apiFetch } from "@/lib/api/http";
import type { components } from "@/types/api";

type ResponsableCajaResponse =
  components["schemas"]["ResponsableCajaResponse"];
type CreateResponsableCajaRequest =
  components["schemas"]["CreateResponsableCajaRequest"];

export const responsablesCajaApi = {
  list() {
    return apiFetch<ResponsableCajaResponse[]>("/responsables-caja");
  },
  get(id: string) {
    return apiFetch<ResponsableCajaResponse>(`/responsables-caja/${id}`);
  },
  me(signal?: AbortSignal) {
    return apiFetch<ResponsableCajaResponse>("/responsables-caja/me", { signal });
  },
  create(body: CreateResponsableCajaRequest) {
    return apiFetch<ResponsableCajaResponse>("/responsables-caja", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
};
