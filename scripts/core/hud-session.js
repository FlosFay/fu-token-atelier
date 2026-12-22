/**
 * Pairs every HUD setup with its teardown. The teardown is remembered at open time because on
 * v14.364 closeTokenHUD no longer provides the token UUID (research R-01).
 */
export function createHudSession(attach) {
  let detach = null;
  const close = () => {
    const release = detach;
    detach = null;
    release?.();
  };
  return {
    open(context) {
      close(); // a re-render must not stack listeners
      detach = attach(context) ?? null;
    },
    close
  };
}
