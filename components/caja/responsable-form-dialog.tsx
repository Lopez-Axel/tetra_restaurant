"use client";

import { useMemo, useState } from "react";
import { AlertCircle, IdCard, Loader2, UserCog, UserPlus } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateResponsableCaja } from "@/lib/hooks/useResponsablesCaja";
import { useUsers } from "@/lib/hooks/useUsers";
import { getErrorMessage } from "@/lib/utils/errors";
import type { components } from "@/types/api";

type CreateResponsableCajaRequest =
  components["schemas"]["CreateResponsableCajaRequest"];

interface ResponsableFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingUserIds: Set<string>;
}

const EMPTY_FORM = {
  documentType: "DNI",
  documentNumber: "",
  phone: "",
  address: "",
  position: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
};

export function ResponsableFormDialog({
  open,
  onOpenChange,
  existingUserIds,
}: ResponsableFormDialogProps) {
  const createResponsable = useCreateResponsableCaja();
  const usersQuery = useUsers(open);
  const [userId, setUserId] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);

  // Al cerrar se limpian los campos para que la próxima creación empiece vacía.
  function handleOpenChange(next: boolean) {
    if (!next) {
      setUserId("");
      setForm(EMPTY_FORM);
      setError(null);
    }
    onOpenChange(next);
  }

  const candidates = useMemo(
    () =>
      (usersQuery.data ?? []).filter(
        (user) =>
          user.role === "CAJA" && !!user.id && !existingUserIds.has(user.id)
      ),
    [existingUserIds, usersQuery.data]
  );

  function updateField(field: keyof typeof EMPTY_FORM, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!userId) {
      setError("Selecciona el usuario de caja que será responsable.");
      return;
    }

    const body: CreateResponsableCajaRequest = {
      userId,
      documentType: form.documentType.trim() || undefined,
      documentNumber: form.documentNumber.trim() || undefined,
      phone: form.phone.trim() || undefined,
      address: form.address.trim() || undefined,
      position: form.position.trim() || undefined,
      emergencyContactName: form.emergencyContactName.trim() || undefined,
      emergencyContactPhone: form.emergencyContactPhone.trim() || undefined,
    };

    try {
      await createResponsable.mutateAsync(body);
      handleOpenChange(false);
    } catch (caught) {
      setError(getErrorMessage(caught, "No se pudo crear el responsable"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-title text-xl text-foreground">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/15 text-hub-electric-soft">
              <UserCog className="size-4" />
            </span>
            Nuevo responsable de caja
          </DialogTitle>
          <DialogDescription>
            Vincula un usuario con rol CAJA a un perfil de responsable. Después
            de crearlo no podrá editarse ni eliminarse.
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="responsable-user">Usuario CAJA</Label>
            <Select
              value={userId}
              onValueChange={(value) => setUserId(value ?? "")}
            >
              <SelectTrigger id="responsable-user" className="w-full">
                <SelectValue
                  placeholder={
                    usersQuery.isLoading
                      ? "Cargando usuarios..."
                      : "Selecciona un usuario"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {candidates.map((user) => (
                  <SelectItem key={user.id} value={user.id as string}>
                    {[user.firstName, user.lastName].filter(Boolean).join(" ") ||
                      user.email}{" "}
                    · {user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!usersQuery.isLoading &&
              !usersQuery.isError &&
              candidates.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No hay usuarios con rol CAJA sin perfil de responsable.
                </p>
              )}
            {usersQuery.isError && (
              <p className="flex items-center gap-1.5 text-xs text-destructive">
                <AlertCircle className="size-3.5" />
                No se pudieron cargar los usuarios.
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="responsable-document-type">Tipo de documento</Label>
              <Input
                id="responsable-document-type"
                value={form.documentType}
                onChange={(event) =>
                  updateField("documentType", event.target.value)
                }
                placeholder="DNI, CI, PAS..."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="responsable-document-number">Número</Label>
              <div className="relative">
                <IdCard className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="responsable-document-number"
                  className="pl-9"
                  value={form.documentNumber}
                  onChange={(event) =>
                    updateField("documentNumber", event.target.value)
                  }
                  placeholder="30111222"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="responsable-phone">Teléfono</Label>
              <Input
                id="responsable-phone"
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                placeholder="+54 11 5555-1001"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="responsable-position">Cargo</Label>
              <Input
                id="responsable-position"
                value={form.position}
                onChange={(event) => updateField("position", event.target.value)}
                placeholder="Cajero/a"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="responsable-address">Dirección</Label>
              <Input
                id="responsable-address"
                value={form.address}
                onChange={(event) => updateField("address", event.target.value)}
                placeholder="Av. Siempre Viva 742"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="responsable-emergency-name">
                Contacto de emergencia
              </Label>
              <Input
                id="responsable-emergency-name"
                value={form.emergencyContactName}
                onChange={(event) =>
                  updateField("emergencyContactName", event.target.value)
                }
                placeholder="Nombre y apellido"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="responsable-emergency-phone">
                Teléfono de emergencia
              </Label>
              <Input
                id="responsable-emergency-phone"
                value={form.emergencyContactPhone}
                onChange={(event) =>
                  updateField("emergencyContactPhone", event.target.value)
                }
                placeholder="+54 11 5555-2001"
              />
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
              disabled={createResponsable.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={
                createResponsable.isPending ||
                !userId ||
                usersQuery.isLoading ||
                candidates.length === 0
              }
            >
              {createResponsable.isPending ? (
                <Loader2 className="animate-spin" />
              ) : (
                <UserPlus />
              )}
              {createResponsable.isPending ? "Guardando..." : "Crear responsable"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
