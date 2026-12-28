// Test copy only: what changes in the terms, old above new, and where to see it.
const A = "/help?topic=copyright#contact";
const LOOK: Array<[string, string, string]> = [
  ["/terms#copyright", "Read the new Terms", "Opens at the new section, Copied work."],
  ["/players?as=2&to=/", "The notice players get", "Once, the next time they open the game. They tap Accept."],
  ["/players?as=2&to=/g/ferret-frenzy-p4rnq", "Report a copied game", "Close the notice, then tap the flag next to the game's name."],
  [A, "Write in without an account", "The support form, set to \"Someone copied my work\"."],
  ["/players?as=9&to=/admin/reports", "What you see", "A made-up report, with the new Hide it button."],
];
type Change = [where: string, before: string, after: string];
const CHANGES: Change[] = [
  ["Terms, which law applies (your pick)", "Governing law and jurisdiction will be specified once the operator has filled them in.",
    "California law applies to these Terms. A lawsuit about them has to be filed in the state or federal courts that serve Sonoma County, California, unless the law where you live gives you the right to file somewhere else."],
  ["Terms, new section: Copied work", "",
    `If someone copied your work, tell us and we'll look into it. Players can tap Report on the post, game, or piece. Anyone can write to us, with or without an account. For a formal copyright notice, include:
• What your work is, with a link if there is one.
• A link to the copy on Prism Chess.
• Your name, address, phone number, and email.
• These two sentences: "I believe in good faith that the copyright owner, its agent, or the law has not allowed this use. This notice is accurate and, under penalty of perjury, I own the copyright or may act for the owner."
• Your full name, typed at the end as your signature.
When we get a notice with all of this, we promptly hide or remove the copy, tell the player who posted it, and send them your notice. If you are under 18, ask a parent or guardian to send it.

If we took down your post by mistake, write to us the same way and ask for it back. Include:
• What we took down and where it was.
• Your name, address, and phone number.
• This sentence: "Under penalty of perjury, I believe in good faith that this was taken down by mistake or because it was mixed up with something else."
• That you accept the federal court for the place where you live (or, outside the United States, any federal court where Prism Chess can be found), and that you will accept legal papers from the person who sent the notice or their agent.
• Your full name, typed at the end as your signature.
We send this to the person who reported you. Unless they tell us they have gone to court, we put your post back 10 to 14 business days after we get your message.

We close the accounts of players who keep posting other people's work. Please don't send false reports. Someone who lies in one may have to pay for the harm it causes.`],
  ["Terms, who owns the game", "You may not copy, redistribute, or create derivative works of the platform itself except as expressly allowed.",
    "You may not copy, redistribute, or create derivative works of the platform itself except as expressly allowed. The game's code is open source, under the license that comes with it. The art, story, music, name, and logo are not part of that license."],
  ["Terms, leaving (there is no delete button in the game)", "You may stop using Prism Chess and delete your account at any time.",
    "You may stop using Prism Chess at any time, and ask us to delete your account."],
  ["Privacy, new lines", "",
    "Copyright notices: if you send us a formal notice about copied work, or ask for your post back after one, we send it to the other person, with your contact details in it."],
  ["House rules, Share your own work", "Post art and ideas you made or have the right to use. If you remix someone's game, credit them.",
    "Post art and ideas you made or have the right to use. Characters from movies, books and other games usually belong to someone else. If you remix someone's game, credit them."],
  ["The notice players accept", "They now say we may email you about your account and your requests, that sexual content of any kind is not allowed, and that uploaded pictures are checked automatically.",
    "They now say how to report copied work and what happens then, that we close the accounts of players who keep copying, and that California law applies."],
  ["The code page on GitHub, License", "MIT. See LICENSE.",
    "The code is MIT. See LICENSE. The art, story, music, sounds, and the Prism Chess name and logo are not part of that license, unless THIRD_PARTY_NOTICES.md says otherwise. They are © 2026 Devan Hemmings, all rights reserved."],
];
const FILING = [
  "Pick the address first. Your full legal name and a street address become public, on the government's list and on Prism Chess, so any player can look them up. A P.O. box isn't accepted for you without special permission. If you'd rather not show your home, ask the Copyright Office whether a rented mailbox with a street address counts. Their FAQ doesn't say.",
  "Pick a phone number and an email for copyright mail. Those are public too.",
  "Open dmca.copyright.gov/login.html and make an account with your name, phone and email. These stay private.",
  "Tap Add Service Provider. Enter your full legal name and the street address.",
  "Alternate names: Prism Chess, prismchess.app, www.prismchess.app.",
  "Designated agent: this can be a title, like Copyright Agent, at Prism Chess. Enter the public phone, email and mailing address. A P.O. box is fine here.",
  "Read the statement and check the box, then pay $6 by card or bank account.",
  "Once it's on the list, the same name, address, phone and email go into the Terms. The law asks for both. It lasts three years, and they email you before it runs out.",
];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const box = (tag: string, text: string, color: string) => `<div style="background:#fff;color:#123;border-left:6px solid ${color};border-radius:8px;padding:.6rem .8rem;margin:.4rem 0;white-space:pre-line"><b>${tag}</b>\n${esc(text)}</div>`;
export const termsPage = () => `<h1>Copyright and terms</h1><p>A test copy. Nothing here is live, and no player has been told.</p>
<h2>See it</h2>${LOOK.map(([to, name, line]) => `<a class="b" href="${to}">${name}<br><small>${line}</small></a>`).join("")}
<h2>Old and new words</h2>${CHANGES.map(([where, before, after]) => `<h3>${esc(where)}</h3>${before ? box("Old", before, "#b45309") : ""}${box("New", after, "#15803d")}`).join("")}
<h2>The $6 copyright contact</h2><p>Yours to file. US law can protect you from claims over what players post, but only once this is on the government's list.</p><ol>${FILING.map((s) => `<li style="margin:.5rem 0">${esc(s)}</li>`).join("")}</ol>
<p>Not legal advice.</p>`;
