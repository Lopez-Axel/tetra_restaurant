import { apiFetch } from "@/lib/api/http";
import type { components } from "@/types/api";

type CajaResponse = components["schemas"]["CajaResponse"];

export const cajaApi = {
  isOpen() {
    return apiFetch<boolean>("/caja/operativa");
  },
  async current() {
    // El backend responde 204 sin turno abierto; TanStack Query no acepta undefined.
    const current = await apiFetch<CajaResponse | undefined>("/caja/current");
    return current ?? null;
  },
  list() {
    return apiFetch<CajaResponse[]>("/caja");
  },
  get(id: string) {
    return apiFetch<CajaResponse>(`/caja/${id}`);
  },
  open() {
    return apiFetch<CajaResponse>("/caja/open", { method: "POST" });
  },
  close() {
    return apiFetch<CajaResponse>("/caja/close", { method: "PATCH" });
  },
};
