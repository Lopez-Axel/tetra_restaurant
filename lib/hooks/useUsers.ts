"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { usersApi } from "@/lib/api/users";
import { useAuthStore } from "@/lib/stores/auth";

export const userQueryKeys = {
  me: (identity?: string) => ["users", "me", identity] as const,
  list: ["users", "list"] as const,
  directory: (identity?: string) => ["users", "directory", identity] as const,
};

export function useUsers(enabled = true) {
  return useQuery({
    queryKey: userQueryKeys.list,
    queryFn: () => usersApi.list(),
    enabled,
  });
}

export function useProfile() {
  const sessionUser = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: userQueryKeys.me(sessionUser?.id ?? sessionUser?.email),
    queryFn: ({ signal }) => usersApi.me(signal),
    gcTime: 0,
  });
}

export function useUserDirectory() {
  const user = useAuthStore((state) => state.user);
  return useQuery({
    queryKey: userQueryKeys.directory(user?.id ?? user?.email),
    queryFn: ({ signal }) => usersApi.directory(signal),
    enabled: user?.role === "ADMIN",
    refetchInterval: 5000,
    gcTime: 0,
  });
}

export function useUserPresence(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();
    let sending = false;

    async function sendPresence() {
      if (sending) return;
      sending = true;
      try {
        await usersApi.recordPresence(controller.signal);
      } catch {
        // El siguiente pulso vuelve a intentar registrar la actividad.
      } finally {
        sending = false;
      }
    }

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") void sendPresence();
    }

    void sendPresence();
    const interval = window.setInterval(sendPresence, 15_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [enabled]);
}
