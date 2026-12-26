// Shorthand for element lookup.
export const byId = (id) => document.getElementById(id);

// Removing and re-adding a class restarts its CSS animation once the layout is flushed.
export function restartAnimation(element, className) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}
