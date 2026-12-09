"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Banknote,
  Check,
  Eye,
  FileText,
  Plus,
  QrCode,
  Receipt,
  Trash2,
  X,
} from "lucide-react";
import { useCajaOperational } from "@/lib/hooks/useCaja";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PaymentFormDialog } from "@/components/payments/payment-form-dialog";
import { ConfirmDialog } from "@/components/tables/confirm-dialog";
import {
  useConfirmPayment,
  useDeletePayment,
  useFailPayment,
  usePaymentReceipt,
  usePayments,
} from "@/lib/hooks/usePayments";
import { useOrder, useOrderDetails } from "@/lib/hooks/useOrders";
import { useAuthStore } from "@/lib/stores/auth";
import { usePaymentsUiStore } from "@/lib/stores/payments";
import { paymentsApi } from "@/lib/api/payments";
import { collectExportPages } from "@/lib/utils/csv";
import { BRAND_NAME } from "@/lib/brand";
import { PAYMENT_STATUSES } from "@/lib/schemas/payments";
import { formatDateTime } from "@/lib/utils/dates";
import { formatAmount } from "@/lib/utils/money";
import {
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_STYLES,
  paymentMethodLabel,
  paymentStatusLabel,
} from "@/lib/utils/payments";
import type { components } from "@/types/api";

type PaymentResponse = components["schemas"]["PaymentResponse"];
type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

