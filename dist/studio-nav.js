const links = () => [...document.querySelectorAll(".page-navigation a")];
export function openStudio(id, focus = false, sync = true) {
  const deck = document.querySelector(".studio-layout");
  if (["recording", "preparing", "finishing"].includes(deck.dataset.state))
    id = "calisma";
  if (deck.dataset.state === "analyzing" && id !== "rapor") id = "tools";
  const items = links();
  const chosen =
    items.find((link) => link.hash === "#" + id && !link.hidden) ?? items[0];
  const view = chosen.hash.slice(1);
  if (
    sync &&
    location.hash !== "#" + view &&
    (location.hash || view !== "calisma")
  )
    history.pushState(null, "", "#" + view);
  if (document.body.dataset.view === "calisma" && view !== "calisma")
    document.dispatchEvent(new Event("leave-practice"));
  if (document.body.dataset.view === "tools" && view !== "tools")
    document.dispatchEvent(new Event("leave-tools"));
  if (view === "tools" && document.body.dataset.view !== view)
    document.dispatchEvent(new Event("enter-tools"));
  document.body.dataset.view = view;
  for (const link of items) {
    if (link === chosen) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const root = document.getElementById(view);
  if (focus) {
    root.tabIndex = -1;
    root.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  return view;
}
export function initStudioNav() {
  const fromHash = () => openStudio(location.hash.slice(1), true, false);
  openStudio(location.hash.slice(1), false, false);
  window.addEventListener("hashchange", fromHash);
  document.addEventListener(
    "click",
    (event) => {
      const link = event.target.closest('a[href^="#"]');
      if (
        link &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey &&
        !event.altKey &&
        links().some((item) => item.hash === link.hash)
      ) {
        event.preventDefault();
        openStudio(link.hash.slice(1), true);
      }
      if (event.target.closest("#studioReturn")) openStudio("calisma");
    },
    true,
  );
  const cassette = document.querySelector(".cassette");
  new MutationObserver(([change]) => {
    if (!change.oldValue) return;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      cassette.animate(
        [
          { transform: "translateY(-27%) rotate(-3deg)", opacity: 0.1 },
          { transform: "translateY(3%)", opacity: 1, offset: 0.75 },
          { transform: "none" },
        ],
        { duration: 390, easing: "ease-out" },
      );
  }).observe(document.querySelector(".studio-layout"), {
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ["data-tape"],
  });
  document.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-studio-jump]");
    if (!button || button.disabled) return;
    const target = document.getElementById(button.dataset.studioJump);
    if (target) openStudio(target.id === "strings" ? "tools" : "calisma", true);
    if (!target || target.closest("[hidden],[inert]")) return;
    for (let node = target; node; node = node.parentElement)
      if (node.localName === "details") node.open = true;
    const control =
      target.localName === "details" ? target.querySelector("summary") : target;
    if (!control?.getClientRects().length || control.disabled) return;
    control.focus({ preventScroll: true });
    control.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  });
}
