/** What this browser remembers about the demo story: scene cards seen, tips dismissed. */
export const GUIDE_EVENT = "demoGuide";

/** Forget every scene and tip seen, so the story plays from the start again. */
export function clearStory() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith("demoScene:") || k.startsWith("demoTip:") || k.startsWith("demoHandoff:") || k === "demoLastWho")
      .forEach((k) => localStorage.removeItem(k));
    localStorage.setItem("demoGuide", "open");
  } catch {}
  window.dispatchEvent(new Event(GUIDE_EVENT));
}
