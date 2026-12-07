"use client";

import { useState } from "react";
import {
  AlertCircle,
  CircleDollarSign,
  Clock3,
  Lock,
  LockOpen,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { cn } from "cn";
import robotCaja from "@/public/robot_disponible.png";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Footer, type FooterTip } from "@/components/layout/Footer";
import { CajaHistoryTable } from "@/components/caja/caja-history-table";
import { CajaSummary } from "@/components/caja/caja-summary";
import { OpenCajaDialog } from "@/components/caja/open-caja-dialog";
import { ConfirmDialog } from "@/components/tables/confirm-dialog";
import {
  useCajaHistory,
  useCloseCaja,
  useCurrentCaja,
} from "@/lib/hooks/useCaja";
import { useAuthStore } from "@/lib/stores/auth";
import { formatDateTime } from "@/lib/utils/dates";
import { formatAmount } from "@/lib/utils/money";

function Detail({
  label,
  value,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string;
  tone?: string;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {Icon && <Icon className="size-3.5" />}
        {label}
      </p>
      <p className={cn("mt-1 truncate font-medium text-foreground", tone)}>
        {value}
      </p>
    </div>
  );
}

export default function CajaPage() {
  const user = useAuthStore((state) => state.user);
  const canRead = user?.role === "CAJA" || user?.role === "ADMIN";

  const currentQuery = useCurrentCaja(canRead);
  const historyQuery = useCajaHistory(canRead);
  const closeCaja = useCloseCaja();

  const [openDialog, setOpenDialog] = useState(false);
  const [closeDialog, setCloseDialog] = useState(false);

  const current = currentQuery.data ?? undefined;
  const rows = historyQuery.data ?? [];
  const isOpen = current?.status === "ABIERTA";
  const refreshing = currentQuery.isFetching || historyQuery.isFetching;

  const footerTips: FooterTip[] = [
    {
      icon: LockOpen,
      text: "Para abrir la caja debes confirmar la contraseña del usuario de caja autenticado.",
    },
    {
      icon: CircleDollarSign,
      text: "El monto suma los pagos confirmados dentro del turno y se guarda al cerrar.",
    },
    {
      icon: Lock,
      text: "Los turnos de caja no se pueden modificar ni eliminar; solo abrir y cerrar.",
    },
  ];

  function refreshAll() {
    void currentQuery.refetch();
    void historyQuery.refetch();
  }

  async function handleClose() {
    try {
      await closeCaja.mutateAsync();
      setCloseDialog(false);
    } catch {
      // El hook ya muestra el mensaje de error.
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-primary/40">
            <Wallet className="size-5 text-hub-electric-soft" />
          </span>
          <div>
            <h1 className="font-title text-3xl font-bold text-foreground">
              Caja
            </h1>
            <p className="text-muted-foreground">
              Apertura, cierre y monto de los turnos
            </p>
          </div>
        </div>

        {canRead && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              size="lg"
              variant="outline"
              onClick={refreshAll}
              disabled={refreshing}
              className="w-full sm:w-auto"
            >
              <RefreshCw className={cn(refreshing && "animate-spin")} />
              Actualizar
            </Button>
            {isOpen ? (
              <Button
                size="lg"
                variant="destructive"
                onClick={() => setCloseDialog(true)}
                className="w-full sm:w-auto"
              >
                <Lock />
                Cerrar caja
              </Button>
            ) : (
              <Button
                size="lg"
                onClick={() => setOpenDialog(true)}
                disabled={currentQuery.isLoading || currentQuery.isError}
                className="w-full sm:w-auto"
              >
                <LockOpen />
                Abrir caja
              </Button>
            )}
          </div>
        )}
      </header>

      <div className="@container min-w-0 space-y-4">
        {!canRead && (
          <Card className="bg-card py-0 ring-1 ring-border">
            <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-hub-neon-red/15">
                <AlertCircle className="size-6 text-hub-neon-red" />
              </span>
              <div>
                <p className="font-medium text-foreground">
                  No tienes permiso para ver la caja
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Esta sección está disponible para cajeros y administradores.
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {canRead && (
          <>
            <CajaSummary
              current={current}
              turnsCount={rows.length}
              loading={currentQuery.isLoading && historyQuery.isLoading}
              error={currentQuery.isError}
            />

            <Card className="bg-card py-0 ring-1 ring-border">
              <CardContent className="space-y-4 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-xl",
                        isOpen
                          ? "bg-hub-neon-green/15 text-hub-neon-green"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {isOpen ? (
                        <LockOpen className="size-4" />
                      ) : (
                        <Lock className="size-4" />
                      )}
                    </span>
                    <div>
                      <h2 className="font-title text-lg font-semibold text-foreground">
                        Turno actual
                      </h2>
                      <p className="text-sm text-muted-foreground">
                        {isOpen
                          ? "La caja está abierta y acumulando pagos confirmados."
                          : "No hay una caja abierta en este momento."}
                      </p>
                    </div>
                  </div>

                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
                      isOpen
                        ? "bg-hub-neon-green/15 text-hub-neon-green"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {isOpen ? (
                      <LockOpen className="size-3" />
                    ) : (
                      <Lock className="size-3" />
                    )}
                    {isOpen ? "ABIERTA" : "CERRADA"}
                  </span>
                </div>

                {currentQuery.isLoading ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <div
                        key={index}
                        className="h-20 animate-pulse rounded-lg bg-muted"
                      />
                    ))}
                  </div>
                ) : currentQuery.isError ? (
                  <div
                    role="alert"
                    className="flex flex-col gap-2 rounded-lg border border-hub-neon-red/30 bg-hub-neon-red/10 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-hub-neon-red" />
                      <p className="text-muted-foreground">
                        No se pudo consultar el turno de caja.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        void currentQuery.refetch();
                      }}
                    >
                      <RefreshCw />
                      Reintentar
                    </Button>
                  </div>
                ) : current ? (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Detail
                        label="Responsable"
                        value={current.responsableName ?? "—"}
                        icon={ShieldCheck}
                      />
                      <Detail
                        label="Documento"
                        value={current.responsableDocument ?? "—"}
                      />
                      <Detail
                        label="Apertura"
                        value={formatDateTime(current.openedAt)}
                        icon={Clock3}
                      />
                      <Detail
                        label="Cierre"
                        value={
                          current.closedAt
                            ? formatDateTime(current.closedAt)
                            : "En curso"
                        }
                      />
                    </div>

                    <div className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-hub-electric-soft">
                          <CircleDollarSign className="size-5" />
                        </span>
                        <div>
                          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            {isOpen ? "Monto acumulado" : "Monto del turno"}
                          </p>
                          <p className="font-title text-2xl font-semibold text-foreground">
                            {formatAmount(current.monto)}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {isOpen
                          ? "Se calcula con los pagos confirmados desde la apertura."
                          : "Monto guardado al momento del cierre."}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border py-10 text-center">
                    <span className="flex size-12 items-center justify-center rounded-full bg-muted">
                      <Lock className="size-6 text-muted-foreground" />
                    </span>
                    <div>
                      <p className="font-medium text-foreground">
                        No hay caja abierta
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Abre un turno para comenzar a registrar los pagos del día.
                      </p>
                    </div>
                    <Button onClick={() => setOpenDialog(true)}>
                      <LockOpen />
                      Abrir caja
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-card py-0 ring-1 ring-border">
              <CardContent className="space-y-4 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-title text-lg font-semibold text-foreground">
                      Historial de turnos
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Todos los registros de apertura y cierre, del más reciente
                      al más antiguo.
                    </p>
                  </div>
                </div>

                {historyQuery.isError ? (
                  <div
                    role="alert"
                    className="flex flex-col gap-2 rounded-lg border border-hub-neon-red/30 bg-hub-neon-red/10 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-hub-neon-red" />
                      <p className="text-muted-foreground">
                        No se pudo cargar el historial de caja.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        void historyQuery.refetch();
                      }}
                    >
                      <RefreshCw />
                      Reintentar
                    </Button>
                  </div>
                ) : (
                  <CajaHistoryTable
                    rows={rows}
                    loading={historyQuery.isLoading}
                    emptyLabel="Todavía no hay turnos de caja registrados."
                  />
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {canRead && (
        <Footer
          images={robotCaja}
          description="Esta sección controla el turno de caja: apertura con contraseña, monto acumulado de pagos confirmados y cierre con snapshot del monto. Los turnos son inmutables: no se editan ni se eliminan."
          hint="Solo el usuario de caja autenticado puede abrir el turno confirmando su contraseña. Cualquier cajero o administrador puede cerrar el turno abierto."
          tips={footerTips}
        />
      )}

      <OpenCajaDialog
        open={openDialog}
        onOpenChange={setOpenDialog}
        email={user?.email}
        userName={[user?.firstName, user?.lastName].filter(Boolean).join(" ")}
      />

      <ConfirmDialog
        open={closeDialog}
        onOpenChange={setCloseDialog}
        title="Cerrar caja"
        description={`Se cerrará el turno abierto y se guardará el monto acumulado${
          current ? ` (${formatAmount(current.monto)})` : ""
        }. Esta acción no se puede deshacer.`}
        confirmLabel="Cerrar caja"
        pending={closeCaja.isPending}
        onConfirm={handleClose}
      />
    </div>
  );
}
