"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Tags, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { CreateCategoryDialog } from "@/components/household/create-category-dialog";
import { InviteMemberDialog } from "@/components/household/invite-member-dialog";
import { MemberCard } from "@/components/household/member-card";
import { PendingInviteRow } from "@/components/household/pending-invite-row";
import type {
  Category,
  Household,
  HouseholdInvite,
  HouseholdMember,
  Role,
} from "@/lib/mock-data";
import { CATEGORY_ICON_BY_NAME, DEFAULT_CATEGORY_ICON } from "@/lib/category-styles";
import { listContainer } from "@/lib/motion";
import {
  cancelInviteAction,
  inviteMemberAction,
  removeMemberAction,
  sendMemberSummaryAction,
  toggleMemberRoleAction,
} from "@/app/actions/household";
import { createCategoryAction } from "@/app/actions/categories";

type HouseholdClientProps = {
  household: Household;
  members: HouseholdMember[];
  invites: HouseholdInvite[];
  categories: Category[];
  currentUserId: string;
  currentUserRole: Role;
};

export function HouseholdClient({
  household,
  members,
  invites,
  categories,
  currentUserId,
  currentUserRole,
}: HouseholdClientProps) {
  const router = useRouter();
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [categoryOpen, setCategoryOpen] = React.useState(false);
  const [sendingSummaryId, setSendingSummaryId] = React.useState<string | null>(null);

  const canManage = currentUserRole === "ADMIN";

  async function handleInvite(email: string, role: Role) {
    const result = await inviteMemberAction({ email, role });
    if (!result.ok) {
      toast.error("No se pudo invitar", { description: result.error });
      return;
    }
    toast.success("Invitación enviada", { description: email });
    setInviteOpen(false);
    router.refresh();
  }

  async function handleCancelInvite(invite: HouseholdInvite) {
    const result = await cancelInviteAction(invite.id);
    if (!result.ok) {
      toast.error("No se pudo cancelar", { description: result.error });
      return;
    }
    toast("Invitación cancelada", { description: invite.email });
    router.refresh();
  }

  async function handleToggleRole(member: HouseholdMember) {
    const result = await toggleMemberRoleAction(member.id);
    if (!result.ok) {
      toast.error("No se pudo cambiar el rol", { description: result.error });
      return;
    }
    toast.success(
      member.role === "ADMIN" ? "Rol de administrador removido" : "Ahora es administrador",
      { description: member.name }
    );
    router.refresh();
  }

  async function handleRemove(member: HouseholdMember) {
    const result = await removeMemberAction(member.id);
    if (!result.ok) {
      toast.error("No se pudo quitar del hogar", { description: result.error });
      return;
    }
    toast("Miembro retirado del hogar", { description: member.name });
    router.refresh();
  }

  async function handleSendSummary(member: HouseholdMember) {
    setSendingSummaryId(member.id);
    const result = await sendMemberSummaryAction(member.id);
    setSendingSummaryId(null);
    if (!result.ok) {
      toast.error("No se pudo enviar el resumen", { description: result.error });
      return;
    }
    toast.success("Resumen enviado", { description: `Correo enviado a ${member.email}` });
  }

  async function handleCreateCategory(values: { label: string; icon: string }) {
    const result = await createCategoryAction(values);
    if (!result.ok) {
      toast.error("No se pudo crear la categoría", { description: result.error });
      return;
    }
    toast.success("Categoría creada", { description: values.label });
    setCategoryOpen(false);
    router.refresh();
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-3xl font-medium tracking-tight sm:text-4xl">
            {household.name}
          </h1>
          <p className="max-w-prose text-muted-foreground">
            Administra quién pertenece a tu hogar y qué rol tiene.
          </p>
        </div>
        {canManage && (
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="size-4" aria-hidden="true" />
            Invitar miembro
          </Button>
        )}
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Miembros ({members.length})</CardTitle>
          <CardDescription>
            El admin ve y gestiona todo el hogar; cada miembro ve y gestiona lo suyo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Sin miembros"
              description="Invita a alguien para que empiece a recibir sus propios recordatorios."
            />
          ) : (
            <motion.div
              variants={listContainer}
              initial="hidden"
              animate="show"
              className="flex flex-col gap-3"
            >
              {members.map((member) => (
                <MemberCard
                  key={member.id}
                  member={member}
                  canManage={canManage}
                  isCurrentUser={member.id === currentUserId}
                  onToggleRole={() => handleToggleRole(member)}
                  onRemove={() => handleRemove(member)}
                  onSendSummary={() => handleSendSummary(member)}
                  sendingSummary={sendingSummaryId === member.id}
                />
              ))}
            </motion.div>
          )}
        </CardContent>
      </Card>

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Invitaciones pendientes</CardTitle>
            <CardDescription>
              Expiran a los 7 días si la persona no acepta.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {invites.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay invitaciones pendientes.
              </p>
            ) : (
              <motion.ul
                variants={listContainer}
                initial="hidden"
                animate="show"
                className="flex flex-col gap-2"
              >
                {invites.map((invite) => (
                  <PendingInviteRow
                    key={invite.id}
                    invite={invite}
                    onCancel={() => handleCancelInvite(invite)}
                  />
                ))}
              </motion.ul>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Categorías</CardTitle>
          <CardDescription>
            Las 4 de sistema vienen con cada hogar; un administrador puede agregar propias.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="flex flex-wrap gap-2" aria-label="Categorías del hogar">
            {categories.map((category) => {
              const Icon = CATEGORY_ICON_BY_NAME[category.icon] ?? DEFAULT_CATEGORY_ICON;
              return (
                <li key={category.id}>
                  <Badge variant="outline" className="gap-1.5 py-1.5">
                    <Icon className="size-3.5" aria-hidden="true" />
                    {category.label}
                  </Badge>
                </li>
              );
            })}
          </ul>
          {canManage && (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => setCategoryOpen(true)}
            >
              <Tags className="size-4" aria-hidden="true" />
              Nueva categoría
            </Button>
          )}
        </CardContent>
      </Card>

      <InviteMemberDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onInvite={handleInvite}
        householdName={household.name}
      />
      <CreateCategoryDialog
        open={categoryOpen}
        onOpenChange={setCategoryOpen}
        onCreate={handleCreateCategory}
      />
    </div>
  );
}
