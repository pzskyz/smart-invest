import { z } from "zod";

export const APP_NAME = "smart-invest";

export const HealthResponseSchema = z.object({
  ok: z.boolean(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

// Schemas API Module A — dùng cho Fastify body validation ở B2-N04.
// userId truyền qua body/query dạng UUID (TODO: auth ở Phase sau).

export const CreateAssetGroupSchema = z.object({
  userId: z.string().uuid(),
  name: z.string().min(1).max(200),
});
export type CreateAssetGroup = z.infer<typeof CreateAssetGroupSchema>;

export const CreateAssetItemSchema = z.object({
  groupId: z.number().int().positive(),
  assetClassCode: z.string().min(1).max(40),
  name: z.string().min(1).max(200),
  currency: z.string().min(3).max(3).optional(),
  valuationMode: z.enum(["auto", "manual"]).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});
export type CreateAssetItem = z.infer<typeof CreateAssetItemSchema>;

export const UpdateAssetItemSchema = z
  .object({
    name: z.string().min(1).max(200).optional(),
    currency: z.string().min(3).max(3).optional(),
    valuationMode: z.enum(["auto", "manual"]).optional(),
    meta: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "phải có ít nhất 1 trường cập nhật",
  });
export type UpdateAssetItem = z.infer<typeof UpdateAssetItemSchema>;

export const CreateTransactionSchema = z.object({
  type: z.enum([
    "buy",
    "sell",
    "deposit",
    "withdraw",
    "interest",
    "dividend",
    "rental_income",
    "revaluation",
    "fee",
    "other",
  ]),
  qty: z.string().optional(), // numeric dạng string (zod không parse decimal trực tiếp)
  price: z.string().optional(),
  fee: z.string().optional(),
  note: z.string().max(500).optional(),
});
export type CreateTransaction = z.infer<typeof CreateTransactionSchema>;

export const CreatePriceSnapshotSchema = z.object({
  symbol: z.string().min(1).max(40),
  price: z.string(),
  source: z.string().min(1).max(100),
  capturedAt: z.string().refine(
    (v) => !Number.isNaN(Date.parse(v)),
    "capturedAt phải là ISO datetime hợp lệ",
  ),
});
export type CreatePriceSnapshot = z.infer<typeof CreatePriceSnapshotSchema>;

export const ApiErrorSchema = z.object({
  error: z.string(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;
