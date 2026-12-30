import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { MessageText } from "../src/components/social/MessageText";

const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() });
const html = (body: string) => renderToStaticMarkup(<RouterContextProvider router={router}><MessageText body={body} /></RouterContextProvider>);

test("a link out opens a new tab and tells the other site nothing", () => {
  const out = html("see https://example.com/a?b=1&c=2");
  expect(out).toContain('href="https://example.com/a?b=1&amp;c=2"');
  expect(out).toContain('target="_blank"');
  for (const word of ["noopener", "noreferrer", "nofollow"]) expect(out).toContain(word);
  expect(out).toContain(">https://example.com/a?b=1&amp;c=2</a>");
});

test("a page of the game stays in the game", () => {
  const out = html("https://www.prismchess.app/g/x");
  expect(out).toContain('href="/g/x"');
  expect(out).not.toContain("_blank");
});

test("a message can't put its own code or pictures on the page", () => {
  const out = html('<img src=x onerror=alert(1)> https://example.com/a.png"onclick="x');
  expect(out).not.toContain("<img");
  expect(out).not.toContain('" onclick');
  expect(out).not.toContain('"onclick');
});
