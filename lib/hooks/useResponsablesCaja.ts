"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { responsablesCajaApi } from "@/lib/api/responsablesCaja";
import { getErrorMessage } from "@/lib/utils/errors";
import type { components } from "@/types/api";

type CreateResponsableCajaRequest =
  components["schemas"]["CreateResponsableCajaRequest"];
import { ApiError } from "@/lib/api/http";

export const responsableCajaQueryKeys = {
  me: (userId?: string) => ["responsables-caja", "me", userId] as const,
  list: ["responsables-caja"] as const,
  detail: (id: string) => ["responsables-caja", id] as const,
};

export function useResponsablesCaja(enabled = true) {
  return useQuery({
    queryKey: responsableCajaQueryKeys.list,
    queryFn: () => responsablesCajaApi.list(),
    enabled,
  });
}

export function useCreateResponsableCaja() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateResponsableCajaRequest) =>
      responsablesCajaApi.create(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["responsables-caja"] });
      toast.success("Responsable de caja creado");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "No se pudo crear el responsable"));
    },
  });
}

export function useMyCashierProfile(userId?: string, role?: string) {
  return useQuery({
    queryKey: responsableCajaQueryKeys.me(userId),
    enabled: !!userId && (role === "CAJA" || role === "ADMIN"),
    gcTime: 0,
    queryFn: async ({ signal }) => {
      try {
        return await responsablesCajaApi.me(signal);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
  });
}
