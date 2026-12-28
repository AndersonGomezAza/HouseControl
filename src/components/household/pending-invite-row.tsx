"use client";

import { motion } from "framer-motion";
import { Mail, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HouseholdInvite } from "@/lib/mock-data";
import { formatShortDate } from "@/lib/format";
import { listItem } from "@/lib/motion";

type PendingInviteRowProps = {
  invite: HouseholdInvite;
  onCancel: () => void;
};

export function PendingInviteRow({ invite, onCancel }: PendingInviteRowProps) {
  return (
    <motion.li
      variants={listItem}
      className="flex items-center gap-3 rounded-lg border border-dashed border-border px-3 py-2.5"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Mail className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-foreground">{invite.email}</p>
        <p className="text-xs text-muted-foreground">
          Invitado por {invite.invitedByName} · expira el{" "}
          {formatShortDate(invite.expiresAt)}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Cancelar invitación a ${invite.email}`}
        onClick={onCancel}
      >
        <X className="size-4" aria-hidden="true" />
      </Button>
    </motion.li>
  );
}
