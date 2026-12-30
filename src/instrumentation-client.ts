export function onRouterTransitionStart() {
  // Notify the header synchronously inside Next's navigation transition.
  window.dispatchEvent(new Event("nerdo:navigate"));
}
