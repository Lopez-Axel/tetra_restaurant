"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, ChevronRight, QrCode, Receipt } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { paymentsApi } from "@/lib/api/payments";
import { useCajaOperational } from "@/lib/hooks/useCaja";
import { useCarouselOrders, useOrder } from "@/lib/hooks/useOrders";
import { useConfirmPayment, useCreatePayment } from "@/lib/hooks/usePayments";
import { directPaymentSchema, PAYMENT_METHODS, type DirectPaymentValues } from "@/lib/schemas/payments";
import { BOLIVIAN_BANKS } from "@/lib/utils/bolivian-banks";
import { getErrorMessage } from "@/lib/utils/errors";
import { formatAmount } from "@/lib/utils/money";
import { PAYMENT_METHOD_LABELS } from "@/lib/utils/payments";

function BusinessQr() {
  return (
    <Image
      src="/chant-qr.jpeg"
      alt="Código QR de pago del negocio"
      width={929}
      height={1280}
      sizes="(max-width: 480px) 90vw, 360px"
      className="mx-auto h-auto max-h-[70dvh] w-auto max-w-full rounded-lg object-contain"
    />
  );
}

export function DirectPaymentShortcut({ canCharge }: { canCharge: boolean }) {
  const [qrOpen, setQrOpen] = useState(false);

  return canCharge ? <StaffPaymentPanel /> : (
    <Sheet open={qrOpen} onOpenChange={setQrOpen}>
      <SheetTrigger render={<Button variant="outline" className="h-11 shadow-lg" />}>
        <QrCode aria-hidden="true" /> Ver QR
      </SheetTrigger>
      <SheetContent side="right" onSwipeClose={() => setQrOpen(false)} className="w-md max-w-full">
        <SheetHeader className="border-b pr-12">
          <SheetTitle className="font-title text-xl">Ver QR</SheetTitle>
        </SheetHeader>
        <div className="min-h-0 touch-pan-y overflow-y-auto overscroll-contain p-3 sm:p-4"><BusinessQr /></div>
      </SheetContent>
    </Sheet>
  );
}

