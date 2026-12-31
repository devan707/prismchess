import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/shell/AppShell";
import { TOS_UPDATED, TOS_VERSION } from "@/lib/legal";
import { CHECKS } from "@/lib/house-rules";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service · Prism Chess" },
      {
        name: "description",
        content:
          "The rules for using Prism Chess: account terms, user-generated variants and pieces, acceptable use, and the license you grant when you publish content.",
      },
      { name: "robots", content: "index,follow" },
      { property: "og:title", content: "Terms of Service · Prism Chess" },
      {
        property: "og:description",
        content: "The rules for using Prism Chess and the license you grant when you publish content.",
      },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <AppShell title="Terms of Service" back="/more" actions={<span />}>
      <article className="prose-page">
        <p className="text-sm text-muted-foreground">
          Last updated: {TOS_UPDATED} · Version {TOS_VERSION}
        </p>

        <p>
          Welcome to Prism Chess. These Terms of Service (&ldquo;Terms&rdquo;) form a legal
          agreement between you and the operators of Prism Chess (&ldquo;Prism Chess,&rdquo;
          &ldquo;we,&rdquo; &ldquo;us&rdquo;). By creating an account or using the service
          you agree to these Terms and to our{" "}
          <Link to="/privacy" className="underline">Privacy Policy</Link>. If you do not agree, do
          not use Prism Chess.
        </p>

        <nav aria-label="Table of contents" className="rounded-lg border bg-card p-4 not-prose my-6">
          <p className="font-semibold mb-2 text-sm">Contents</p>
          <ol className="list-decimal pl-5 space-y-1 text-sm">
            <li><a href="#accounts" className="underline">Accounts &amp; eligibility</a></li>
            <li><a href="#ugc" className="underline">Your variants, pieces, and other content</a></li>
            <li><a href="#license" className="underline">License you grant Prism Chess</a></li>
            <li><a href="#ownership" className="underline">Ownership of the platform</a></li>
            <li><a href="#acceptable-use" className="underline">Acceptable use</a></li>
            <li><a href="#fair-play" className="underline">Fair play</a></li>
            <li><a href="#gifts" className="underline">Shards and gifts</a></li>
            <li><a href="#copyright" className="underline">Copied work</a></li>
            <li><a href="#termination" className="underline">Suspension &amp; termination</a></li>
            <li><a href="#disclaimers" className="underline">Disclaimers</a></li>
            <li><a href="#liability" className="underline">Limitation of liability</a></li>
            <li><a href="#indemnity" className="underline">Indemnity</a></li>
            <li><a href="#changes" className="underline">Changes to these Terms</a></li>
            <li><a href="#contact" className="underline">Contact and which law applies</a></li>
          </ol>
        </nav>

        <h2 id="accounts">1. Accounts &amp; eligibility</h2>
        <p>
          You must be at least 13 years old to create an account. When you sign up you
          confirm that you are 13 or older and that all information you provide is accurate.
          You are responsible for any activity that happens on your account, including
          keeping your password and any third-party sign-in (such as Google) secure. One
          account per human; bots and automated accounts are not permitted unless we
          authorize them in writing. The only automated characters here are our own NPCs. They
          have the NPC mark beside their name.
        </p>
        <p>
          We may email you about your account and things related to it, like an answer to a
          request you made in the piece builder or a message you sent us. News about the game
          is separate: we send it only if you ask for it, and you can stop it at any time.
        </p>

        <h2 id="ugc">2. Your variants, pieces, and other content</h2>
        <p>
          Prism Chess lets you design and publish chess variants, custom pieces, forum
          posts, comments, messages, profile information, avatars, and other contributions
          (collectively, &ldquo;User Content&rdquo;). You are solely responsible for the User
          Content you publish and for ensuring you have the rights to publish it. Do not
          upload anything that infringes someone else&rsquo;s intellectual property, privacy,
          or other rights.
        </p>

        <h2 id="license">3. License you grant Prism Chess</h2>
        <p>
          By submitting or publishing User Content on Prism Chess you grant us a{" "}
          <strong>perpetual, irrevocable, worldwide, non-exclusive, royalty-free,
          sublicensable and transferable license</strong> to host, store, reproduce,
          display, perform, distribute, modify, adapt, translate, create derivative works
          from, and otherwise use that User Content in connection with operating, promoting,
          and improving Prism Chess and any successor service, in any medium now known or
          later developed.
        </p>
        <p>
          This license specifically allows Prism Chess to feature your variants and pieces
          on the home screen, in the &ldquo;signature&rdquo; catalog, in marketing, in
          tutorials, and in derivative variants we publish ourselves. <strong>You will not
          be entitled to any royalties, attribution payments, or other compensation for any
          use of your User Content.</strong> Attribution is at our discretion.
        </p>
        <p>
          You retain authorship of your User Content. You may keep using it elsewhere. If
          you delete a piece of User Content, we will stop displaying it on Prism Chess
          within a reasonable time, but copies may remain in backups, analytics, and in
          derivative variants or games that other users have already played, saved, or
          continued. Variants and pieces you have published may remain available to other
          players even after you delete your account.
        </p>
        <p>
          You agree not to claim that Prism Chess, or any user who plays or copies a
          variant published on Prism Chess, owes you royalties, license fees, or other
          payment in connection with that variant.
        </p>

        <h2 id="ownership">4. Ownership of the platform</h2>
        <p>
          Prism Chess, including the software, branding, the &ldquo;Prism Chess&rdquo; name,
          logos, the curated catalog of signature variants and pieces, the matchmaking and
          rating systems, and all related materials, is and remains our property. Nothing
          in these Terms transfers any of that to you. You may not copy, redistribute, or
          create derivative works of the platform itself except as expressly allowed. The
          game&rsquo;s code is open source, under the license that comes with it. The art,
          story, music, name, and logo are not part of that license.
        </p>

        <h2 id="acceptable-use">5. Acceptable use</h2>
        <p>You agree not to:</p>
        <ul>
          <li>Harass, threaten, dox, or impersonate anyone.</li>
          <li>Post hateful content, slurs, or content that promotes self-harm or violence.</li>
          <li>Post, send, or upload sexual content of any kind, in words or pictures, including anything that involves minors.</li>
          <li>Upload usernames, display names, avatars, pieces, or variant names that are offensive, infringing, or misleading.</li>
          <li>Spam, send unsolicited promotions, or use the messaging features for mass outreach.</li>
          <li>Scrape, crawl, or use the service in a way that places an unreasonable load on it.</li>
          <li>Reverse-engineer, decompile, or attempt to extract source code or model weights from the service, except to the extent applicable law allows.</li>
          <li>Probe, scan, or attempt to bypass authentication, rate-limiting, or other security controls.</li>
          <li>Use Prism Chess to violate any law or another person&rsquo;s rights.</li>
        </ul>
        <p>
          There are limits on how much one account can post{CHECKS.messages && ", send,"} and upload.
          {CHECKS.pictures && " Pictures you upload are checked automatically."} We may hide
          reported posts while we look at them. The{" "}
          <Link to="/house-rules" className="underline">House rules</Link> are the short version.
        </p>

        <h2 id="fair-play">6. Fair play</h2>
        <p>
          Don&rsquo;t cheat. That includes using an engine or another person to choose your
          moves in rated or friendly games, sandbagging your rating, opening multiple
          accounts to manipulate matchmaking, exploiting bugs in the rules engine, or
          abusing the report or moderation systems. Detected violations can result in
          forfeited games, rating adjustments, suspension, or account termination.
        </p>

        <h2 id="gifts">7. Shards and gifts</h2>
        <p>
          Shards pay for what the AI makes for you in Prism Chess. They have no money value.
          You can&rsquo;t sell them, trade them, or turn them back into money, and nothing you
          can get with them helps you win a game.
        </p>
        <p>
          We fill the community chest and decide how its shards are shared and refilled. We can
          change that at any time, including how much your chest fills and how often. Shards you
          bought for yourself stay yours.
        </p>
        <p>
          We can change what things cost in shards. You always see the price before you spend any.
          No price will more than double within 12 months.
        </p>
        <p>
          When you give, you buy shards. You choose how many are yours and how many go into the
          community chest for all players, and you see both before you pay. The
          money goes to the developer of Prism Chess, who pays for the AI and the work on the
          game with it. It isn&rsquo;t a gift to a charity, and you can&rsquo;t take it off your taxes.
        </p>
        <p>
          You must be 18 or older to give, or have a parent or guardian who said yes. Stripe
          takes the payment and is the seller, through its service Link. Your statement says
          LINK.COM* PRISM CHESS.
        </p>
        <p>
          A weekly gift is charged on the day you start it and then every 7 days, until you stop
          it. You can stop it at any time on the community chest page, and nothing more is charged.
        </p>
        <p>
          If you change your mind, <Link to="/help" hash="contact" className="underline">write to us</Link> within
          14 days and we give you your money back. The shards it brought are taken back as far as they
          are still there, and your chest and the light around your picture go back to what they were. The same happens if a
          payment is reversed. Your rights under the law where you live stay as they are.
        </p>

        <h2 id="copyright">8. Copied work</h2>
        <p>
          <strong>If someone copied your work,</strong> tell us and we&rsquo;ll look into it.
          Players can tap Report on the post, game, or piece. Anyone can{" "}
          <Link to="/help" search={{ topic: "copyright" }} hash="contact" className="underline">write to us</Link>,
          with or without an account. For a formal copyright notice, include:
        </p>
        <ul>
          <li>What your work is, with a link if there is one.</li>
          <li>A link to the copy on Prism Chess.</li>
          <li>Your name, address, phone number, and email.</li>
          <li>
            These two sentences: &ldquo;I believe in good faith that the copyright owner, its
            agent, or the law has not allowed this use. This notice is accurate and, under
            penalty of perjury, I own the copyright or may act for the owner.&rdquo;
          </li>
          <li>Your full name, typed at the end as your signature.</li>
        </ul>
        <p>
          When we get a notice with all of this, we promptly hide or remove the copy, tell the
          player who posted it, and send them your notice. If you are under 18, ask a parent or
          guardian to send it.
        </p>
        <p>
          <strong>If we took down your post by mistake,</strong> write to us the same way and ask
          for it back. Include:
        </p>
        <ul>
          <li>What we took down and where it was.</li>
          <li>Your name, address, and phone number.</li>
          <li>
            This sentence: &ldquo;Under penalty of perjury, I believe in good faith that this was
            taken down by mistake or because it was mixed up with something else.&rdquo;
          </li>
          <li>
            That you accept the federal court for the place where you live (or, outside the
            United States, any federal court where Prism Chess can be found), and that you will
            accept legal papers from the person who sent the notice or their agent.
          </li>
          <li>Your full name, typed at the end as your signature.</li>
        </ul>
        <p>
          We send this to the person who reported you. Unless they tell us they have gone to
          court, we put your post back 10 to 14 business days after we get your message.
        </p>
        <p>
          <strong>We close the accounts of players who keep posting other people&rsquo;s work.</strong>{" "}
          Please don&rsquo;t send false reports. Someone who lies in one may have to pay for the harm
          it causes.
        </p>

        <h2 id="termination">9. Suspension &amp; termination</h2>
        <p>
          We may suspend or terminate your account, remove User Content, or restrict
          access to features at any time if we believe you have violated these Terms or if
          we need to protect Prism Chess or its users. You may stop using Prism Chess at
          any time, and delete your account on your Account page. Sections that by their nature should survive
          termination (such as the license you grant, ownership, disclaimers, limitation
          of liability, and indemnity) will survive.
        </p>

        <h2 id="disclaimers">10. Disclaimers</h2>
        <p>
          Prism Chess is provided <strong>&ldquo;as is&rdquo; and &ldquo;as available&rdquo;</strong>
          without warranties of any kind, whether express or implied, including any implied
          warranties of merchantability, fitness for a particular purpose, non-infringement,
          or that the service will be uninterrupted, secure, or error-free. We do not
          warrant the accuracy of ratings, matchmaking, AI move suggestions, or any other
          algorithmic output. Use of the service is at your own risk.
        </p>

        <h2 id="liability">11. Limitation of liability</h2>
        <p>
          To the maximum extent allowed by law, Prism Chess and its operators will not be
          liable for any indirect, incidental, special, consequential, exemplary, or
          punitive damages, or for any loss of profits, revenue, data, goodwill, or other
          intangible losses, arising out of or related to your use of the service. Our
          total aggregate liability to you for any claim arising out of or relating to the
          service or these Terms will not exceed the greater of (a) the amount you have
          paid us in the twelve months before the event giving rise to the claim, or
          (b) US$50.
        </p>

        <h2 id="indemnity">12. Indemnity</h2>
        <p>
          You agree to defend, indemnify, and hold harmless Prism Chess, its operators,
          and their respective officers, employees, and agents from any claim, demand,
          loss, or damages, including reasonable legal fees, arising out of or related to
          your User Content, your use of the service, or your violation of these Terms.
        </p>

        <h2 id="changes">13. Changes to these Terms</h2>
        <p>
          We may update these Terms from time to time. When we make a material change we
          will update the &ldquo;Last updated&rdquo; date and the version number above, and
          we may ask you to re-accept the Terms inside the app. Continuing to use Prism
          Chess after a change means you accept the updated Terms.
        </p>

        <h2 id="contact">14. Contact and which law applies</h2>
        <p>
          For questions about these Terms or to report a violation,{" "}
          <Link to="/help" hash="contact" className="underline">write to us</Link>.
        </p>
        <p>
          California law applies to these Terms. A lawsuit about them has to be filed in the state
          or federal courts that serve Sonoma County, California, unless the law where you live
          gives you the right to file somewhere else.
        </p>

        <hr className="my-8" />
        <p className="text-xs text-muted-foreground">
          See also our <Link to="/privacy" className="underline">Privacy Policy</Link>.
        </p>
      </article>
    </AppShell>
  );
}
