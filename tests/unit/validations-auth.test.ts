import { describe, expect, it } from "vitest";
import {
  acceptInviteSchema,
  inviteMemberSchema,
  loginSchema,
  registerSchema,
} from "@/lib/validations/auth";

describe("loginSchema", () => {
  it("acepta email y password válidos", () => {
    expect(loginSchema.safeParse({ email: "a@b.com", password: "x" }).success).toBe(true);
  });

  it("rechaza un email con formato inválido", () => {
    expect(loginSchema.safeParse({ email: "no-es-email", password: "x" }).success).toBe(false);
  });

  it("rechaza password vacío", () => {
    expect(loginSchema.safeParse({ email: "a@b.com", password: "" }).success).toBe(false);
  });
});

describe("registerSchema", () => {
  const valid = {
    name: "Anderson Gómez",
    householdName: "Hogar Gómez",
    email: "anderson@hogar.test",
    password: "Password123!",
  };

  it("acepta un registro completo y válido", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("rechaza password de menos de 8 caracteres", () => {
    expect(registerSchema.safeParse({ ...valid, password: "short1" }).success).toBe(false);
  });

  it("acepta password en el límite inferior (8 caracteres)", () => {
    expect(registerSchema.safeParse({ ...valid, password: "12345678" }).success).toBe(true);
  });

  it("rechaza password de más de 72 caracteres", () => {
    expect(registerSchema.safeParse({ ...valid, password: "a".repeat(73) }).success).toBe(false);
  });

  it("rechaza nombre de hogar de menos de 2 caracteres", () => {
    expect(registerSchema.safeParse({ ...valid, householdName: "H" }).success).toBe(false);
  });

  it("rechaza email inválido", () => {
    expect(registerSchema.safeParse({ ...valid, email: "no-es-email" }).success).toBe(false);
  });
});

describe("acceptInviteSchema", () => {
  it("acepta nombre y password válidos", () => {
    expect(
      acceptInviteSchema.safeParse({ name: "Laura Gómez", password: "Password123!" }).success,
    ).toBe(true);
  });

  it("rechaza password de menos de 8 caracteres", () => {
    expect(
      acceptInviteSchema.safeParse({ name: "Laura Gómez", password: "short1" }).success,
    ).toBe(false);
  });
});

describe("inviteMemberSchema", () => {
  it("acepta email válido con rol MEMBER o ADMIN", () => {
    expect(inviteMemberSchema.safeParse({ email: "x@y.com", role: "MEMBER" }).success).toBe(true);
    expect(inviteMemberSchema.safeParse({ email: "x@y.com", role: "ADMIN" }).success).toBe(true);
  });

  it("rechaza un rol fuera del enum", () => {
    expect(
      inviteMemberSchema.safeParse({ email: "x@y.com", role: "OWNER" }).success,
    ).toBe(false);
  });

  it("rechaza email vacío", () => {
    expect(inviteMemberSchema.safeParse({ email: "", role: "MEMBER" }).success).toBe(false);
  });
});
