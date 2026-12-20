import type { SubOrder } from "@/lib/store/types";

/**
 * Atomic claims guard the two steps that must never run twice: closing a slot and
 * placing a sub-order. In-memory mode is already serialised by `withLock`; Firebase mode
 * runs each claim as a Firestore transaction (lib/store/firestore.ts).
 */
export interface Claims {
  claimSlotClose(slotId: string): Promise<boolean>;
  claimSubOrder(sub: SubOrder, startedAt: Date): Promise<boolean>;
}

export const memoryClaims: Claims = {
  async claimSlotClose() {
    return true;
  },
  async claimSubOrder() {
    return true;
  },
};
