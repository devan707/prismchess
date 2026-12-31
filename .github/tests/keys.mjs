// Prints a .env for a test database on this computer. The keys are made up on the spot and open nothing else.
import { createHmac } from "node:crypto";
export const SECRET = "only-for-the-test-database-on-this-computer";
const part = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const key = (role) => { const h = part({ alg: "HS256", typ: "JWT" }) + "." + part({ role, iss: "supabase", iat: 1700000000, exp: 2000000000 }); return h + "." + createHmac("sha256", SECRET).update(h).digest("base64url"); };
const url = "http://127.0.0.1:54321", anon = key("anon");
console.log(Object.entries({ SUPABASE_URL: url, VITE_SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: anon, VITE_SUPABASE_PUBLISHABLE_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: key("service_role"), SUPABASE_PROJECT_ID: "local", VITE_SUPABASE_PROJECT_ID: "local", TEST_JWT_SECRET: SECRET, STRIPE_SECRET_KEY: ["sk", "live", "nothing"].join("_"), STRIPE_WEBHOOK_SECRET: "nothing" }).map(([k, v]) => `${k}=${v}`).join("\n"));
