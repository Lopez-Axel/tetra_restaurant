import { z } from "zod";

export const PAYMENT_METHODS = ["CASH", "QR"] as const;
export const PAYMENT_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "FAILED",
  "EXPIRED",
] as const;

export const paymentCreateSchema = z.object({
  orderId: z.string().uuid("Selecciona una orden válida"),
  paymentMethod: z.enum(PAYMENT_METHODS, {
    error: "Selecciona un método de pago",
  }),
});

export const paymentConfirmSchema = z.object({
  payeeName: z
    .string()
    .trim()
    .max(100, "El nombre no puede superar 100 caracteres")
    .optional(),
  bankReference: z.string().trim().optional(),
});

export const splitPaymentPartSchema = z.object({
  personName: z.string().trim().min(1, "El nombre es obligatorio"),
  paymentMethod: z.enum(PAYMENT_METHODS),
  orderDetailIds: z
    .array(z.string().uuid("Selecciona líneas válidas"))
    .min(1, "Asigna al menos una línea a cada persona"),
});

export const splitPaymentSchema = z
  .object({
    parts: z
      .array(splitPaymentPartSchema)
      .min(2, "La cuenta dividida debe tener al menos dos personas"),
  })
  .superRefine(({ parts }, context) => {
    const assigned = new Set<string>();
    parts.forEach((part, partIndex) => {
      part.orderDetailIds.forEach((id) => {
        if (assigned.has(id)) {
          context.addIssue({
            code: "custom",
            path: ["parts", partIndex, "orderDetailIds"],
            message: "Una línea no puede asignarse a más de una persona",
          });
        }
        assigned.add(id);
      });
    });
  });

export const paymentStatusSchema = z.object({
  name: z.enum(PAYMENT_STATUSES),
});

export type PaymentCreateValues = z.infer<typeof paymentCreateSchema>;
export type PaymentConfirmValues = z.infer<typeof paymentConfirmSchema>;
export type SplitPaymentValues = z.infer<typeof splitPaymentSchema>;

export const directPaymentSchema = paymentConfirmSchema.extend({
  paymentMethod: paymentCreateSchema.shape.paymentMethod,
  payeeName: z.string().trim().min(1, "Escribe el nombre para el cobro").max(100, "El nombre no puede superar 100 caracteres"),
  bank: z.string(),
  otherBank: z.string().trim().max(100, "El nombre de la entidad no puede superar 100 caracteres"),
}).superRefine(({ paymentMethod, bank, otherBank }, context) => {
  if (paymentMethod !== "QR") return;
  if (!bank) {
    context.addIssue({ code: "custom", path: ["bank"], message: "Selecciona un banco" });
  } else if (bank === "Otro" && !otherBank) {
    context.addIssue({ code: "custom", path: ["otherBank"], message: "Escribe el nombre de la entidad" });
  }
});

export type DirectPaymentValues = z.infer<typeof directPaymentSchema>;
