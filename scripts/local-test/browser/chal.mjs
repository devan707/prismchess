import {b,who} from './two.mjs'; const U='http://127.0.0.1:5199', D='./';
const ann=await who('a','ann'), bob=await who('b','bob',390,false);
const txt=async(p,s='main')=>(await p.locator(s).first().innerText()).replace(/\s*\n+\s*/g,' | ').slice(0,700);
const go=async(p,u,ms=6000)=>{await p.goto(U+u,{waitUntil:'domcontentloaded'});await p.waitForTimeout(ms)};
await go(ann,'/',14000); console.log('HOME week:',await ann.getByText('Game of the week').count()); await ann.getByText('Game of the week').scrollIntoViewIfNeeded().catch(()=>{}); await ann.waitForTimeout(500); await ann.screenshot({path:D+'c1.png'});
await go(ann,'/g/bee-war',9000); await ann.getByRole('button',{name:/Challenge Bob/}).scrollIntoViewIfNeeded(); await ann.screenshot({path:D+'c2.png'});
await ann.getByRole('button',{name:/Challenge Bob/}).click(); await ann.waitForURL(/multiplayer\//,{timeout:20000}); await ann.waitForTimeout(6000); console.log('ANN waits:',ann.url(),'\n  ',await txt(ann)); await ann.screenshot({path:D+'c3.png'});
await ann.getByRole('button',{name:'Email me'}).click(); await ann.waitForTimeout(2000); console.log('  after Email me:',await txt(ann,'[data-sonner-toast]').catch(()=>'-'),'| still there:',await ann.getByText('Know when it\'s your move').count());
await go(ann,'/g/bee-war',7000); await ann.getByRole('button',{name:/Challenge Bob/}).click(); await ann.waitForTimeout(5000); console.log('AGAIN lands on the same game:',ann.url());
const board=ann.url();
await go(bob,'/',9000); await bob.getByRole('button',{name:'Not now'}).click({timeout:3000}).catch(()=>{}); await bob.waitForTimeout(800); await bob.keyboard.press('Escape'); await bob.locator('header button[aria-label*="otific"], button[aria-label*="otific"]').first().click(); await bob.waitForTimeout(2500); await bob.screenshot({path:D+'c4.png'}); const n=bob.getByText('Ann challenges you').first(); console.log('BOB bell:',await n.count()); await n.click(); await bob.waitForTimeout(6000); console.log('BOB at',bob.url().replace(/join\/.*/,'join/…'),'\n  ',await txt(bob,'body')); await bob.screenshot({path:D+'c5.png'});
const bs=bob.getByRole('button',{name:/^(play|join|take|accept)/i}); if(await bs.count()) await bs.first().click(); await bob.waitForURL(/multiplayer\/[0-9a-f-]{36}/,{timeout:20000}); await bob.waitForTimeout(6000); await bob.screenshot({path:D+'c6.png'}); console.log('BOB board:',await txt(bob));
await go(ann,new URL(board).pathname,7000); await ann.screenshot({path:D+'c7.png'}); console.log('ANN board:',await txt(ann));
// Whoever is White moves a pawn.
const white=(await ann.locator('main').innerText()).includes('Your turn')?ann:null; console.log('id',board);
await b.close();
