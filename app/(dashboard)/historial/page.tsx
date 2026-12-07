"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  ArrowDownUp,
  Banknote,
  CalendarDays,
  ChefHat,
  History,
  Receipt,
  Trophy,
  TriangleAlert,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { paymentsApi } from "@/lib/api/payments";
import { collectExportPages } from "@/lib/utils/csv";
import { useConfirmedPayments } from "@/lib/hooks/useHistory";
import {
  daysAgoInput,
  describeItems,
  filterByRange,
  fromInputDate,
  monthStartInput,
  rankDishes,
  sortByTime,
  summarize,
  todayInput,
  type DishRanking,
} from "@/lib/utils/history";
import { formatAmount } from "@/lib/utils/money";
import { paymentMethodLabel } from "@/lib/utils/payments";

const TRIGGER_CLASS =
  "h-9 flex-none px-4 data-active:bg-primary data-active:text-primary-foreground";

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function longDate(date: Date): string {
  return capitalize(format(date, "EEEE d 'de' MMMM 'de' yyyy", { locale: es }));
}

function DateField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </Label>
      <div className="relative">
        <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-hub-electric-soft" />
        <Input
          id={id}
          type="date"
          value={value}
          max={todayInput()}
          onChange={(event) => onChange(event.target.value)}
          onClick={(event) => {
            try {
              event.currentTarget.showPicker();
            } catch {
              // El navegador no permite abrir el calendario por código; queda el ícono nativo
            }
          }}
          className="h-10 w-full cursor-pointer pl-9 sm:w-52"
        />
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <Card className="bg-card py-0 ring-1 ring-border">
      <CardContent className="flex items-center gap-3 p-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-primary/40">
          <Icon className="size-5 text-hub-electric-soft" />
        </span>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="truncate font-title text-2xl font-bold text-foreground">
            {value}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function StateMessage({
  loading,
  error,
  onRetry,
}: {
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  if (loading) {
    return <p className="py-10 text-center text-muted-foreground">Cargando historial...</p>;
  }
  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <TriangleAlert className="size-6 text-hub-neon-red" />
        <p className="text-muted-foreground">No se pudo cargar el historial.</p>
        <Button variant="outline" onClick={onRetry}>
          Reintentar
        </Button>
      </div>
    );
  }
  return null;
}

const RANK_STYLES = [
  "bg-primary text-primary-foreground",
  "bg-hub-electric-soft text-white",
  "bg-hub-orange-bright text-foreground",
];

