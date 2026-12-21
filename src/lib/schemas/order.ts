import { z } from "zod";

/** Delivery form — shared by the checkout drawer (client) and /api/orders/create (server). */
export const checkoutFormSchema = z.object({
  customer_name: z.string().trim().min(2).max(80),
  region_or_city: z.string().trim().min(2).max(60),
  address: z.string().trim().min(5).max(200),
  notes: z.string().trim().max(300).optional().default(""),
});

export type CheckoutForm = z.infer<typeof checkoutFormSchema>;
export type CheckoutField = keyof CheckoutForm;

/**
 * The ONLY shape the server accepts for a new order. No prices or totals —
 * the server looks those up itself.
 */
const orderItemsSchema = z
  .array(
    z.object({
      product_id: z.string().min(1).max(64),
      color_name_ar: z.string().max(60).nullable().optional(),
      size_label_ar: z.string().max(30).nullable().optional(),
      quantity: z.number().int().min(1).max(20),
    }),
  )
  .min(1)
  .max(50);

export const createOrderSchema = checkoutFormSchema.extend({
  display_currency: z.enum(["USD", "SYP", "TRY"]),
  locale: z.enum(["ar", "en"]),
  items: orderItemsSchema,
});

const tokenSchema = z.string().uuid();

/** Customer edit of a PENDING order (still no prices — the DB re-prices at the locked rate). */
/** Edit from the tracking page: empty name / address = keep the current (hidden) value. */
export const updateOrderSchema = checkoutFormSchema.extend({
  customer_name: z.union([z.literal(""), checkoutFormSchema.shape.customer_name]),
  address: z.union([z.literal(""), checkoutFormSchema.shape.address]),
  token: tokenSchema,
  items: orderItemsSchema,
});

export const cancelOrderSchema = z.object({ token: tokenSchema });

export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

/** Field → first error, for showing localized messages. */
export function fieldErrors(error: z.ZodError): Partial<Record<CheckoutField, true>> {
  const out: Partial<Record<CheckoutField, true>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (field === "customer_name" || field === "region_or_city" || field === "address" || field === "notes") out[field] = true;
  }
  return out;
}
