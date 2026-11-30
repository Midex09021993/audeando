import { useEffect } from "react";

type PrevStyles = {
  htmlOverflow: string;
  bodyOverflow: string;
  bodyPosition: string;
  bodyTop: string;
  bodyWidth: string;
  bodyPaddingRight: string;
};

let lockCount = 0;
let lockedScrollY = 0;
let prevStyles: PrevStyles | null = null;

function getScrollbarWidth() {
  // In many layouts, the scrollbar lives on the root element.
  return window.innerWidth - document.documentElement.clientWidth;
}

function lockPageScroll() {
  const html = document.documentElement;
  const body = document.body;

  if (lockCount === 0) {
    lockedScrollY = window.scrollY || window.pageYOffset || 0;

    prevStyles = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyWidth: body.style.width,
      bodyPaddingRight: body.style.paddingRight,
    };

    const scrollbarWidth = getScrollbarWidth();

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";

    // Most robust cross-browser scroll lock (prevents scroll chaining to the page).
    body.style.position = "fixed";
    body.style.top = `-${lockedScrollY}px`;
    body.style.width = "100%";

    // Avoid layout shift when the scrollbar disappears.
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }
  }

  lockCount += 1;
}

function unlockPageScroll() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount !== 0) return;

  const html = document.documentElement;
  const body = document.body;

  if (prevStyles) {
    html.style.overflow = prevStyles.htmlOverflow;
    body.style.overflow = prevStyles.bodyOverflow;
    body.style.position = prevStyles.bodyPosition;
    body.style.top = prevStyles.bodyTop;
    body.style.width = prevStyles.bodyWidth;
    body.style.paddingRight = prevStyles.bodyPaddingRight;
  } else {
    // Fallback (shouldn't happen, but safe)
    html.style.overflow = "";
    body.style.overflow = "";
    body.style.position = "";
    body.style.top = "";
    body.style.width = "";
    body.style.paddingRight = "";
  }

  window.scrollTo(0, lockedScrollY);
  prevStyles = null;
}

/** Locks the *page* scroll while allowing your overlay/panel to scroll internally. */
export function usePageScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    lockPageScroll();
    return () => unlockPageScroll();
  }, [locked]);
}
