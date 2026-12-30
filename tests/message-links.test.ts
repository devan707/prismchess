import { describe, expect, test } from "bun:test";
import { messageParts } from "../src/lib/message-links";

const links = (body: string) => messageParts(body).flatMap((p) => (p.kind === "link" ? [p] : []));
const again = (body: string) => messageParts(body).map((p) => p.text).join("");

describe("links in private messages", () => {
  test("a page of the game opens inside the game", () => {
    const [a] = links("Try it:\nhttps://www.prismchess.app/g/the-knight-before-christmas\n\nDevan");
    expect(a.text).toBe("https://www.prismchess.app/g/the-knight-before-christmas");
    expect(a.path).toBe("/g/the-knight-before-christmas");
    expect(links("http://prismchess.app/pieces?sort=new#top")[0].path).toBe("/pieces?sort=new#top");
    expect(links("https://www.prismchess.app")[0].path).toBe("/");
  });

  test("any other address is a link out, shown as it was typed", () => {
    const [a] = links("see https://example.com/a?b=c now");
    expect(a).toEqual({ kind: "link", text: "https://example.com/a?b=c", href: "https://example.com/a?b=c", path: null });
    expect(links("https://prismchess.app.example.com/g/x")[0].path).toBeNull();
    expect(links("https://www.prismchess.app:8080/g/x")[0].path).toBeNull();
    expect(links("https://test.prismchess.app/g/x")[0].path).toBeNull();
  });

  test("the sentence keeps its punctuation", () => {
    expect(links("(https://example.com/a).")[0].text).toBe("https://example.com/a");
    expect(links("https://en.wikipedia.org/wiki/Rook_(chess), yes")[0].text).toBe("https://en.wikipedia.org/wiki/Rook_(chess)");
    expect(links("\"https://example.com/a\"!")[0].text).toBe("https://example.com/a");
    expect(links("https://example.com/a https://example.com/b")).toHaveLength(2);
  });

  test("whatever could hide where it goes stays plain text", () => {
    for (const bad of [
      "javascript:alert(1)", "JAVASCRIPT://example.com/%0aalert(1)", "data:text/html,hi", "ftp://example.com/a", "file:///etc/hosts",
      "https://www.prismchess.app@example.com/g/x", "https://user:word@example.com", "https://@example.com",
      "https://www.prismchess.app\\@example.com", "https://xn--prsmchess-abc.app/g/x", "https://pr\u0456smchess.app/g/x",
      "https://example.com/\u202egpj.exe", "https://example.com/a\u200bb", "https://localhost/a", "https://", "http://[", "xhttps://example.com",
      "https://www.prismchess.app/api/public/x",
    ]) expect(links(bad)).toEqual([]);
  });

  test("a path never leads out of the game", () => {
    for (const sly of ["https://www.prismchess.app//example.com", "https://www.prismchess.app/.//example.com", "https://www.prismchess.app/g/..//example.com"]) {
      expect(links(sly)[0].path).toBeNull();
    }
    expect(links("https://www.prismchess.app/../g/x")[0].path).toBe("/g/x");
  });

  test("no word of a message is lost", () => {
    for (const body of ["", "hello", "a https://example.com, b https://user@x.com c.", "https://example.com", "line\n\nhttps://example.com/a).\nend"]) {
      expect(again(body)).toBe(body);
    }
  });

  test("a very long message doesn't take long", () => {
    const start = performance.now();
    messageParts("https://example.com/" + ")".repeat(2000));
    messageParts("https://".repeat(250));
    expect(performance.now() - start).toBeLessThan(200);
  });
});
