import { z } from "zod";
import { CATEGORY_ICON_VALUES } from "@/lib/category-styles";

export const createCategorySchema = z.object({
  label: z.string().trim().min(2, "Mínimo 2 caracteres").max(40, "Máximo 40 caracteres"),
  icon: z.enum(CATEGORY_ICON_VALUES),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
