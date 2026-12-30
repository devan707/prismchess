// The one address the game knows for its database: passes sign-ins and questions on to the right program.
import http from "node:http";
const any = { "access-control-allow-origin": "*", "access-control-allow-methods": "*" };
const pass = (q, r, port, path) => {
  const p = http.request({ host: "127.0.0.1", port, path, method: q.method, headers: { ...q.headers, host: "127.0.0.1" } }, (x) => { r.writeHead(x.statusCode, { ...x.headers, ...any, "access-control-allow-headers": "*" }); x.pipe(r); });
  p.on("error", () => { r.writeHead(502); r.end(); }); q.pipe(p);
};
http.createServer((q, r) => {
  if (q.method === "OPTIONS") { r.writeHead(204, { ...any, "access-control-allow-headers": q.headers["access-control-request-headers"] || "*" }); return r.end(); }
  if (!q.headers.authorization && q.headers.apikey) q.headers.authorization = "Bearer " + q.headers.apikey;
  if (q.url.startsWith("/auth/v1")) return pass(q, r, 9999, q.url.slice(8));
  if (q.url.startsWith("/rest/v1")) return pass(q, r, 3001, q.url.slice(8));
  r.writeHead(404, any); r.end();
}).listen(54321, "127.0.0.1");
