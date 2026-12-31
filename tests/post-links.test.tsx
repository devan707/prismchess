import { expect, test } from "bun:test";
import { createMemoryHistory, createRootRoute, createRouter, RouterContextProvider } from "@tanstack/react-router";
import { renderToStaticMarkup } from "react-dom/server";
import { PostBody } from "../src/components/announcements/PostBody";

const router = createRouter({ routeTree: createRootRoute(), history: createMemoryHistory() });
const html = (links?: boolean) => renderToStaticMarkup(
  <RouterContextProvider router={router}><PostBody links={links} body={"All the prices: https://www.prismchess.app/points\n\n**Free** stays free."} /></RouterContextProvider>);

test("an update's link can be tapped, and opens in the game", () => {
  expect(html(true)).toContain('<a href="/points"');
  expect(html(true)).toContain("<strong>Free</strong>");
});

test("a link in a player's post stays plain text", () => {
  expect(html()).not.toContain("<a ");
  expect(html()).toContain("https://www.prismchess.app/points");
});
