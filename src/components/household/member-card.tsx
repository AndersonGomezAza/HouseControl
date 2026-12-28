"use client";

import { motion } from "framer-motion";
import { Crown, Mail, MoreVertical, ShieldOff, UserMinus } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { HouseholdMember } from "@/lib/mock-data";
import { cardHover, listItem } from "@/lib/motion";

type MemberCardProps = {
  member: HouseholdMember;
  canManage: boolean;
  isCurrentUser: boolean;
  onToggleRole: () => void;
  onRemove: () => void;
  onSendSummary: () => void;
  sendingSummary: boolean;
};

export function MemberCard({
  member,
  canManage,
  isCurrentUser,
  onToggleRole,
  onRemove,
  onSendSummary,
  sendingSummary,
}: MemberCardProps) {
  const isAdmin = member.role === "ADMIN";

  return (
    <motion.div variants={listItem}>
      <motion.div variants={cardHover} initial="rest" whileHover="hover">
        <Card className="shadow-sm transition-shadow hover:shadow-md">
          <CardContent className="flex items-center gap-3">
            <Avatar size="lg">
              <AvatarFallback>{member.initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate font-medium text-foreground">
                  {member.name}
                  {isCurrentUser && (
                    <span className="ml-1 font-normal text-muted-foreground">(tú)</span>
                  )}
                </p>
                <Badge
                  variant="outline"
                  className={
                    isAdmin
                      ? "bg-category-casa-bg text-category-casa-text border-category-casa-border"
                      : undefined
                  }
                >
                  {isAdmin && <Crown aria-hidden="true" />}
                  {isAdmin ? "Admin" : "Miembro"}
                </Badge>
              </div>
              <p className="truncate text-sm text-muted-foreground">{member.email}</p>
              <p className="truncate text-sm text-muted-foreground">{member.phone}</p>
            </div>

            {canManage && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Acciones para ${member.name}`}
                    disabled={sendingSummary}
                  >
                    <MoreVertical className="size-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={onSendSummary} disabled={sendingSummary}>
                    <Mail aria-hidden="true" />
                    {sendingSummary ? "Enviando..." : "Enviar resumen por correo"}
                  </DropdownMenuItem>
                  {!isCurrentUser && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={onToggleRole}>
                        {isAdmin ? (
                          <>
                            <ShieldOff aria-hidden="true" />
                            Quitar rol admin
                          </>
                        ) : (
                          <>
                            <Crown aria-hidden="true" />
                            Hacer administrador
                          </>
                        )}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem variant="destructive" onSelect={onRemove}>
                        <UserMinus aria-hidden="true" />
                        Quitar del hogar
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