function DishRankingList({ ranking }: { ranking: DishRanking[] }) {
  const max = ranking[0]?.quantity ?? 1;
  return (
    <ol className="space-y-2">
      {ranking.map((dish, index) => (
        <li
          key={dish.key}
          className="relative overflow-hidden rounded-xl border border-border bg-card"
        >
          <div
            className="absolute inset-y-0 left-0 bg-hub-electric-soft/10"
            style={{ width: `${Math.max(4, (dish.quantity / max) * 100)}%` }}
          />
          <div className="relative flex items-center gap-3 p-3">
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                RANK_STYLES[index] ?? "bg-muted text-muted-foreground"
              )}
            >
              {index + 1}
            </span>
            <p className="min-w-0 flex-1 truncate font-medium text-foreground">
              {dish.dishName}
            </p>
            <div className="text-right">
              <p className="font-title text-lg font-bold text-foreground">
                {dish.quantity}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  {dish.quantity === 1 ? "vendido" : "vendidos"}
                </span>
              </p>
              <p className="text-xs text-muted-foreground">{formatAmount(dish.revenue)}</p>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function DayHistory({ day, onDayChange }: { day: string; onDayChange: (v: string) => void }) {
  const date = fromInputDate(day);
  const query = useConfirmedPayments(date, date);
  const [direction, setDirection] = useState<"asc" | "desc">("asc");

  const payments = useMemo(
    () => (date && query.data ? sortByTime(filterByRange(query.data, date, date), direction) : []),
    [date, query.data, direction]
  );
  const summary = summarize(payments);
  const exportRow = (payment: (typeof payments)[number]) => [
    payment.paymentDate, payment.receiptNumber, payment.payeeName,
    paymentMethodLabel(payment.paymentMethod), describeItems(payment), payment.amount,
  ];
  const exportData = {
    filename: "historial-de-cobros",
    headers: ["Fecha", "Recibo", "Cliente", "Método", "Platos", "Total (BOB)"],
    rows: payments.map(exportRow),
    allRows: async () => {
      const allPayments = await collectExportPages((page, size) => paymentsApi.list({
        page, size, status: "CONFIRMED", sort: ["paymentDate,desc", "id,asc"],
      }));
      return sortByTime(allPayments, direction).map(exportRow);
    },
  };

  return (
    <div className="space-y-4">
      <Card className="bg-card py-0 ring-1 ring-border">
        <CardContent className="flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
          <DateField id="history-day" label="Día" value={day} onChange={onDayChange} />
          {date && <p className="font-title text-xl text-foreground">{longDate(date)}</p>}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard icon={Receipt} label="Cobros del día" value={String(summary.payments)} />
        <StatCard icon={Banknote} label="Total cobrado" value={formatAmount(summary.total)} />
        <StatCard icon={ChefHat} label="Platos servidos" value={String(summary.dishUnits)} />
      </div>

      <StateMessage loading={query.isLoading} error={query.isError} onRetry={() => query.refetch()} />

      {query.isSuccess && payments.length === 0 && (
        <p className="py-10 text-center text-muted-foreground">
          No hay cobros confirmados en este día.
        </p>
      )}

      {query.isSuccess && (
        <Card className="bg-card py-0 ring-1 ring-border">
          <CardContent className="p-0">
            <div className="flex justify-end border-b border-border p-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDirection((d) => (d === "asc" ? "desc" : "asc"))}
              >
                <ArrowDownUp />
                {direction === "asc" ? "Más antiguos primero" : "Más recientes primero"}
              </Button>
            </div>
            <div className="overflow-x-auto">
              <Table exportData={exportData}>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hora</TableHead>
                    <TableHead>Recibo</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Método</TableHead>
                    <TableHead>Platos</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="font-semibold text-hub-electric-soft">
                        {payment.paymentDate ? format(new Date(payment.paymentDate), "HH:mm") : "—"}
                      </TableCell>
                      <TableCell>{payment.receiptNumber ?? "—"}</TableCell>
                      <TableCell>{payment.payeeName ?? "—"}</TableCell>
                      <TableCell>{paymentMethodLabel(payment.paymentMethod)}</TableCell>
                      <TableCell className="max-w-md whitespace-normal">
                        {describeItems(payment)}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatAmount(payment.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function DishesOfDay({ day, onDayChange }: { day: string; onDayChange: (v: string) => void }) {
  const date = fromInputDate(day);
  const query = useConfirmedPayments(date, date);
  const ranking = useMemo(
    () => (date && query.data ? rankDishes(filterByRange(query.data, date, date)) : []),
    [date, query.data]
  );

  return (
    <div className="space-y-4">
      <Card className="bg-card py-0 ring-1 ring-border">
        <CardContent className="flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
          <DateField id="dishes-day" label="Día" value={day} onChange={onDayChange} />
          {date && <p className="font-title text-xl text-foreground">{longDate(date)}</p>}
        </CardContent>
      </Card>

      <StateMessage loading={query.isLoading} error={query.isError} onRetry={() => query.refetch()} />

      {query.isSuccess && ranking.length === 0 && (
        <p className="py-10 text-center text-muted-foreground">
          No se consumieron platos en este día.
        </p>
      )}

      {ranking.length > 0 && (
        <>
          <p className="flex items-center gap-2 text-muted-foreground">
            <Trophy className="size-4 text-hub-electric-soft" />
            Del más consumido al menos consumido
          </p>
          <DishRankingList ranking={ranking} />
        </>
      )}
    </div>
  );
}

const QUICK_RANGES = [
  { label: "Hoy", from: () => todayInput() },
  { label: "Últimos 7 días", from: () => daysAgoInput(6) },
  { label: "Últimos 30 días", from: () => daysAgoInput(29) },
  { label: "Este mes", from: () => monthStartInput() },
];

function PeriodHistory({
  from,
  to,
  onFromChange,
  onToChange,
}: {
  from: string;
  to: string;
  onFromChange: (v: string) => void;
  onToChange: (v: string) => void;
}) {
  const fromDate = fromInputDate(from);
  const toDate = fromInputDate(to);
  const invalidRange = !!fromDate && !!toDate && fromDate > toDate;
  const query = useConfirmedPayments(invalidRange ? null : fromDate, invalidRange ? null : toDate);

  const { ranking, summary } = useMemo(() => {
    if (!fromDate || !toDate || !query.data || invalidRange) {
      return { ranking: [] as DishRanking[], summary: summarize([]) };
    }
    const payments = filterByRange(query.data, fromDate, toDate);
    return { ranking: rankDishes(payments), summary: summarize(payments) };
  }, [fromDate, toDate, query.data, invalidRange]);

  const applyQuick = (start: string) => {
    onFromChange(start);
    onToChange(todayInput());
  };

  return (
    <div className="space-y-4">
      <Card className="bg-card py-0 ring-1 ring-border">
        <CardContent className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-end gap-4">
            <DateField id="period-from" label="Desde" value={from} onChange={onFromChange} />
            <DateField id="period-to" label="Hasta" value={to} onChange={onToChange} />
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_RANGES.map((range) => (
              <Button
                key={range.label}
                variant="outline"
                size="sm"
                onClick={() => applyQuick(range.from())}
              >
                {range.label}
              </Button>
            ))}
          </div>
          {invalidRange && (
            <p className="text-sm text-hub-neon-red">
              La fecha &quot;Desde&quot; no puede ser posterior a &quot;Hasta&quot;.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard icon={ChefHat} label="Platos distintos" value={String(ranking.length)} />
        <StatCard icon={Trophy} label="Unidades vendidas" value={String(summary.dishUnits)} />
        <StatCard icon={Banknote} label="Total cobrado" value={formatAmount(summary.total)} />
      </div>

      <StateMessage loading={query.isLoading} error={query.isError} onRetry={() => query.refetch()} />

      {query.isSuccess && ranking.length === 0 && !invalidRange && (
        <p className="py-10 text-center text-muted-foreground">
          No se consumieron platos en este período.
        </p>
      )}

      {ranking.length > 0 && (
        <>
          <p className="flex items-center gap-2 text-muted-foreground">
            <Trophy className="size-4 text-hub-electric-soft" />
            Del más consumido al menos consumido
          </p>
          <DishRankingList ranking={ranking} />
        </>
      )}
    </div>
  );
}

export default function HistorialPage() {
  const [day, setDay] = useState(todayInput());
  const [from, setFrom] = useState(daysAgoInput(6));
  const [to, setTo] = useState(todayInput());

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 ring-1 ring-primary/40">
          <History className="size-5 text-hub-electric-soft" />
        </span>
        <div>
          <h1 className="font-title text-3xl font-bold text-foreground">Historial</h1>
          <p className="text-muted-foreground">
            Lo que se cobró y lo que más se consumió, según los pagos confirmados
          </p>
        </div>
      </header>

      <Tabs defaultValue="dia">
        <TabsList className="h-auto flex-wrap gap-1 p-1 group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="dia" className={TRIGGER_CLASS}>
            Historial del día
          </TabsTrigger>
          <TabsTrigger value="platos" className={TRIGGER_CLASS}>
            Historial de platos
          </TabsTrigger>
          <TabsTrigger value="periodo" className={TRIGGER_CLASS}>
            Historial periódico
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dia" className="pt-2">
          <DayHistory day={day} onDayChange={setDay} />
        </TabsContent>
        <TabsContent value="platos" className="pt-2">
          <DishesOfDay day={day} onDayChange={setDay} />
        </TabsContent>
        <TabsContent value="periodo" className="pt-2">
          <PeriodHistory from={from} to={to} onFromChange={setFrom} onToChange={setTo} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
