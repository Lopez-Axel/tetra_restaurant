"use client";

import { useState } from "react";
import { Search, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useUserDirectory } from "@/lib/hooks/useUsers";
import { useAuthStore } from "@/lib/stores/auth";
import { formatDateTime } from "@/lib/utils/dates";
import type { components } from "@/types/api";
import { roleLabel } from "@/lib/utils/user-roles";

function UserDirectory() {
  const query = useUserDirectory();
  const [search, setSearch] = useState("");
  const [onlyOnline, setOnlyOnline] = useState(false);
  const users = query.data ?? [];
  const onlineCount = users.filter(({ online }) => online).length;
  const term = search.trim().toLocaleLowerCase("es");
  const sortedUsers = [...users].sort((first, second) =>
      Number(Boolean(second.online)) - Number(Boolean(first.online)) ||
      (first.user?.firstName ?? "").localeCompare(second.user?.firstName ?? "", "es") ||
      (first.user?.lastName ?? "").localeCompare(second.user?.lastName ?? "", "es") ||
      (first.user?.email ?? "").localeCompare(second.user?.email ?? "", "es")
    );

  const visibleUsers = sortedUsers.filter(({ user, online }) =>
    (!onlyOnline || online) &&
    [user?.firstName, user?.lastName, user?.email, roleLabel(user?.role)]
      .filter(Boolean).join(" ").toLocaleLowerCase("es").includes(term)
  );
  const exportRow = ({ user, online, sessionStartedAt }: components["schemas"]["UserDirectoryResponse"]) => [
    [user?.firstName, user?.lastName].filter(Boolean).join(" "),
    user?.email, roleLabel(user?.role), online ? "Conectado" : "Desconectado",
    sessionStartedAt && formatDateTime(sessionStartedAt),
  ];

  if (query.isPending) return <p role="status" className="text-sm text-muted-foreground">Cargando usuarios…</p>;

  if (query.isError) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-destructive">No se pudo actualizar el directorio de usuarios.</p>
        <Button variant="outline" onClick={() => void query.refetch()}>Reintentar</Button>
      </div>
    );
  }

  return (
    <Card className="py-0">
      <CardContent className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div role="group" aria-label="Filtrar por conexión" className="flex flex-wrap gap-2">
            <Button variant={onlyOnline ? "outline" : "default"} aria-pressed={!onlyOnline} onClick={() => setOnlyOnline(false)}>
              Todos ({users.length})
            </Button>
            <Button variant={onlyOnline ? "default" : "outline"} aria-pressed={onlyOnline} onClick={() => setOnlyOnline(true)}>
              Conectados ({onlineCount})
            </Button>
          </div>
          <label className="relative w-full sm:max-w-72">
            <span className="sr-only">Buscar por nombre, correo o rol</span>
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar usuario" className="pl-9" />
          </label>
        </div>
        <Table exportData={{
          filename: "usuarios",
          headers: ["Usuario", "Correo", "Rol", "Conexión", "Inicio de sesión"],
          rows: visibleUsers.map(exportRow),
          allRows: sortedUsers.map(exportRow),
        }}>
          <TableHeader>
            <TableRow>
              <TableHead className="px-4">Usuario</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Conexión</TableHead>
              <TableHead className="pr-4">Inicio de sesión</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleUsers.map(({ user, online, sessionStartedAt }) => (
              <TableRow key={user?.id ?? user?.email}>
                <TableCell className="px-4 py-3">
                  <p className="font-medium">{[user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Sin nombre"}</p>
                  <p className="text-xs text-muted-foreground">{user?.email ?? "Correo sin registrar"}</p>
                </TableCell>
                <TableCell>{roleLabel(user?.role)}</TableCell>
                <TableCell>
                  {online ? (
                    <Badge variant="outline" className="border-hub-neon-green/25 bg-hub-neon-green/10 text-hub-neon-green">
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
                      Conectado
                    </Badge>
                  ) : <span className="text-muted-foreground">Desconectado</span>}
                </TableCell>
                <TableCell className="pr-4 tabular-nums">
                  {online && sessionStartedAt ? (
                    <time dateTime={sessionStartedAt}>{formatDateTime(sessionStartedAt)}</time>
                  ) : online ? "Sin registro" : "—"}
                </TableCell>
              </TableRow>
            ))}
            {!visibleUsers.length && (
              <TableRow>
                <TableCell colSpan={4} className="p-6 text-center text-muted-foreground">
                  {search.trim() ? "No se encontraron usuarios con esa búsqueda." : onlyOnline ? "No hay usuarios conectados." : "No hay usuarios registrados."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export default function UsuariosPage() {
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <header className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Users aria-hidden="true" className="size-5" />
        </span>
        <h1 className="font-title text-3xl font-bold">Usuarios</h1>
      </header>
      {isAdmin ? <UserDirectory /> : <p role="alert">Esta sección está disponible para Administración.</p>}
    </section>
  );
}
