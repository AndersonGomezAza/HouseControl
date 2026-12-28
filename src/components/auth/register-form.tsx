"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Eye, EyeOff, Home, Loader2, Mail, User, UserPlus } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { registerHouseholdAction } from "@/app/actions/auth";

const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Mínimo 2 caracteres"),
    householdName: z.string().trim().min(2, "Mínimo 2 caracteres"),
    email: z
      .string()
      .trim()
      .min(1, "El email es obligatorio")
      .email("Ingresa un email válido"),
    password: z.string().min(8, "Mínimo 8 caracteres"),
    confirmPassword: z.string().min(1, "Confirma tu contraseña"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Las contraseñas no coinciden",
    path: ["confirmPassword"],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

/**
 * Formulario de registro. Crea la cuenta ADMIN + su hogar en el modelo real
 * vía `registerHouseholdAction` (Server Action): household + user + las 4
 * categorías por defecto en una transacción, e inicia sesión automáticamente.
 */
export function RegisterForm() {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      householdName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function handleSubmit(values: RegisterFormValues) {
    setSubmitting(true);
    const result = await registerHouseholdAction({
      name: values.name,
      householdName: values.householdName,
      email: values.email,
      password: values.password,
    });
    setSubmitting(false);

    if (!result.ok) {
      toast.error("No pudimos crear tu cuenta", { description: result.error });
      if (result.error.toLowerCase().includes("email")) {
        form.setError("email", { message: result.error });
      }
      return;
    }

    toast.success("Cuenta creada", {
      description: `Bienvenido a ${values.householdName}`,
    });
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4" noValidate>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tu nombre</FormLabel>
              <FormControl>
                <InputGroup>
                  <InputGroupAddon>
                    <User className="size-4" aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    placeholder="Anderson Gómez"
                    autoComplete="name"
                    autoFocus
                    {...field}
                  />
                </InputGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="householdName"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre del hogar</FormLabel>
              <FormControl>
                <InputGroup>
                  <InputGroupAddon>
                    <Home className="size-4" aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput placeholder="Hogar Gómez" {...field} />
                </InputGroup>
              </FormControl>
              <FormDescription>
                Después podrás invitar a las demás personas de tu hogar.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <InputGroup>
                  <InputGroupAddon>
                    <Mail className="size-4" aria-hidden="true" />
                  </InputGroupAddon>
                  <InputGroupInput
                    type="email"
                    placeholder="tu@email.com"
                    autoComplete="email"
                    {...field}
                  />
                </InputGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Contraseña</FormLabel>
                <FormControl>
                  <InputGroup>
                    <InputGroupInput
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      {...field}
                    />
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        type="button"
                        aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                        onClick={() => setShowPassword((v) => !v)}
                        size="icon-xs"
                      >
                        {showPassword ? <EyeOff /> : <Eye />}
                      </InputGroupButton>
                    </InputGroupAddon>
                  </InputGroup>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirmar</FormLabel>
                <FormControl>
                  <InputGroup>
                    <InputGroupInput
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      {...field}
                    />
                  </InputGroup>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <Button type="submit" disabled={submitting} className="mt-2">
          {submitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <UserPlus className="size-4" aria-hidden="true" />
          )}
          Crear cuenta
        </Button>
      </form>
    </Form>
  );
}
