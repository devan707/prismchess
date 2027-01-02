/**
 * Keeps the app working when the browser translates the page.
 *
 * Translation swaps each piece of text for a <font> and keeps the old text aside. React
 * still holds on to the old one, so the next change to it crashed the page or never showed.
 * This remembers which <font> stands in for which text. Until a page is translated, nothing
 * here does anything, so real mistakes still come up.
 */
export function surviveTranslation(win: Window & typeof globalThis = window): void {
  const { Node: N, MutationObserver: Watcher, document: doc } = win;
  const standIn = new WeakMap<Node, Node>();
  const { removeChild, insertBefore } = N.prototype;
  let translated = false;
  const isFont = (n: Node | null | undefined): n is Node => n?.nodeName === "FONT";

  // New words for a text that was translated: show them, and the browser translates them again.
  const words = new Watcher((seen) => {
    for (const { target } of seen) {
      const font = standIn.get(target);
      if (!font?.parentNode) continue;
      standIn.delete(target);
      font.parentNode.replaceChild(target, font);
    }
  });
  new Watcher((seen) => {
    for (const m of seen)
      for (const gone of m.removedNodes) {
        if (gone.nodeType !== 3 || gone.parentNode) continue;
        const font = [...m.addedNodes, m.previousSibling, m.nextSibling].find(isFont);
        if (!font) continue;
        translated = true;
        standIn.set(gone, font);
        words.observe(gone, { characterData: true });
      }
  }).observe(doc.documentElement, { childList: true, subtree: true });

  const now = (parent: Node, child: Node) => {
    const font = standIn.get(child);
    return font?.parentNode === parent ? font : null;
  };
  N.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (!translated || child.parentNode === this) return removeChild.call(this, child) as T;
    const font = now(this, child);
    if (!font) return removeChild.call(this, child) as T;
    removeChild.call(this, font);
    return child;
  };
  N.prototype.insertBefore = function <T extends Node>(this: Node, node: T, before: Node | null): T {
    if (!translated || !before || before.parentNode === this) return insertBefore.call(this, node, before) as T;
    const font = now(this, before);
    return insertBefore.call(this, node, font ?? before) as T;
  };
}

if (typeof window !== "undefined") surviveTranslation();
