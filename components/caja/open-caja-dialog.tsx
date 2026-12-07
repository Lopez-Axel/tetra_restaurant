"use client";

import { useState } from "react";
import { Eye, EyeOff, KeyRound, LockOpen, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOpenCaja } from "@/lib/hooks/useCaja";
import { getErrorMessage } from "@/lib/utils/errors";

interface OpenCajaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email?: string;
  userName?: string;
}

export function OpenCajaDialog({
  open,
  onOpenChange,
  email,
  userName,
}: OpenCajaDialogProps) {
  const openCaja = useOpenCaja();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Al cerrar se descarta la contraseña para que la próxima apertura la pida de nuevo.
  function handleOpenChange(next: boolean) {
    if (!next) {
      setPassword("");
      setShowPassword(false);
      setError(null);
    }
    onOpenChange(next);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!email) {
      setError("No se pudo identificar el usuario autenticado.");
      return;
    }
    if (!password) {
      setError("Ingresa la contraseña del usuario de caja.");
      return;
    }

    try {
      await openCaja.mutateAsync({ email, password });
      handleOpenChange(false);
    } catch (caught) {
      setError(getErrorMessage(caught, "No se pudo abrir la caja"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-title text-xl text-foreground">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/15 text-hub-electric-soft">
              <LockOpen className="size-4" />
            </span>
            Abrir caja
          </DialogTitle>
          <DialogDescription>
            Antes de iniciar el turno confirma la contraseña del usuario de caja
            autenticado en el sistema.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-hub-electric-soft" />
          <div className="min-w-0">
            <p className="font-medium text-foreground">
              {userName || email || "Usuario de caja"}
            </p>
            <p className="truncate text-xs text-muted-foreground">{email}</p>
          </div>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="caja-password">Contraseña</Label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="caja-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                className="pr-10 pl-10"
                placeholder="Contraseña del usuario"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={!!error}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter className="pt-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={openCaja.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={openCaja.isPending}>
              <LockOpen />
              {openCaja.isPending ? "Verificando..." : "Abrir caja"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
