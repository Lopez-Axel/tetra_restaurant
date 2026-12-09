"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { DirectOrderShortcut } from "@/components/orders/direct-order-shortcut";
import { DirectPaymentShortcut } from "@/components/payments/direct-payment-shortcut";
import { Button } from "@/components/ui/button";
import { useHorizontalSwipe } from "@/lib/hooks/useHorizontalSwipe";
import { useAuthStore } from "@/lib/stores/auth";

export function QuickActions() {
  const pathname = usePathname();
  const token = useAuthStore((state) => state.accessToken);
  const hydrated = useAuthStore((state) => state.hasHydrated);
  const user = useAuthStore((state) => state.user);
  const staff = !!token && (user?.role === "WAITER" || user?.role === "CAJA" || user?.role === "ADMIN");
  const customer = !!token && user?.role === "CLIENTE";
  const visitor = !token && pathname === "/menu";
  const [hidden, setHidden] = useState(false);
  const swipe = useHorizontalSwipe((direction) => setHidden(direction === "right"));

  if (!hydrated || !(staff || customer || visitor) || ["/login", "/register", "/verify-otp"].includes(pathname)) return null;

  const title = hidden ? "Mostrar atajos" : "Ocultar atajos";
  const sessionKey = visitor ? "visitante" : `${user?.role}:${user?.id ?? ""}`;

  return (
    <div
      className="pointer-events-none fixed right-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 flex max-w-full touch-pan-y items-end sm:bottom-6"
      {...swipe}
    >
      <Button
        variant="outline"
        size="icon"
        className="pointer-events-auto h-11 w-8 rounded-r-none border-r-0 bg-background shadow-sm"
        aria-label={title}
        title={title}
        aria-expanded={!hidden}
        aria-controls="restaurant-quick-actions"
        onClick={() => setHidden(!hidden)}
      >
        {hidden ? <ChevronLeft aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
      </Button>
      <div
        id="restaurant-quick-actions"
        inert={hidden}
        className={cn(
          "grid shrink-0 transition-[grid-template-columns] duration-200 motion-reduce:transition-none",
          hidden ? "grid-cols-[0fr]" : "grid-cols-[1fr]"
        )}
      >
        <div className="min-w-0 overflow-clip">
          <div className="flex w-max flex-col items-stretch gap-1.5 pr-3 sm:flex-row sm:gap-2 sm:pr-6 [&>button]:pointer-events-auto">
            <DirectOrderShortcut
              key={`pedido:${sessionKey}`}
              authenticated={staff || customer}
              canCharge={staff}
              title={staff ? "Crear pedido directo" : "Hacer Pedido"}
            />
            {(staff || customer) && (
              <DirectPaymentShortcut key={`cobro:${sessionKey}`} canCharge={staff} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
