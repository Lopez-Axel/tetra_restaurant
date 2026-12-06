import { cn } from "cn";
import {
  orderStatusLabel,
  type OrderStatusName,
} from "@/lib/utils/order-status";

// Clases completas (no concatenadas) para que Tailwind las detecte.
export const ORDER_STATUS_STYLES: Record<
  string,
  { dot: string; badge: string; outline: string }
> = {
  CONFIRMED: {
    dot: "bg-hub-electric-soft",
    badge:
      "bg-hub-electric-soft/15 text-hub-electric-soft ring-1 ring-hub-electric-soft/40",
    outline:
      "border-hub-electric-soft/40 text-hub-electric-soft hover:bg-hub-electric-soft/10 hover:text-hub-electric-soft",
  },
  SERVED: {
    dot: "bg-hub-neon-green",
    badge:
      "bg-hub-neon-green/15 text-hub-neon-green ring-1 ring-hub-neon-green/40",
    outline:
      "border-hub-neon-green/40 text-hub-neon-green hover:bg-hub-neon-green/10 hover:text-hub-neon-green",
  },
  CANCELLED: {
    dot: "bg-hub-neon-red",
    badge:
      "bg-hub-neon-red/15 text-hub-neon-red ring-1 ring-hub-neon-red/40",
    outline:
      "border-hub-neon-red/40 text-hub-neon-red hover:bg-hub-neon-red/10 hover:text-hub-neon-red",
  },
};

interface OrderStatusBadgeProps {
  name?: string | null;
  colorHex?: string | null;
  className?: string;
}

export function OrderStatusBadge({
  name,
  colorHex,
  className,
}: OrderStatusBadgeProps) {
  if (!name) {
    return <span className="text-muted-foreground">—</span>;
  }

  const label = orderStatusLabel(name as OrderStatusName);
  const style = ORDER_STATUS_STYLES[name];

  // Estados conocidos: colores fijos del tema
  if (style) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
          style.badge,
          className
        )}
      >
        <span className={cn("size-1.5 rounded-full", style.dot)} />
        {label}
      </span>
    );
  }

  // Otros estados: usa el colorHex que manda el backend
  const hasColor = !!colorHex && /^#[0-9a-fA-F]{6}$/.test(colorHex);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
        !hasColor && "bg-muted text-muted-foreground",
        className
      )}
      style={
        hasColor
          ? {
              color: colorHex!,
              backgroundColor: `${colorHex}26`,
              boxShadow: `inset 0 0 0 1px ${colorHex}66`,
            }
          : undefined
      }
    >
      <span
        className="size-1.5 rounded-full bg-current"
        aria-hidden="true"
      />
      {label}
    </span>
  );
}