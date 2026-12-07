"use client";

import {
  BadgeCheck,
  IdCard,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  UserX,
} from "lucide-react";
import { cn } from "cn";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateTime } from "@/lib/utils/dates";
import type { components } from "@/types/api";

type ResponsableCajaResponse =
  components["schemas"]["ResponsableCajaResponse"];

function DetailRow({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value?: string | null;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {Icon && <Icon className="size-3.5" />}
        {label}
      </p>
      <p className="mt-1 break-words font-medium text-foreground">
        {value?.trim() ? value : "—"}
      </p>
    </div>
  );
}

interface ResponsableDetailDialogProps {
  responsable?: ResponsableCajaResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ResponsableDetailDialog({
  responsable,
  open,
  onOpenChange,
}: ResponsableDetailDialogProps) {
  const name =
    [responsable?.firstName, responsable?.lastName]
      .filter(Boolean)
      .join(" ") || "Responsable de caja";
  const isActive = responsable?.active !== false;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-title text-xl text-foreground">
            {name}
          </DialogTitle>
          <DialogDescription>
            Perfil de responsable de caja registrado en el sistema.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-hub-electric-soft">
              <ShieldCheck className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">
                {responsable?.email ?? "Sin correo"}
              </p>
              <p className="text-xs text-muted-foreground">
                {responsable?.position ?? "Sin cargo registrado"}
              </p>
            </div>
            <span
              className={cn(
                "ml-auto inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold",
                isActive
                  ? "bg-hub-neon-green/15 text-hub-neon-green"
                  : "bg-hub-neon-red/15 text-hub-neon-red"
              )}
            >
              {isActive ? (
                <BadgeCheck className="size-3" />
              ) : (
                <UserX className="size-3" />
              )}
              {isActive ? "Activo" : "Inactivo"}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <DetailRow
              label="Documento"
              value={
                responsable?.documentNumber
                  ? `${responsable.documentType ?? "Doc."} ${
                      responsable.documentNumber
                    }`
                  : undefined
              }
              icon={IdCard}
            />
            <DetailRow
              label="Teléfono"
              value={responsable?.phone}
              icon={Phone}
            />
            <DetailRow
              label="Correo"
              value={responsable?.email}
              icon={Mail}
            />
            <DetailRow
              label="Alta"
              value={
                responsable?.createdAt
                  ? formatDateTime(responsable.createdAt)
                  : undefined
              }
            />
            <div className="sm:col-span-2">
              <DetailRow
                label="Dirección"
                value={responsable?.address}
                icon={MapPin}
              />
            </div>
            <DetailRow
              label="Contacto de emergencia"
              value={responsable?.emergencyContactName}
            />
            <DetailRow
              label="Teléfono de emergencia"
              value={responsable?.emergencyContactPhone}
              icon={Phone}
            />
          </div>

          <p className="text-xs text-muted-foreground">
            Los datos del responsable no se pueden editar ni eliminar desde esta
            interfaz.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
