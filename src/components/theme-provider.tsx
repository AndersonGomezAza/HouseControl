"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

/**
 * Envoltorio de next-themes para HouseControl.
 * - attribute="class": next-themes alterna la clase `.dark` en <html>,
 *   que es la que @custom-variant dark lee en globals.css.
 * - defaultTheme="system": respeta el modo oscuro del SO en el primer visit.
 * - enableSystem + disableTransitionOnChange: evita destellos de color al
 *   cambiar de tema (ver ThemeToggle en components/layout/theme-toggle.tsx).
 */
export function ThemeProvider({
  children,
  ...props
}: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
