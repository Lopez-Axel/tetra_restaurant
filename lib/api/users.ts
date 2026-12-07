import { apiFetch } from "@/lib/api/http";
import type { components } from "@/types/api";

type UserResponse = components["schemas"]["UserResponse"];

export const usersApi = {
  directory(signal?: AbortSignal) {
    return apiFetch<components["schemas"]["UserDirectoryResponse"][]>("/users/directory", { signal });
  },
  recordPresence(signal?: AbortSignal) {
    return apiFetch<void>("/users/me/presence", { method: "POST", signal });
  },
  me(signal?: AbortSignal) {
    return apiFetch<UserResponse>("/users/me", { signal });
  },
  list() {
    return apiFetch<UserResponse[]>("/users");
  },
  get(id: string) {
    return apiFetch<UserResponse>(`/users/${id}`);
  },
};
