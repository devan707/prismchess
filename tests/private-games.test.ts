import { expect, test } from "bun:test";
import { gzipSync } from "node:zlib";
import { assemble, readRow, unlock } from "@/lib/private-games";

const key = Buffer.from(new Uint8Array(32).map((_, i) => i * 7)).toString("base64");

async function lock(text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await crypto.subtle.importKey("raw", Buffer.from(key, "base64"), "AES-GCM", false, ["encrypt"]);
  const body = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, gzipSync(text));
  return Buffer.concat([iv, Buffer.from(body)]);
}
const buffer = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;

test("a locked file opens with its key and with no other", async () => {
  const file = await lock("a page");
  expect(file.toString("latin1")).not.toContain("a page");
  expect(new TextDecoder().decode(await unlock(buffer(file), key))).toBe("a page");
  expect(unlock(buffer(file), Buffer.alloc(32, 1).toString("base64"))).rejects.toThrow();
});

test("only files of this site are ever asked for", () => {
  const g = readRow({ id: "1", name: "Mine", key, files: { cover: "https://elsewhere.example/x.bin", parts: ["/own/a1.bin", "//elsewhere.example/own/b.bin", "/own/../x.bin", 3] } });
  expect(g.cover).toBeNull();
  expect(g.parts).toEqual(["/own/a1.bin"]);
});

test("the page gets its files and what it kept, and neither can end the script early", () => {
  const html = assemble([{ files: { "a.png": "data:1" } }, { page: "<!doctype html><html><head><title>x</title></head></html>" }], { save: "</script><b>" });
  expect(html.match(/<\/script>/g)).toHaveLength(1);
  const code = /<script>(.*?)<\/script>/s.exec(html)![1];
  const window: Record<string, unknown> = {};
  new Function("window", code)(window);
  expect(window).toEqual({ __files: { "a.png": "data:1" }, __kept: { save: "</script><b>" } });
});
