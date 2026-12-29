/**
 * Tiny cross-component signal so the wallet balance refreshes right after it changes
 * (admin top-up, recharge approval, a paid application) instead of only on a full reload.
 * Any view showing the balance listens for this event; any action that moves money fires it.
 */
export const WALLET_REFRESH_EVENT = 'wallet:refresh';

export function refreshWallet(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(WALLET_REFRESH_EVENT));
  }
}
