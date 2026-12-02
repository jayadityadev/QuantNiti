/** Smooth-scrolls to an element by id (the hash router owns the URL hash, so anchors cannot use it). */
export function scrollToId(id: string, reduce: boolean): void {
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}
