import "../../src/lib/watch.server";
import { dailyRound } from "../../src/lib/daily-check.server";
const now=new Date(), next=new Date(Date.now()+86400000);
console.log("1 healthy:", await dailyRound(now)); console.log("2 again same day:", await dailyRound(now));
if (process.argv[2]==="broken") { console.warn("[gifts] notice not done:", "Stripe said 500"); for(let i=0;i<3;i++) console.warn("[wizard] drawing failed:", "timed out"); await new Promise(r=>setTimeout(r,800)); delete process.env.STRIPE_WEBHOOK_SECRET; console.log("3 broken:", await dailyRound(next)); }
process.exit(0);
