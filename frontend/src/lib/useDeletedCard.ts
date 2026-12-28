import { useEffect, useState } from "react";
import type { DeletedCard } from "@/lib/kanban";

const UNDO_MS = 10_000;

/** The card that was deleted last, for as long as it can be brought back. */
export const useDeletedCard = () => {
  const [deleted, setDeleted] = useState<DeletedCard | null>(null);

  useEffect(() => {
    if (deleted) {
      const timer = setTimeout(() => setDeleted(null), UNDO_MS);
      return () => clearTimeout(timer);
    }
  }, [deleted]);

  return [deleted, setDeleted] as const;
};