function PaymentStatusBadge({ status }: { status?: string }) {
  const styles =
    status && status in PAYMENT_STATUS_STYLES
      ? PAYMENT_STATUS_STYLES[status as PaymentStatus]
      : "bg-muted text-muted-foreground ring-1 ring-border";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${styles}`}
    >
      {status === "CONFIRMED" ? (
        <Check className="size-3" />
      ) : status === "FAILED" || status === "EXPIRED" ? (
        <X className="size-3" />
      ) : (
        <span className="size-1.5 rounded-full bg-current" />
      )}
      {paymentStatusLabel(status)}
    </span>
  );
}

function ConfirmPaymentDialog({
  payment,
  onClose,
}: {
  payment: PaymentResponse | null;
  onClose: () => void;
}) {
  const [payeeName, setPayeeName] = useState(payment?.payeeName ?? "");
  const [bankReference, setBankReference] = useState("");
  const confirmPayment = useConfirmPayment();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!payment?.id) return;
    confirmPayment.mutate(
      {
        id: payment.id,
        body: {
          payeeName: payeeName.trim() || undefined,
          bankReference: bankReference.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          setPayeeName("");
          setBankReference("");
          onClose();
        },
      }
    );
  }

  return (
    <Dialog
      open={!!payment}
      onOpenChange={(open) => {
        if (!open && !confirmPayment.isPending) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirmar pago</DialogTitle>
          <DialogDescription>
            Confirma que recibiste el importe del pago{" "}
            {payment?.receiptNumber ?? payment?.id?.slice(0, 8)}.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <div className="space-y-2">
            <label htmlFor="payee-name" className="text-sm font-medium">
              Nombre de quien paga
            </label>
            <Input
              id="payee-name"
              maxLength={100}
              value={payeeName}
              onChange={(event) => setPayeeName(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="bank-reference" className="text-sm font-medium">
              Referencia bancaria
            </label>
            <Input
              id="bank-reference"
              value={bankReference}
              onChange={(event) => setBankReference(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={confirmPayment.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={confirmPayment.isPending}>
              {confirmPayment.isPending ? "Confirmando..." : "Confirmar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Receipt = NonNullable<ReturnType<typeof usePaymentReceipt>["data"]>;

function ReceiptBody({ receipt }: { receipt: Receipt }) {
  return (
    <article className="space-y-4 rounded-lg border p-5">
      <div className="text-center">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          {BRAND_NAME} · Comprobante de pago
        </p>
        <h2 className="mt-1 text-xl font-bold">{receipt.folio ?? "Recibo"}</h2>
      </div>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <p>
          <span className="block text-xs text-muted-foreground">Orden</span>
          #{receipt.orderId?.slice(0, 8) ?? "—"}
        </p>
        <p>
          <span className="block text-xs text-muted-foreground">Mesa</span>
          {receipt.tableNumber ?? "—"}
        </p>
        <p>
          <span className="block text-xs text-muted-foreground">Fecha</span>
          {formatDateTime(receipt.paymentDate)}
        </p>
        <p>
          <span className="block text-xs text-muted-foreground">Método</span>
          {paymentMethodLabel(receipt.paymentMethod)}
        </p>
        <p>
          <span className="block text-xs text-muted-foreground">Pagado por</span>
          {receipt.payeeName || "—"}
        </p>
        <p>
          <span className="block text-xs text-muted-foreground">Confirmado por</span>
          {receipt.confirmedBy || "—"}
        </p>
        {receipt.bankReference && (
          <p className="col-span-2">
            <span className="block text-xs text-muted-foreground">
              Referencia bancaria
            </span>
            {receipt.bankReference}
          </p>
        )}
      </div>
      <div className="border-t pt-3">
        <div className="space-y-2">
          {(receipt.items ?? []).map((item, index) => (
            <div
              key={item.orderDetailId ?? index}
              className="flex justify-between gap-3 text-sm"
            >
              <span>
                {item.quantity} × {item.dishName ?? "Plato"}
              </span>
              <span>{formatAmount(item.subtotal)}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex justify-between border-t pt-3 font-semibold">
          <span>Total</span>
          <span>{formatAmount(receipt.amount)}</span>
        </div>
      </div>
    </article>
  );
}

function PaymentReceiptDialog({
  paymentId,
  onClose,
}: {
  paymentId: string | null;
  onClose: () => void;
}) {
  const receiptQuery = usePaymentReceipt(paymentId ?? "", !!paymentId);
  const receipt = receiptQuery.data;

  return (
    <Dialog
      open={!!paymentId}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Recibo de pago</DialogTitle>
          <DialogDescription>
            Recibo imprimible del cobro confirmado.
          </DialogDescription>
        </DialogHeader>
        {receiptQuery.isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Cargando recibo...
          </p>
        ) : receiptQuery.isError ? (
          <p role="alert" className="py-8 text-center text-sm text-destructive">
            No se pudo cargar el recibo.
          </p>
        ) : receipt ? (
          <ReceiptBody receipt={receipt} />
        ) : null}
        <DialogFooter>
          <Button variant="outline" className="h-10 px-4" onClick={onClose}>
            Cerrar
          </Button>
          <Button
            className="h-10 gap-2 px-4"
            onClick={() => window.print()}
            disabled={!receipt}
          >
            <FileText className="size-4" />
            Imprimir recibo
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Copia solo para impresión, fuera del dialog */}
      {receipt &&
        typeof document !== "undefined" &&
        createPortal(
          <div id="print-root">
            <ReceiptBody receipt={receipt} />
          </div>,
          document.body
        )}
    </Dialog>
  );
}

function PaymentDetailsDialog({
  payment,
  onClose,
  onConfirm,
  onFail,
}: {
  payment: PaymentResponse | null;
  onClose: () => void;
  onConfirm: (payment: PaymentResponse) => void;
  onFail: (payment: PaymentResponse) => void;
}) {
  const orderId = payment?.orderId ?? "";
  const orderQuery = useOrder(orderId);
  const orderDetailsQuery = useOrderDetails(orderId);

  const isPending = payment?.status === "PENDING";
  const canConfirm =
    isPending &&
    (payment?.paymentMethod === "CASH" || payment?.paymentMethod === "QR");

  return (
    <Dialog
      open={!!payment}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Detalle del cobro</DialogTitle>
          <DialogDescription>
            Información del cobro para revisar antes de confirmarlo.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/50 p-4 ring-1 ring-border">
          <div>
            <p className="text-xs text-muted-foreground">Monto a cobrar</p>
            <p className="text-3xl font-bold tabular-nums">
              {formatAmount(payment?.amount)}
            </p>
          </div>
          <PaymentStatusBadge status={payment?.status} />
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <p>
            <span className="block text-xs text-muted-foreground">Recibo</span>
            {payment?.receiptNumber ?? `#${payment?.id?.slice(0, 8) ?? "—"}`}
          </p>
          <p>
            <span className="block text-xs text-muted-foreground">Orden</span>
            #{payment?.orderId?.slice(0, 8) ?? "—"}
          </p>
          <p>
            <span className="block text-xs text-muted-foreground">Mesa</span>
            {orderQuery.data?.tableNumber ?? "—"}
          </p>
          <p>
            <span className="block text-xs text-muted-foreground">Método</span>
            {paymentMethodLabel(payment?.paymentMethod)}
          </p>
          <p>
            <span className="block text-xs text-muted-foreground">Fecha</span>
            {payment?.paymentDate || payment?.createdAt
              ? formatDateTime(payment.paymentDate ?? payment.createdAt)
              : "—"}
          </p>
          {payment?.payeeName && (
            <p>
              <span className="block text-xs text-muted-foreground">
                Pagado por
              </span>
              {payment.payeeName}
            </p>
          )}
          {payment?.bankReference && (
            <p className="col-span-2">
              <span className="block text-xs text-muted-foreground">
                Referencia bancaria
              </span>
              {payment.bankReference}
            </p>
          )}
        </div>

        {orderQuery.isError && (
          <p role="alert" className="text-sm text-destructive">
            No se pudo cargar el número de mesa.
          </p>
        )}

        <div className="space-y-2 border-t pt-3">
          <h3 className="text-sm font-semibold">Platos de la orden</h3>
          {orderDetailsQuery.isLoading ? (
            <p className="text-sm text-muted-foreground">Cargando platos...</p>
          ) : orderDetailsQuery.isError ? (
            <p role="alert" className="text-sm text-destructive">
              No se pudieron cargar los platos de la orden.
            </p>
          ) : orderDetailsQuery.data?.length ? (
            orderDetailsQuery.data.map((detail, index) => (
              <div
                key={detail.id ?? index}
                className="flex justify-between gap-3 text-sm"
              >
                <span>
                  {detail.quantity ?? "—"} × {detail.dishName ?? "Plato"}
                </span>
                <span className="tabular-nums">
                  {formatAmount(detail.subtotal)}
                </span>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              Esta orden no tiene platos registrados.
            </p>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" className="h-10 px-4" onClick={onClose}>
            Cerrar
          </Button>
          {isPending && payment && (
            <Button
              variant="outline"
              className="h-10 gap-2 border-destructive/50 px-4 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                onClose();
                onFail(payment);
              }}
            >
              <X className="size-4" />
              Marcar fallido
            </Button>
          )}
          {canConfirm && payment && (
            <Button
              className="h-10 gap-2 bg-emerald-600 px-4 font-semibold text-white hover:bg-emerald-700"
              onClick={() => {
                onClose();
                onConfirm(payment);
              }}
            >
              <Check className="size-4" />
              Aceptar pago
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function QrCodeDialog({
  payment,
  onClose,
}: {
  payment: PaymentResponse | null;
  onClose: () => void;
}) {
  const qrCodeSrc =
    payment?.paymentMethod === "QR" ? "/chant-qr.jpeg" : undefined;

  return (
    <Dialog open={!!payment} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Código QR del pago</DialogTitle>
          <DialogDescription>
            Orden #{payment?.orderId?.slice(0, 8) ?? "—"} ·{" "}
            {formatAmount(payment?.amount)}
          </DialogDescription>
        </DialogHeader>
        {qrCodeSrc ? (
          <img
            src={qrCodeSrc}
            alt={
              payment?.paymentMethod === "QR"
                ? "Código QR estático del local"
                : "Código QR para pagar"
            }
            className="mx-auto max-h-80 max-w-full rounded-lg bg-white p-3"
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Este pago no tiene un código QR disponible.
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" className="h-10 px-4" onClick={onClose}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaymentActions({
  payment,
  isAdmin,
  canOperate,
  onShowQr,
  onConfirm,
  onFail,
  onViewReceipt,
  onViewDetails,
  onDelete,
}: {
  payment: PaymentResponse;
  isAdmin: boolean;
  canOperate: boolean;
  onShowQr: () => void;
  onConfirm: () => void;
  onFail: () => void;
  onViewReceipt: () => void;
  onViewDetails: () => void;
  onDelete: () => void;
}) {
  const isPending = payment.status === "PENDING";
  const isConfirmed = payment.status === "CONFIRMED";
  const canConfirm =
    isPending &&
    (payment.paymentMethod === "CASH" || payment.paymentMethod === "QR");

  return (
    <div className="flex flex-col items-end gap-1 sm:gap-2">
      {/* Acciones principales */}
      <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-2">
        {payment.paymentMethod === "QR" && isPending && (
          <Button
            variant="outline"
            className="h-8 w-8 gap-1 px-0 sm:h-9 sm:w-auto sm:gap-2 sm:px-3 sm:text-sm"
            onClick={onShowQr}
            disabled={!canOperate}
          >
            <QrCode className="size-4" />
            <span className="sr-only sm:not-sr-only">Ver QR</span>
          </Button>
        )}

        {canConfirm && (
          <Button
            className="h-8 w-8 gap-1 px-0 sm:h-9 sm:w-auto sm:gap-2 bg-emerald-600 sm:px-3 sm:text-sm font-semibold text-white hover:bg-emerald-700"
            onClick={onConfirm}
            disabled={!canOperate}
          >
            <Check className="size-4" />
            <span className="sr-only sm:not-sr-only">Aceptar</span>
          </Button>
        )}

        {isPending && (
          <Button
            variant="outline"
            className="h-8 w-8 gap-1 px-0 sm:h-9 sm:w-auto sm:gap-2 border-destructive/50 sm:px-3 sm:text-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={onFail}
            disabled={!canOperate}
          >
            <X className="size-4" />
            <span className="sr-only sm:not-sr-only">Fallido</span>
          </Button>
        )}

        {isConfirmed && (
          <Button
            className="h-8 w-8 gap-1 px-0 sm:h-9 sm:w-auto sm:gap-2 sm:px-3 sm:text-sm font-semibold"
            onClick={onViewReceipt}
          >
            <FileText className="size-4" />
            <span className="sr-only sm:not-sr-only">Recibo</span>
          </Button>
        )}
      </div>

      {/* Acciones secundarias */}
      <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-2">
        <Button
          variant="secondary"
          className="h-8 w-8 gap-1 px-0 sm:h-9 sm:w-auto sm:gap-2 sm:px-3 sm:text-sm"
          onClick={onViewDetails}
        >
          <Eye className="size-4" />
          <span className="sr-only sm:not-sr-only">Detalle</span>
        </Button>

        {isAdmin && (
          <Button
            variant="outline"
            className="h-8 w-8 gap-1 px-0 sm:h-9 sm:w-auto sm:gap-2 border-destructive/40 sm:px-3 sm:text-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={onDelete}
            disabled={!canOperate}
          >
            <Trash2 className="size-4" />
            <span className="sr-only sm:not-sr-only">Eliminar</span>
          </Button>
        )}
      </div>
    </div>
  );
}

export default function PagosPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Cargando pagos…</p>}>
      <PaymentsScreen />
    </Suspense>
  );
}

function PaymentsScreen() {
  const router = useRouter();
  const directOrderId = useSearchParams().get("pedido") || undefined;
  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "ADMIN";
  const status = usePaymentsUiStore((state) => state.status);
  const search = usePaymentsUiStore((state) => state.search);
  const pageIndex = usePaymentsUiStore((state) => state.pageIndex);
  const pageSize = usePaymentsUiStore((state) => state.pageSize);
  const setStatus = usePaymentsUiStore((state) => state.setStatus);
  const setSearch = usePaymentsUiStore((state) => state.setSearch);
  const setPageIndex = usePaymentsUiStore((state) => state.setPageIndex);
  const setPageSize = usePaymentsUiStore((state) => state.setPageSize);
  const paymentsQuery = usePayments({
    status: status ?? undefined,
    page: pageIndex,
    size: pageSize,
    sort: ["paymentDate,desc"],
  });
  const failPayment = useFailPayment();
  const caja = useCajaOperational();
  const canOperate = caja.data === true && !caja.isError;
  const deletePayment = useDeletePayment();
  const [createOpen, setCreateOpen] = useState(false);
  const [confirming, setConfirming] = useState<PaymentResponse | null>(null);
  const [failingPayment, setFailingPayment] = useState<PaymentResponse | null>(
    null
  );
  const [deletingPayment, setDeletingPayment] = useState<PaymentResponse | null>(
    null
  );
  const [viewingPayment, setViewingPayment] = useState<PaymentResponse | null>(
    null
  );
  const [receiptPaymentId, setReceiptPaymentId] = useState<string | null>(null);
  const [qrPayment, setQrPayment] = useState<PaymentResponse | null>(null);

  function matchesSearch(payment: PaymentResponse) {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return true;
    return [
      payment.id,
      payment.orderId,
      payment.receiptNumber,
      payment.bankReference,
      payment.payeeName,
    ].some((value) => value?.toLocaleLowerCase().includes(query));
  }
  const payments = (paymentsQuery.data?.content ?? []).filter(matchesSearch);

  async function exportPayments(filtered: boolean) {
    const rows = await collectExportPages((page, size) => paymentsApi.list({
      page, size, status: filtered ? status ?? undefined : undefined, sort: ["paymentDate,desc", "id,asc"],
    }));
    return (filtered ? rows.filter(matchesSearch) : rows).map((payment) => [
      payment.receiptNumber ?? payment.id, payment.orderId, payment.payeeName,
      paymentMethodLabel(payment.paymentMethod), payment.amount, paymentStatusLabel(payment.status),
      formatDateTime(payment.paymentDate ?? payment.expiresAt),
    ]);
  }

  const totalElements = paymentsQuery.data?.totalElements ?? 0;
  const totalPages = paymentsQuery.data?.totalPages ?? 0;
  const currentPageAmount = payments.reduce(
    (total, payment) => total + (payment.amount ?? 0),
    0
  );

  function markFailed(payment: PaymentResponse) {
    if (!payment.id) return;
    setFailingPayment(payment);
  }

  function removePayment(payment: PaymentResponse) {
    if (!payment.id) return;
    setDeletingPayment(payment);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-primary/40">
            <Receipt className="size-5 text-hub-electric-soft" />
          </span>
          <div>
            <h1 className="font-title text-3xl font-bold text-foreground">Pagos</h1>
            <p className="text-muted-foreground">
              Cobros, estados y recibos de las órdenes.
            </p>
          </div>
        </div>
        <Button
          size="lg"
          onClick={() => setCreateOpen(true)}
          disabled={!canOperate}
          data-icon="inline-start"
          className="w-full sm:w-auto"
        >
          <Plus />
          Registrar cobro
        </Button>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="bg-card py-0 ring-1 ring-border">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="rounded-xl bg-hub-electric-soft/10 p-2 text-hub-electric-soft">
              <Banknote className="size-5" />
            </span>
            <div>
              <p className="text-sm text-muted-foreground">Pagos encontrados</p>
              <p className="text-xl font-semibold">{totalElements}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card py-0 ring-1 ring-border">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="rounded-xl bg-hub-neon-green/10 p-2 text-hub-neon-green">
              <Receipt className="size-5" />
            </span>
            <div>
              <p className="text-sm text-muted-foreground">
                Importe de la página actual
              </p>
              <p className="text-xl font-semibold">{formatAmount(currentPageAmount)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-card py-0 ring-1 ring-border">
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por orden, recibo, referencia o pagador"
              aria-label="Buscar pagos"
              className="sm:max-w-md"
            />
            <Select
              value={status ?? "ALL"}
              onValueChange={(value) =>
                setStatus(value && value !== "ALL" ? (value as PaymentStatus) : null)
              }
            >
              <SelectTrigger className="w-full sm:w-52" aria-label="Filtrar por estado">
                <SelectValue placeholder="Todos los estados" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos los estados</SelectItem>
                {PAYMENT_STATUSES.map((paymentStatus) => (
                  <SelectItem key={paymentStatus} value={paymentStatus}>
                    {PAYMENT_STATUS_LABELS[paymentStatus]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {paymentsQuery.isError ? (
            <div role="alert" className="rounded-lg border border-destructive/40 p-6 text-center">
              <p className="font-medium">No se pudieron cargar los pagos.</p>
              <Button
                className="mt-3"
                variant="outline"
                onClick={() => void paymentsQuery.refetch()}
              >
                Reintentar
              </Button>
            </div>
          ) : (
            <>
              <div className="rounded-lg border">
                <Table containerClassName="max-h-[65vh]" exportData={{
                  filename: "pagos",
                  headers: ["Pago", "Pedido", "Cliente", "Método", "Importe (BOB)", "Estado", "Fecha"],
                  rows: () => exportPayments(true),
                  allRows: () => exportPayments(false),
                }}>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pago</TableHead>
                      <TableHead className="hidden sm:table-cell">Orden</TableHead>
                      <TableHead className="hidden sm:table-cell">Método</TableHead>
                      <TableHead>Importe</TableHead>
                      <TableHead className="hidden sm:table-cell">Estado</TableHead>
                      <TableHead className="hidden sm:table-cell">Fecha</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paymentsQuery.isLoading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                          Cargando pagos...
                        </TableCell>
                      </TableRow>
                    ) : payments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                          {search
                            ? "No hay pagos que coincidan con la búsqueda."
                            : "Todavía no hay pagos registrados."}
                        </TableCell>
                      </TableRow>
                    ) : (
                      payments.map((payment) => (
                        <TableRow key={payment.id} className="align-middle">
                          <TableCell className="sm:min-w-36">
                            <span className="font-medium">
                              {payment.receiptNumber ?? `#${payment.id?.slice(0, 8) ?? "—"}`}
                            </span>
                            {payment.payeeName && (
                              <span className="block text-xs text-muted-foreground">
                                {payment.payeeName}
                              </span>
                            )}
                            <span className="mt-1 block text-muted-foreground sm:hidden">
                              Pedido #{payment.orderId?.slice(0, 8) ?? "—"}
                            </span>
                            <span className="block text-muted-foreground sm:hidden">
                              {formatDateTime(payment.paymentDate ?? payment.expiresAt)}
                            </span>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <span className="text-xs text-muted-foreground">
                              #{payment.orderId?.slice(0, 8) ?? "—"}
                            </span>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">{paymentMethodLabel(payment.paymentMethod)}</TableCell>
                          <TableCell className="font-medium tabular-nums">
                            {formatAmount(payment.amount)}
                            <div className="mt-1 space-y-1 font-normal sm:hidden">
                              <p className="text-muted-foreground">{paymentMethodLabel(payment.paymentMethod)}</p>
                              <PaymentStatusBadge status={payment.status} />
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <PaymentStatusBadge status={payment.status} />
                          </TableCell>
                          <TableCell className="hidden whitespace-nowrap sm:table-cell">
                            {formatDateTime(payment.paymentDate ?? payment.expiresAt)}
                          </TableCell>
                          <TableCell className="py-2 sm:min-w-[300px] sm:py-3">
                            <PaymentActions
                              payment={payment}
                              isAdmin={isAdmin}
                              canOperate={canOperate}
                              onShowQr={() => setQrPayment(payment)}
                              onConfirm={() => setConfirming(payment)}
                              onFail={() => markFailed(payment)}
                              onViewReceipt={() =>
                                payment.id && setReceiptPaymentId(payment.id)
                              }
                              onViewDetails={() => setViewingPayment(payment)}
                              onDelete={() => removePayment(payment)}
                            />
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  {totalElements} {totalElements === 1 ? "pago" : "pagos"}
                </p>
                <div className="flex items-center gap-3">
                  <Select
                    value={String(pageSize)}
                    onValueChange={(value) => setPageSize(Number(value))}
                  >
                    <SelectTrigger size="sm" aria-label="Pagos por página">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[10, 20, 50].map((size) => (
                        <SelectItem key={size} value={String(size)}>
                          {size} por página
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="text-sm text-muted-foreground">
                    {totalPages ? pageIndex + 1 : 0} de {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pageIndex === 0}
                    onClick={() => setPageIndex(Math.max(0, pageIndex - 1))}
                  >
                    Anterior
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pageIndex + 1 >= totalPages}
                    onClick={() => setPageIndex(pageIndex + 1)}
                  >
                    Siguiente
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <PaymentFormDialog
        key={directOrderId ?? "cobro"}
        directOrderId={directOrderId}
        open={canOperate && (createOpen || !!directOrderId)}
        onOpenChange={(open) => {
          setCreateOpen(open);
          if (!open && directOrderId) router.replace("/pagos");
        }}
        onQrCreated={setQrPayment}
      />
      <ConfirmPaymentDialog
        key={confirming?.id ?? "sin-pago"}
        payment={canOperate ? confirming : null}
        onClose={() => setConfirming(null)}
      />
      <ConfirmDialog
        open={canOperate && !!failingPayment}
        onOpenChange={(open) => {
          if (!open && !failPayment.isPending) setFailingPayment(null);
        }}
        title="Marcar pago como fallido"
        description={`¿Marcar el pago ${
          failingPayment?.receiptNumber ??
          `#${failingPayment?.id?.slice(0, 8) ?? "—"}`
        } como fallido?\nEl intento de cobro quedará cerrado.`}
        confirmLabel="Marcar fallido"
        destructive
        pending={failPayment.isPending}
        onConfirm={() => {
          if (!failingPayment?.id) return;
          failPayment.mutate(failingPayment.id, {
            onSuccess: () => setFailingPayment(null),
          });
        }}
      />
      <ConfirmDialog
        open={canOperate && !!deletingPayment}
        onOpenChange={(open) => {
          if (!open && !deletePayment.isPending) setDeletingPayment(null);
        }}
        title="Eliminar pago"
        description={`¿Eliminar el pago ${
          deletingPayment?.receiptNumber ??
          `#${deletingPayment?.id?.slice(0, 8) ?? "—"}`
        }?\nEsta acción no se puede deshacer.`}
        confirmLabel="Eliminar pago"
        destructive
        pending={deletePayment.isPending}
        onConfirm={() => {
          if (!deletingPayment?.id) return;
          deletePayment.mutate(deletingPayment.id, {
            onSuccess: () => setDeletingPayment(null),
          });
        }}
      />
      <PaymentReceiptDialog
        paymentId={receiptPaymentId}
        onClose={() => setReceiptPaymentId(null)}
      />
      <PaymentDetailsDialog
        payment={viewingPayment}
        onClose={() => setViewingPayment(null)}
        onConfirm={setConfirming}
        onFail={markFailed}
      />
      <QrCodeDialog payment={canOperate ? qrPayment : null} onClose={() => setQrPayment(null)} />
    </div>
  );
}
