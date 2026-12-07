import type { Role } from "@/lib/stores/auth";

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administración",
  CAJA: "Caja",
  CHEF: "Cocina",
  CLIENTE: "Cliente",
  WAITER: "Mesero",
};

export function roleLabel(role?: string): string {
  return role ? ROLE_LABELS[role as Role] ?? role : "Rol sin registrar";
}
