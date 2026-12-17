// Gives every page its own browser tab title and tells screen readers that a
// new page has opened. The router changes pages without a reload, so neither
// happens by itself. Both come from the page's <h1>, so pages need no extra
// code; lazy pages and pages that load their data first are waited for.
// Rendered once in App.jsx, inside the router.

import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { pageTitle } from "./pageTitle.js";

const CHECK_INTERVAL_MS = 100;
const MAX_CHECKS = 30;

function findHeading() {
  return document.querySelector("main h1") ?? document.querySelector("h1");
}

export default function RouteAnnouncer() {
  const { pathname } = useLocation();
  const [message, setMessage] = useState("");
  const isFirstPage = useRef(true);

  useEffect(() => {
    let checks = 0;
    let timer;
    let observer;

    // The heading can change without a new page (the cart empties, an order
    // loads). The tab title follows it, but only a new page is announced.
    function syncTitle() {
      const title = pageTitle(findHeading()?.textContent, pathname);
      if (document.title !== title) document.title = title;
    }

    function update() {
      const heading = findHeading();
      if (!heading && checks < MAX_CHECKS) {
        checks += 1;
        timer = setTimeout(update, CHECK_INTERVAL_MS);
        return;
      }
      const title = pageTitle(heading?.textContent, pathname);
      document.title = title;
      // The first page is read out by the screen reader anyway.
      if (!isFirstPage.current) setMessage(title);
      isFirstPage.current = false;
      observer = new MutationObserver(syncTitle);
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    timer = setTimeout(update, 0);
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
    };
  }, [pathname]);

  return (
    <p className="visually-hidden" aria-live="polite" aria-atomic="true">
      {message}
    </p>
  );
}
