"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORY_ICON_OPTIONS } from "@/lib/category-styles";

const categoryFormSchema = z.object({
  label: z.string().trim().min(2, "Mínimo 2 caracteres").max(40, "Máximo 40 caracteres"),
  icon: z.string().min(1, "Elige un ícono"),
});

type CategoryFormValues = z.infer<typeof categoryFormSchema>;

type CreateCategoryDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (values: CategoryFormValues) => Promise<void> | void;
};

/**
 * Diálogo mínimo para que el admin cree una categoría propia (PROYECTO.md:
 * "categorías extensibles sin tocar código"). El color queda fuera del
 * formulario a propósito: el design system solo define color de marca para
 * las 4 categorías de sistema (ver `category-styles.ts`), así que una
 * categoría nueva se distingue por nombre + ícono con un estilo neutro —
 * documentado también ahí.
 */
export function CreateCategoryDialog({
  open,
  onOpenChange,
  onCreate,
}: CreateCategoryDialogProps) {
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { label: "", icon: CATEGORY_ICON_OPTIONS[4].value },
  });

  React.useEffect(() => {
    if (open) form.reset({ label: "", icon: CATEGORY_ICON_OPTIONS[4].value });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function handleSubmit(values: CategoryFormValues) {
    setSubmitting(true);
    await onCreate(values);
    setSubmitting(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Nueva categoría</DialogTitle>
          <DialogDescription>
            Para un tipo de vencimiento que no entra en las categorías existentes.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="flex flex-col gap-4"
            noValidate
          >
            <FormField
              control={form.control}
              name="label"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nombre</FormLabel>
                  <FormControl>
                    <Input placeholder="Ej. Mascotas" autoFocus {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="icon"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ícono</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {CATEGORY_ICON_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          <option.icon className="size-4" aria-hidden="true" />
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription>
                    Las categorías propias usan un estilo neutro (sin color de marca).
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Crear categoría
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
