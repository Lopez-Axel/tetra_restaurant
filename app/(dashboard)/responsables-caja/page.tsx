"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  BadgeCheck,
  IdCard,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCog,
  UserX,
} from "lucide-react";
import { cn } from "cn";
import robotResponsable from "@/public/robot_disponible.png";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Footer, type FooterTip } from "@/components/layout/Footer";
import { ResponsableDetailDialog } from "@/components/caja/responsable-detail-dialog";
import { ResponsableFormDialog } from "@/components/caja/responsable-form-dialog";
import { ResponsablesTable } from "@/components/caja/responsables-table";
import { useResponsablesCaja } from "@/lib/hooks/useResponsablesCaja";
import { useAuthStore } from "@/lib/stores/auth";
import type { components } from "@/types/api";

type ResponsableCajaResponse =
  components["schemas"]["ResponsableCajaResponse"];

function StatCard({
  icon: Icon,
  label,
  value,
  description,
  tone,
  valueTone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  description: string;
  tone: string;
  valueTone?: string;
}) {
  return (
    <Card className="bg-card py-0 ring-1 ring-border">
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

export default function ResponsablesCajaPage() {
  const user = useAuthStore((state) => state.user);
  const canRead = user?.role === "CAJA" || user?.role === "ADMIN";
  const canManage = user?.role === "ADMIN";

  const responsablesQuery = useResponsablesCaja(canRead);
  const rows = useMemo(
    () => responsablesQuery.data ?? [],
    [responsablesQuery.data]
  );

  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [viewing, setViewing] = useState<ResponsableCajaResponse | undefined>(
    undefined
  );

  const filteredRows = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((responsable) =>
      [
        responsable.firstName,
        responsable.lastName,
        responsable.email,
        responsable.documentNumber,
        responsable.documentType,
        responsable.position,
        responsable.phone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term)
    );
  }, [query, rows]);

  const activeCount = rows.filter((responsable) => responsable.active !== false)
    .length;
  const inactiveCount = rows.length - activeCount;

  const existingUserIds = useMemo(
    () =>
      new Set(
        rows
          .map((responsable) => responsable.userId)
          .filter((id): id is string => !!id)
      ),
    [rows]
  );

  const footerTips: FooterTip[] = [
    {
      icon: IdCard,
      text: "Cada responsable se vincula a un usuario con rol CAJA del sistema.",
    },
    {
      icon: ShieldCheck,
      text: "Solo un responsable activo puede abrir un turno de caja.",
    },
    {
      icon: UserX,
      text: "Los perfiles son de solo lectura: no se editan ni se eliminan.",
    },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-primary/40">
            <UserCog className="size-5 text-hub-electric-soft" />
          </span>
          <div>
            <h1 className="font-title text-3xl font-bold text-foreground">
              Responsables de caja
            </h1>
            <p className="text-muted-foreground">
              Perfiles habilitados para operar los turnos de caja
            </p>
          </div>
        </div>

        {canRead && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              size="lg"
              variant="outline"
              onClick={() => {
                void responsablesQuery.refetch();
              }}
              disabled={responsablesQuery.isFetching}
              className="w-full sm:w-auto"
            >
              <RefreshCw
                className={cn(responsablesQuery.isFetching && "animate-spin")}
              />
              Actualizar
            </Button>
            {canManage && (
              <Button
                size="lg"
                onClick={() => setFormOpen(true)}
                className="w-full sm:w-auto"
              >
                <Plus />
                Nuevo responsable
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
                  No tienes permiso para ver los responsables de caja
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
            <div className="grid gap-3 @md:grid-cols-3">
              <StatCard
                icon={UserCog}
                label="Total responsables"
                value={responsablesQuery.isLoading ? "—" : String(rows.length)}
                description="Perfiles registrados en el sistema"
                tone="bg-primary/15 text-hub-electric-soft"
              />
              <StatCard
                icon={BadgeCheck}
                label="Activos"
                value={responsablesQuery.isLoading ? "—" : String(activeCount)}
                description="Pueden abrir turnos de caja"
                tone="bg-hub-neon-green/15 text-hub-neon-green"
                valueTone={activeCount > 0 ? "text-hub-neon-green" : undefined}
              />
              <StatCard
                icon={UserX}
                label="Inactivos"
                value={responsablesQuery.isLoading ? "—" : String(inactiveCount)}
                description="No pueden abrir turnos de caja"
                tone="bg-hub-neon-red/15 text-hub-neon-red"
                valueTone={inactiveCount > 0 ? "text-hub-neon-red" : undefined}
              />
            </div>

            <Card className="bg-card py-0 ring-1 ring-border">
              <CardContent className="space-y-4 p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-title text-lg font-semibold text-foreground">
                      Registros
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Consulta tabular de todos los responsables de caja.
                    </p>
                  </div>
                  <div className="relative w-full sm:max-w-xs">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Buscar por nombre, correo o documento..."
                      aria-label="Buscar responsables de caja"
                      className="pl-9"
                    />
                  </div>
                </div>

                {responsablesQuery.isError ? (
                  <div
                    role="alert"
                    className="flex flex-col gap-2 rounded-lg border border-hub-neon-red/30 bg-hub-neon-red/10 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-hub-neon-red" />
                      <p className="text-muted-foreground">
                        No se pudieron cargar los responsables de caja.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        void responsablesQuery.refetch();
                      }}
                    >
                      <RefreshCw />
                      Reintentar
                    </Button>
                  </div>
                ) : (
                  <ResponsablesTable
                    rows={filteredRows}
                    allRows={rows}
                    loading={responsablesQuery.isLoading}
                    emptyLabel={
                      query
                        ? "No hay responsables que coincidan con la búsqueda."
                        : "Todavía no hay responsables de caja registrados."
                    }
                    onView={setViewing}
                  />
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {canRead && (
        <Footer
          images={robotResponsable}
          description="Esta sección lista los perfiles de responsable de caja. Cada perfil se vincula 1:1 con un usuario CAJA y habilita la apertura del turno de caja."
          hint="Los registros son inmutables desde la interfaz: no se pueden modificar ni eliminar físicamente. Solo un administrador puede crear un perfil nuevo."
          tips={footerTips}
        />
      )}

      {canManage && (
        <ResponsableFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          existingUserIds={existingUserIds}
        />
      )}

      <ResponsableDetailDialog
        responsable={viewing}
        open={!!viewing}
        onOpenChange={(open) => {
          if (!open) setViewing(undefined);
        }}
      />
    </div>
  );
}
