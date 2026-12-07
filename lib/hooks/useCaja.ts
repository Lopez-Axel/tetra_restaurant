"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { authApi } from "@/lib/api/auth";
import { cajaApi } from "@/lib/api/caja";
import { useAuthStore } from "@/lib/stores/auth";
import { getErrorMessage } from "@/lib/utils/errors";

export const cajaQueryKeys = {
  operational: ["caja", "operativa"] as const,
  current: ["caja", "current"] as const,
  history: ["caja", "history"] as const,
  detail: (id: string) => ["caja", "detail", id] as const,
};

export function useCajaOperational(enabled = true, monitor = false) {
  return useQuery({
    queryKey: cajaQueryKeys.operational,
    queryFn: () => cajaApi.isOpen(),
    enabled,
    staleTime: 5000,
    refetchInterval: monitor ? 5000 : false,
  });
}

export function useCurrentCaja(enabled = true) {
  return useQuery({
    queryKey: cajaQueryKeys.current,
    queryFn: () => cajaApi.current(),
    refetchInterval: 30_000,
    enabled,
  });
}

export function useCajaHistory(enabled = true) {
  return useQuery({
    queryKey: cajaQueryKeys.history,
    queryFn: () => cajaApi.list(),
    enabled,
  });
}

interface OpenCajaInput {
  email: string;
  password: string;
}

export function useOpenCaja() {
  const queryClient = useQueryClient();
  const setSession = useAuthStore((state) => state.setSession);

  return useMutation({
    mutationFn: async ({ email, password }: OpenCajaInput) => {
      // Valida la contraseña del usuario CAJA antes de abrir el turno: el login
      // se ejecuta sin refrescar token para no cerrar la sesión si es incorrecta.
      const session = await authApi.login({ email, password }, true);
      if (!session.accessToken) {
        throw new Error("La autenticación no devolvió un token de acceso");
      }
      setSession(session);
      return cajaApi.open();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["caja"] });
      toast.success("Caja abierta correctamente");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "No se pudo abrir la caja"));
    },
  });
}

export function useCloseCaja() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => cajaApi.close(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["caja"] });
      toast.success("Caja cerrada correctamente");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "No se pudo cerrar la caja"));
    },
  });
}