function StaffPaymentPanel() {
  const [open, setOpen] = useState(false);
  const [orderId, setOrderId] = useState<string>();
  const orders = useCarouselOrders(open && !orderId);
  const served = (orders.data ?? []).flatMap((order) =>
    order.id && order.orderStatusName === "SERVED" ? [{ ...order, id: order.id }] : []
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<Button variant="secondary" className="h-11 shadow-lg" />}>
        <Receipt aria-hidden="true" /> Cobro directo
      </SheetTrigger>
      <SheetContent side="right" keepMounted onSwipeClose={() => setOpen(false)} className="w-md max-w-full">
        <SheetHeader className="border-b pr-12">
          <SheetTitle className="font-title text-xl">Cobro directo</SheetTitle>
          <SheetDescription>Registra el total de un pedido servido en una sola cuenta.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain p-3 sm:p-4">
          {orderId ? (
            <DirectPaymentForm key={orderId} orderId={orderId} open={open} onBack={() => setOrderId(undefined)} />
          ) : orders.isLoading ? (
            <p role="status" className="text-sm text-muted-foreground">Cargando pedidos servidos…</p>
          ) : orders.isError ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm text-destructive">No se pudieron cargar los pedidos servidos.</p>
              <Button variant="outline" onClick={() => void orders.refetch()}>Reintentar</Button>
            </div>
          ) : served.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay pedidos servidos.</p>
          ) : (
            <ul className="space-y-3">
              {served.map((order) => (
                <li key={order.id}>
                  <Button variant="outline" className="h-auto w-full justify-between gap-3 rounded-xl p-4 text-left whitespace-normal" onClick={() => setOrderId(order.id)}>
                    <span className="space-y-1">
                      <span className="block font-semibold">Pedido #{order.id.slice(0, 8)}</span>
                      <span className="block text-xs text-muted-foreground">
                        {order.tableNumber == null ? "Sin mesa" : `Mesa ${order.tableNumber}`}
                        {order.waiterName && ` · ${order.waiterName}`}
                      </span>
                    </span>
                    <span className="ml-auto shrink-0 tabular-nums">{formatAmount(order.total)}</span>
                    <ChevronRight className="shrink-0" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function DirectPaymentForm({ orderId, open, onBack }: { orderId: string; open: boolean; onBack: () => void }) {
  const order = useOrder(orderId);
  const caja = useCajaOperational(open, open);
  const create = useCreatePayment();
  const confirm = useConfirmPayment();
  const submitting = useRef(false);
  const [error, setError] = useState<string>();
  const { control, register, setValue, handleSubmit, formState } = useForm<DirectPaymentValues>({
    resolver: zodResolver(directPaymentSchema),
    defaultValues: { paymentMethod: "CASH", payeeName: "", bank: "", otherBank: "" },
  });
  const method = useWatch({ control, name: "paymentMethod" });
  const bank = useWatch({ control, name: "bank" });
  const total = order.data?.total;
  const canOperate = caja.data === true && !caja.isError;
  const canSubmit = canOperate && !order.isError && order.data?.orderStatusName === "SERVED" && total != null;

  async function submit({ paymentMethod, payeeName, bank, otherBank }: DirectPaymentValues) {
    if (!canSubmit || submitting.current) return;
    submitting.current = true;
    setError(undefined);
    try {
      // Recupera un intento pendiente si la creación anterior se guardó antes de un fallo de confirmación.
      const payments = await paymentsApi.byOrder(orderId);
      const active = payments.filter(({ status }) => status === "PENDING" || status === "CONFIRMED");
      const pending = active[0];
      if (pending && (
        active.length !== 1 || pending.status !== "PENDING" || pending.amount !== total
      )) {
        throw new Error("El pedido ya tiene pagos que impiden cobrarlo en una sola cuenta.");
      }
      if (pending && pending.paymentMethod !== paymentMethod) {
        const pendingLabel = pending.paymentMethod === "TRANSFER" ? "Transferencia" :
          pending.paymentMethod ? PAYMENT_METHOD_LABELS[pending.paymentMethod] : "sin especificar";
        throw new Error(`Ya existe un cobro pendiente con el método ${pendingLabel}.`);
      }
      const payment = pending ?? await create.mutateAsync({ orderId, paymentMethod });
      if (!payment.id) throw new Error("No se pudo identificar el cobro.");
      if (payment.amount !== total) throw new Error("El total del pedido cambió. Vuelve a seleccionar el pedido.");
      const bankName = bank === "Otro" ? otherBank : bank;
      await confirm.mutateAsync({
        id: payment.id,
        body: { payeeName, bankReference: paymentMethod === "QR" ? bankName : undefined },
      });
    } catch (error) {
      setError(getErrorMessage(error, "No se pudo registrar el cobro"));
      void order.refetch();
    } finally {
      submitting.current = false;
    }
  }

  const back = (
    <Button type="button" variant="ghost" onClick={onBack} disabled={formState.isSubmitting}>
      <ArrowLeft aria-hidden="true" /> Volver a pedidos
    </Button>
  );
  if (confirm.data) {
    return (
      <div className="space-y-4">
        <div role="status" className="space-y-2 rounded-lg border bg-muted p-4">
          <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-4 text-primary" aria-hidden="true" /> Cobro registrado</p>
          <p className="text-sm">{formatAmount(confirm.data.amount)} · {confirm.data.payeeName}</p>
          {confirm.data.receiptNumber && <p className="text-sm text-muted-foreground">Recibo {confirm.data.receiptNumber}</p>}
        </div>
        {back}
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={(event) => void handleSubmit(submit)(event)} noValidate>
      {back}
      <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted p-4">
        <span className="font-medium">Pedido #{orderId.slice(0, 8)}</span>
        <span className="font-semibold tabular-nums">{formatAmount(total)}</span>
      </div>
      {order.isLoading && <p role="status" className="text-sm">Consultando el pedido…</p>}
      {order.isError && <p role="alert" className="text-sm text-destructive">No se pudo consultar el pedido.</p>}
      {order.data && order.data.orderStatusName !== "SERVED" && (
        <p role="status" className="text-sm text-muted-foreground">El pedido ya no está disponible para el cobro.</p>
      )}
      <div className="space-y-2">
        <Label htmlFor="direct-payment-method">Método de pago</Label>
        <Select value={method} disabled={formState.isSubmitting} onValueChange={(value) => {
          if (value === "CASH" || value === "QR") setValue("paymentMethod", value);
        }}>
          <SelectTrigger id="direct-payment-method" className="w-full">
            <SelectValue>{(value: DirectPaymentValues["paymentMethod"]) => PAYMENT_METHOD_LABELS[value]}</SelectValue>
          </SelectTrigger>
          <SelectContent>{PAYMENT_METHODS.map((value) => <SelectItem key={value} value={value}>{PAYMENT_METHOD_LABELS[value]}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      {method === "QR" && (
        <div className="space-y-3">
          <details className="rounded-lg border p-3 text-sm">
            <summary className="cursor-pointer font-medium">Ver QR del negocio</summary>
            <div className="mt-3"><BusinessQr /></div>
          </details>
          <div className="space-y-2">
            <Label htmlFor="direct-payment-bank">Referencia bancaria</Label>
            <Select value={bank || null} disabled={formState.isSubmitting} onValueChange={(value) => setValue("bank", value ?? "", { shouldValidate: true })}>
              <SelectTrigger id="direct-payment-bank" className="w-full" aria-invalid={!!formState.errors.bank}>
                <SelectValue placeholder="Selecciona el banco" />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false}>
                {BOLIVIAN_BANKS.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
                <SelectItem value="Otro">Otro</SelectItem>
              </SelectContent>
            </Select>
            {formState.errors.bank && <p role="alert" className="text-sm text-destructive">{formState.errors.bank.message}</p>}
          </div>
          {bank === "Otro" && (
            <div className="space-y-2">
              <Label htmlFor="direct-payment-other-bank">Nombre de la entidad</Label>
              <Input id="direct-payment-other-bank" maxLength={100} disabled={formState.isSubmitting} aria-invalid={!!formState.errors.otherBank} {...register("otherBank")} />
              {formState.errors.otherBank && <p role="alert" className="text-sm text-destructive">{formState.errors.otherBank.message}</p>}
            </div>
          )}
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor="direct-payment-name">Cobro a nombre de</Label>
        <Input id="direct-payment-name" maxLength={100} disabled={formState.isSubmitting} aria-invalid={!!formState.errors.payeeName} {...register("payeeName")} />
        {formState.errors.payeeName && <p role="alert" className="text-sm text-destructive">{formState.errors.payeeName.message}</p>}
      </div>
      {caja.isError || caja.data === false ? (
        <p role="status" className="text-sm text-muted-foreground">{caja.isError ? "No se pudo verificar el estado de caja." : "La caja está cerrada."}</p>
      ) : caja.isLoading && <p role="status" className="text-sm text-muted-foreground">Verificando la caja…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={!canSubmit || formState.isSubmitting}>
        {formState.isSubmitting ? "Registrando…" : "Registrar cobro"}
      </Button>
    </form>
  );
}
