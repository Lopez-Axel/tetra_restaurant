"use client";

import { BadgeCheck, ContactRound, UserRound, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useMyCashierProfile } from "@/lib/hooks/useResponsablesCaja";
import { useProfile } from "@/lib/hooks/useUsers";
import { roleLabel } from "@/lib/utils/user-roles";
import { formatDateTime } from "@/lib/utils/dates";

const ACCOUNT_STATUSES: Record<string, string> = {
  ACTIVE: "Activa",
  PENDING_VERIFICATION: "Pendiente de verificación",
  LOCKED: "Bloqueada",
  DISABLED: "Deshabilitada",
};

function ProfileField({ label, value }: { label: string; value?: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/50 px-4 py-3">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 wrap-break-word font-medium">{value?.trim() || "Sin registrar"}</dd>
    </div>
  );
}

function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p role="alert" className="text-sm text-destructive">{message}</p>
      <Button variant="outline" size="sm" onClick={retry}>Reintentar</Button>
    </div>
  );
}

function CashierProfile({ userId, role }: { userId?: string; role?: string }) {
  const query = useMyCashierProfile(userId, role);
  const profile = query.data;

  return (
    <Card className="h-fit">
      <CardHeader className="gap-3 border-b">
        <h2 className="flex items-center gap-2 font-title text-xl font-semibold">
          <Wallet aria-hidden="true" className="size-5 text-primary" />
          Responsable de caja
        </h2>
      </CardHeader>
      <CardContent>
        {query.isPending && <p role="status" className="text-muted-foreground">Cargando ficha de caja…</p>}
        {query.isError && (
          <LoadError message="No se pudo cargar la ficha de caja." retry={() => void query.refetch()} />
        )}
        {query.isSuccess && profile === null && (
          <p className="text-muted-foreground">Esta cuenta aún no tiene una ficha de responsable de caja.</p>
        )}
        {profile && (
          <dl className="grid gap-3 sm:grid-cols-2">
            <ProfileField label="Cargo" value={profile.position} />
            <ProfileField label="Estado de la ficha" value={profile.active == null ? undefined : profile.active ? "Activa" : "Inactiva"} />
            <ProfileField label="Tipo de documento" value={profile.documentType} />
            <ProfileField label="Número de documento" value={profile.documentNumber} />
            <ProfileField label="Teléfono" value={profile.phone} />
            <ProfileField label="Dirección" value={profile.address} />
            <ProfileField label="Contacto de emergencia" value={profile.emergencyContactName} />
            <ProfileField label="Teléfono de emergencia" value={profile.emergencyContactPhone} />
            <ProfileField label="Fecha de alta" value={profile.createdAt && formatDateTime(profile.createdAt)} />
            <ProfileField label="ID de responsable" value={profile.id} />
          </dl>
        )}
      </CardContent>
    </Card>
  );
}

export default function PerfilPage() {
  const query = useProfile();
  const user = query.data;
  const names = [user?.firstName?.trim(), user?.lastName?.trim()].filter(Boolean);
  const initials = names.map((name) => Array.from(name ?? "")[0]).join("").toLocaleUpperCase("es");
  const role = user?.role;
  const hasCashierRole = role === "CAJA" || role === "ADMIN";
  const roleName = roleLabel(role);

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <h1 className="font-title text-3xl font-bold sm:text-4xl">Mi perfil</h1>
      {query.isPending && (
        <Card>
          <CardContent>
            <p role="status" className="text-muted-foreground">Cargando tu perfil…</p>
          </CardContent>
        </Card>
      )}
      {query.isError && (
        <Card>
          <CardContent>
            <LoadError message="No se pudo cargar tu perfil." retry={() => void query.refetch()} />
          </CardContent>
        </Card>
      )}

      {user && (
        <>
          <header className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-muted px-5 py-6 sm:px-7">
            <div aria-hidden="true" className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-card text-xl font-semibold text-primary ring-1 ring-primary/15">
              {initials || <UserRound className="size-7" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="wrap-break-word font-title text-2xl font-semibold">{names.join(" ") || "Cuenta de usuario"}</p>
              <p className="mt-1 wrap-break-word text-sm text-muted-foreground">{user.email || "Correo sin registrar"}</p>
            </div>
            <Badge variant="outline" className="bg-card">{roleName}</Badge>
          </header>

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Card className={hasCashierRole ? undefined : "xl:col-span-2"}>
              <CardHeader className="border-b">
                <h2 className="flex items-center gap-2 font-title text-xl font-semibold">
                  <ContactRound aria-hidden="true" className="size-5 text-primary" />
                  Datos de la cuenta
                </h2>
              </CardHeader>
              <CardContent className="space-y-3">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <ProfileField label="Nombre" value={user.firstName} />
                  <ProfileField label="Apellido" value={user.lastName} />
                  <ProfileField label="Estado de la cuenta" value={user.status && (ACCOUNT_STATUSES[user.status] ?? user.status)} />
                  <ProfileField label="Fecha de registro" value={user.createdAt && formatDateTime(user.createdAt)} />
                  <ProfileField label="ID de usuario" value={user.id} />
                  <div className="min-w-0 rounded-lg bg-muted/50 px-4 py-3">
                    <dt className="text-xs font-medium text-muted-foreground">Verificación del correo</dt>
                    <dd className="mt-1 flex items-center gap-2 font-medium">
                      {user.emailVerifiedAt && <BadgeCheck aria-hidden="true" className="size-4 shrink-0 text-hub-neon-green" />}
                      {user.emailVerifiedAt ? formatDateTime(user.emailVerifiedAt) : "Pendiente de verificación"}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            {user.id && hasCashierRole && <CashierProfile userId={user.id} role={role} />}
          </div>
        </>
      )}
    </section>
  );
}
