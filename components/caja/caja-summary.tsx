"use client";

import {
  CircleDollarSign,
  Lock,
  LockOpen,
  ReceiptText,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import { Card, CardContent } from "@/components/ui/card";
import { formatAmount } from "@/lib/utils/money";
import type { components } from "@/types/api";

type CajaResponse = components["schemas"]["CajaResponse"];

interface SummaryCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  description: string;
  tone: string;
  valueTone?: string;
  loading?: boolean;
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  description,
  tone,
  valueTone,
  loading,
}: SummaryCardProps) {
  return (
    <Card className="bg-card py-0 ring-1 ring-border" aria-busy={loading || undefined}>
      <CardContent className="flex items-start gap-3 p-4">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl",
            tone
          )}
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {label}
          </p>
          <p
            className={cn(
              "mt-1 font-title text-2xl font-semibold text-foreground",
              valueTone
            )}
          >
            {value}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {description}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

interface CajaSummaryProps {
  current?: CajaResponse;
  turnsCount: number;
  loading: boolean;
  error: boolean;
}

export function CajaSummary({
  current,
  turnsCount,
  loading,
  error,
}: CajaSummaryProps) {
  const isOpen = current?.status === "ABIERTA";

  return (
    <div
      className="grid gap-3 @md:grid-cols-2 @4xl:grid-cols-4"
      aria-label="Resumen de caja"
    >
      <SummaryCard
        icon={isOpen ? LockOpen : Lock}
        label="Estado de caja"
        value={
          error ? "—" : loading ? "Consultando..." : isOpen ? "Abierta" : "Cerrada"
        }
        description={
          error
            ? "No disponible"
            : isOpen
              ? "Turno en curso"
              : "Sin turno abierto"
        }
        tone={
          isOpen
            ? "bg-hub-neon-green/15 text-hub-neon-green"
            : "bg-muted text-muted-foreground"
        }
        valueTone={isOpen ? "text-hub-neon-green" : undefined}
        loading={loading}
      />

      <SummaryCard
        icon={CircleDollarSign}
        label="Monto del turno"
        value={error ? "—" : current ? formatAmount(current.monto) : "—"}
        description={
          isOpen
            ? "Acumulado parcial en tiempo real"
            : current
              ? "Monto guardado del último turno"
              : "Sin turno abierto"
        }
        tone="bg-primary/15 text-hub-electric-soft"
        loading={loading}
      />

      <SummaryCard
        icon={UserRound}
        label="Responsable"
        value={error ? "—" : current?.responsableName ?? "—"}
        description={
          current?.responsableDocument
            ? `Documento ${current.responsableDocument}`
            : "Sin turno abierto"
        }
        tone="bg-hub-mist/15 text-hub-mist"
        loading={loading}
      />

      <SummaryCard
        icon={ReceiptText}
        label="Turnos registrados"
        value={error ? "—" : loading ? "—" : String(turnsCount)}
        description="Historial de aperturas y cierres"
        tone="bg-primary/15 text-hub-electric-soft"
        loading={loading}
      />
    </div>
  );
}
