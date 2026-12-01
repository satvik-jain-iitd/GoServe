// Story 1899: the frosted lip under the header and over the foot (ui.css, @layer gs-glass) shows only while content scrolls under it. At rest it would lie over the first or last card, row or text.
// Every .ui-scroll box carries data-scrolled (content has gone under the header) and data-more (content is still hidden under the foot); the CSS shows each lip from those.
export function edgeState(scrollTop: number, clientHeight: number, scrollHeight: number): { scrolled: boolean; more: boolean } {
  return { scrolled: scrollTop > 1, more: scrollTop + clientHeight < scrollHeight - 1 };
}

export function watchScrollEdges(): void {
  let raf = 0;
  const mark = () => {
    for (const el of document.querySelectorAll<HTMLElement>(".ui-scroll")) {
      const s = edgeState(el.scrollTop, el.clientHeight, el.scrollHeight);
      if (el.hasAttribute("data-scrolled") !== s.scrolled) el.toggleAttribute("data-scrolled", s.scrolled);
      if (el.hasAttribute("data-more") !== s.more) el.toggleAttribute("data-more", s.more);
    }
  };
  const soon = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(mark); };
  document.addEventListener("scroll", soon, { capture: true, passive: true });   // scroll does not bubble; capture sees every box
  window.addEventListener("resize", soon);
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
  soon();
}
