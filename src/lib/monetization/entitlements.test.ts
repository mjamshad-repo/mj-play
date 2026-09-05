import { afterEach, describe, expect, it, vi } from "vitest";
import {
  configureBilling,
  getCachedEntitlements,
  hasRemovedAds,
  purchaseRemoveAds,
  REMOVE_ADS_PRODUCT_ID,
  restorePurchases,
} from "./entitlements";

afterEach(() => {
  configureBilling(null);
});

describe("entitlements on the web", () => {
  it("starts with nothing purchased", () => {
    expect(hasRemovedAds()).toBe(false);
    expect(getCachedEntitlements().checkedAt).toBeNull();
  });

  it("reports purchase and restore as unavailable off-device", async () => {
    // There is no store outside the native app; saying so beats failing.
    expect(await purchaseRemoveAds()).toBe("unavailable");
    expect(await restorePurchases()).toBe("unavailable");
  });

  it("stays unavailable even with a bridge, when not native", async () => {
    const purchase = vi.fn();
    configureBilling({ purchase, restore: vi.fn() });
    expect(await purchaseRemoveAds()).toBe("unavailable");
    expect(purchase).not.toHaveBeenCalled();
  });

  it("uses the documented product id", () => {
    expect(REMOVE_ADS_PRODUCT_ID).toBe("remove_ads");
  });
});
