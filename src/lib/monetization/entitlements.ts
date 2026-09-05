/**
 * The remove-ads entitlement.
 *
 * A purchase must survive a reinstall, so the source of truth is the store's
 * own restore, not local storage. The local copy is a cache that makes the app
 * behave correctly offline and before the store has answered — biased toward
 * "ads off", because wrongly showing ads to someone who paid is far worse than
 * wrongly hiding them from someone who did not.
 */
import { isNative } from "@/lib/platform/native";
import { readKey, writeKey } from "@/lib/platform/storage";

export const REMOVE_ADS_PRODUCT_ID = "remove_ads";

const KEY = "mjplay.entitlements";

type Entitlements = { removedAds: boolean; checkedAt: number | null };

const empty: Entitlements = { removedAds: false, checkedAt: null };

export function getCachedEntitlements(): Entitlements {
  return readKey<Entitlements>(KEY) ?? empty;
}

export function hasRemovedAds(): boolean {
  return getCachedEntitlements().removedAds;
}

function cache(removedAds: boolean): void {
  writeKey<Entitlements>(KEY, { removedAds, checkedAt: Date.now() });
}

export type PurchaseOutcome = "purchased" | "restored" | "cancelled" | "unavailable";

type BillingBridge = {
  purchase: (productId: string) => Promise<boolean>;
  restore: () => Promise<string[]>;
};

let bridge: BillingBridge | null = null;

/**
 * Injected rather than imported, so the store plugin is not a hard dependency
 * of the web build and the logic above stays testable.
 */
export function configureBilling(next: BillingBridge | null): void {
  bridge = next;
}

export async function purchaseRemoveAds(): Promise<PurchaseOutcome> {
  if (!isNative() || !bridge) return "unavailable";
  try {
    const bought = await bridge.purchase(REMOVE_ADS_PRODUCT_ID);
    if (!bought) return "cancelled";
    cache(true);
    return "purchased";
  } catch {
    return "unavailable";
  }
}

/** Called on launch: a reinstall must not cost the player what they bought. */
export async function restorePurchases(): Promise<PurchaseOutcome> {
  if (!isNative() || !bridge) return "unavailable";
  try {
    const owned = await bridge.restore();
    const removed = owned.includes(REMOVE_ADS_PRODUCT_ID);
    // Only ever upgrade the cache from a restore. A store that answers "no"
    // because it is offline must not revoke an entitlement.
    if (removed) cache(true);
    return removed ? "restored" : "cancelled";
  } catch {
    return "unavailable";
  }
}

export function resetEntitlementsForTests(): void {
  writeKey<Entitlements>(KEY, empty);
}
