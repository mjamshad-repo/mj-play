# Monetization

**Ads ship switched off.** free2mobi's positioning is explicitly ad-free and
ours is undecided, so the default is the one that cannot annoy anybody. Turning
them on is a deliberate act: set `NEXT_PUBLIC_ADS_ENABLED=true` and supply the
AdMob unit ids.

## Why the policy is its own module

`src/lib/monetization/policy.ts` decides _when_ an ad may appear, separately
from the SDK that shows it. The rules that make an ad-supported game tolerable
are the ones an ad SDK will not enforce for you:

- Never during a live round.
- Never in a new player's first few rounds.
- At most one per interval, with a hard minimum gap so two cannot stack.
- Never for someone who paid to remove them.

Those are pure functions with tests, including a long-session simulation that
asserts the frequency cap actually holds over 200 rounds.

## Kill switch

`applyRemoteAdConfig({ enabled: false })` disables ads at runtime without a new
build. That is the single property worth designing for: if a placement turns out
to be a mistake after release, waiting on a store review to fix it is not an
option.

## Remove-ads purchase

`REMOVE_ADS_PRODUCT_ID` is `remove_ads`, a one-time non-consumable. The billing
bridge is injected rather than imported so the store plugin is not a hard
dependency of the web build.

A restore only ever _grants_ the entitlement, never revokes it — a store that
answers "not owned" because the device is offline must not take away something
the player bought.

## Still required

- A Play Console in-app product with id `remove_ads`.
- A Play Billing plugin wired into `configureBilling`.
- AdMob account, app id in `AndroidManifest.xml`, and the unit ids above.

None of these exist in this checkout, so the ad and purchase paths have not been
exercised against a real device. On the web they correctly report `unavailable`,
which is covered by tests.
