"use client";

import { useState } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { adminApi } from "@/lib/api/admin";
import { useAuthStore } from "@/lib/stores/auth";

const RESET_CONFIRMATION = "tetra-end-test";

export default function ConfiguracionPage() {
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [pending, setPending] = useState(false);

  const confirmed = confirmation === RESET_CONFIRMATION;

  function closeDialog() {
    setOpen(false);
    setConfirmation("");
  }

  async function handleReset() {
    if (!confirmed) {
      toast.error(`Escribí exactamente "${RESET_CONFIRMATION}" para continuar`);
      return;
    }
    setPending(true);
    try {
      const result = await adminApi.resetDatabase(confirmation);
      toast.success(result.message ?? "Base de datos reiniciada");
      closeDialog();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo reiniciar la base de datos"
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-title text-3xl text-foreground">Configuración</h1>
        <p className="text-muted-foreground">
          Ajustes generales del sistema
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-subtitle text-base">
            Ajustes del negocio
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Los ajustes de negocio (margen de ganancia, datos del negocio, etc.)
            se integrarán con el endpoint de configuración del backend.
          </p>
        </CardContent>
      </Card>

      {isAdmin && (
        <Card className="ring-destructive/30">
          <CardHeader>
            <CardTitle className="font-subtitle flex items-center gap-2 text-base text-destructive">
              <TriangleAlert className="size-4" />
              Zona de peligro
            </CardTitle>
            <CardDescription>
              Reinicia la base de datos a su estado inicial: borra todos los
              datos y vuelve a aplicar las migraciones.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={() => setOpen(true)}>
              <RotateCcw />
              Reiniciar base de datos
            </Button>
          </CardContent>
        </Card>
      )}

      <Dialog
        open={open}
        onOpenChange={(value) => (value ? setOpen(true) : closeDialog())}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-title text-xl">
              Reiniciar base de datos
            </DialogTitle>
            <DialogDescription>
              Esta acción elimina mesas, pedidos, pagos y demás datos, y vuelve
              a aplicar las migraciones. No se puede deshacer. Para confirmar,
              escribí{" "}
              <span className="font-mono font-semibold text-foreground">
                {RESET_CONFIRMATION}
              </span>
              .
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="reset-confirmation">Cadena de confirmación</Label>
            <Input
              id="reset-confirmation"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              placeholder={RESET_CONFIRMATION}
              autoComplete="off"
              disabled={pending}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button variant="outline" onClick={closeDialog} disabled={pending}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleReset}
              disabled={!confirmed || pending}
            >
              {pending ? "Reiniciando..." : "Reiniciar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
