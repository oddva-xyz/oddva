/*
 * Copy that depends on whether the house is deployed. Before the contract is live there are no markets and no
 * staked pools to load, so links into the preview must not promise them.
 */

/** Label of the home CTA that opens /preview. */
export function previewCta(live: boolean): string {
  return live ? "Run it with live pools" : "Try it with your own numbers";
}

/** The clause of the /preview lead that says where the pool sizes come from. */
export function previewPoolsSource(live: boolean): string {
  return live ? "Enter the pools of a market (or pick a live one)" : "Enter the pools of a market";
}
