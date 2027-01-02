import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/shell/AppShell";
import { PRIVACY_UPDATED, PRIVACY_VERSION } from "@/lib/legal";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy · Prism Chess" },
      {
        name: "description",
        content:
          "How Prism Chess collects, uses, and protects your data, including gameplay history, profile information, and push notification tokens.",
      },
      { name: "robots", content: "index,follow" },
      { property: "og:title", content: "Privacy Policy · Prism Chess" },
      {
        property: "og:description",
        content: "How Prism Chess collects, uses, and protects your data.",
      },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <AppShell title="Privacy Policy" back="/more" actions={<span />}>
      <article className="prose-page">
        <p className="text-sm text-muted-foreground">
          Last updated: {PRIVACY_UPDATED} · Version {PRIVACY_VERSION}
        </p>

        <p>
          This Privacy Policy explains what information Prism Chess collects, how we use
          it, who we share it with, and the choices you have. It applies to your use of
          the Prism Chess website and apps.
        </p>

        <nav aria-label="Table of contents" className="prism-panel rounded-lg border p-4 not-prose my-6">
          <p className="font-semibold mb-2 text-sm">Contents</p>
          <ol className="list-decimal pl-5 space-y-1 text-sm">
            <li><a href="#collect" className="underline">Information we collect</a></li>
            <li><a href="#use" className="underline">How we use it</a></li>
            <li><a href="#share" className="underline">Sharing &amp; service providers</a></li>
            <li><a href="#choices" className="underline">Your choices</a></li>
            <li><a href="#retention" className="underline">Retention &amp; deletion</a></li>
            <li><a href="#children" className="underline">Children</a></li>
            <li><a href="#security" className="underline">Security</a></li>
            <li><a href="#changes" className="underline">Changes</a></li>
            <li><a href="#contact" className="underline">Contact</a></li>
          </ol>
        </nav>

        <h2 id="collect">1. Information we collect</h2>
        <p>We collect only what we need to run the service:</p>
        <ul>
          <li>
            <strong>Account information:</strong> your email address and a hashed password
            (or, if you sign in with Google, an identifier and basic profile data returned
            by Google such as your name and profile picture).
          </li>
          <li>
            <strong>Profile:</strong> the username, display name, avatar (uploaded photo or
            chosen symbol), and preferences you set during onboarding or in your profile.
          </li>
          <li>
            <strong>Gameplay data:</strong> the variants you create, your published pieces,
            forum posts and comments, friendships, direct messages, matches, moves,
            ratings, and other activity that makes the service work. Anyone can read the
            forum, even without an account. Your posts there show the name you chose and can
            appear in search engines. Anyone can also read the comments you leave on games
            and pieces, even without an account.
          </li>
          <li>
            <strong>Links from friends:</strong> a link that a player shares says which player shared it,
            as a number and never as a name. Your browser remembers it for 30 days. If you make an account,
            we keep whose link it was, so that you both get shards. We don&rsquo;t tell them who you are.
          </li>
          <li>
            <strong>Guests:</strong> If you play from an invite link without an account, we
            make a temporary guest profile with a made-up name, and keep the game and its
            moves. We delete guest profiles that aren&rsquo;t being used. A game against
            someone with an account stays in that player&rsquo;s history.
          </li>
          <li>
            <strong>Picture cookie:</strong> When you upload a picture, a small cookie lets you
            see it before other players can. It lasts 30 days, or until you sign out.
          </li>
          <li>
            <strong>Notification tokens:</strong> if you enable browser push notifications,
            the push subscription returned by your browser, plus a short summary of the
            device or browser so we can remove dead subscriptions.
          </li>
          <li>
            <strong>Technical data:</strong> IP address, user agent, language, and basic
            request logs used for security, abuse prevention, and debugging.
          </li>
          <li>
            <strong>Who&rsquo;s online:</strong> while a page is open, we note your player number, or for a
            visitor a one-way code made from the IP address, and the time. We use it to count how many
            people are here, and to tell a player who wants to challenge the maker of a game whether that maker
            is online right now. We delete it after about an hour.
          </li>
          <li>
            <strong>The feed on Home:</strong> what you look at and like there is kept on your own device,
            to show you things you may enjoy. We only add up, for each card, how often and how long it was
            looked at, without who. When you open a game on another site from here, we note that once, by your
            player number, or for a visitor a one-way code made from the IP address. Its maker sees only how many.
          </li>
          <li>
            <strong>Gifts:</strong> if you give to the community chest, how much, when, whether
            it&rsquo;s weekly, and Stripe&rsquo;s number for the payment. We never see your card. Your name
            shows in the community feed only if you tick that.
          </li>
          <li>
            <strong>Support messages:</strong> what you write in the support form, a copy of
            the game or piece you pick there, and the email address you give if you want a reply. If you write without an account, your
            device keeps a random key, so only that device can show you the answer.
          </li>
          <li>
            <strong>Email list:</strong> if you ask for updates without an account, your email
            address and when you confirmed it.
          </li>
          <li>
            <strong>Consents:</strong> the version of the Terms and Privacy Policy you
            accepted, the timestamp, your age confirmation, and your marketing,
            community, and gameplay notification opt-in choices.
          </li>
        </ul>

        <h2 id="use">2. How we use it</h2>
        <ul>
          <li>To run the core gameplay and community features.</li>
          <li>To authenticate you and keep your account secure.</li>
          <li>To send gameplay-related notifications (your move, challenge accepted, new
              direct message, friend request, a full chest) when you have opted in and granted browser
              permission.</li>
          <li>To email you about your account and things related to it, like an answer to a
              request you made in the piece builder or a message you sent us.</li>
          <li>To send you news about Prism Chess, only if you asked for it.</li>
          <li>To email you when people play something you shared, if you asked for that.</li>
          <li>To email you when it&rsquo;s your move in a game with 3 days a move, or when another
              player challenges you, if you asked for that.</li>
          <li>To email you when another player writes to you, if you asked for that. The email
              says who wrote, not what.</li>
          <li>To send periodic community updates (forum highlights, popular variants) if
              you opted in. We don&rsquo;t commit to a fixed schedule.</li>
          <li>To detect, investigate, and prevent fraud, cheating, and abuse.</li>
          <li>To comply with legal obligations and enforce our Terms.</li>
        </ul>
        <p>
          We don&rsquo;t sell your personal information, and we don&rsquo;t use it for
          third-party advertising.
        </p>

        <h2 id="share">3. Sharing &amp; service providers</h2>
        <p>
          We share data only with vendors we need to operate the service, and only for
          that purpose:
        </p>
        <ul>
          <li>
            <strong>Hosting and database:</strong> Lovable Cloud (which uses Supabase for
            authentication, database, storage, and realtime).
          </li>
          <li>
            <strong>Identity providers:</strong> Google, only when you choose to sign in
            with Google.
          </li>
          <li>
            <strong>Push notifications:</strong> the push services built into your browser
            (such as Mozilla, Apple, and Google&rsquo;s push gateways) when you enable push.
          </li>
          <li>
            <strong>Picture check:</strong> when you upload a picture, an AI service reached
            through Lovable checks it automatically before other players see it. We send it
            only the picture, not your name or anything about your account.
          </li>
          <li>
            <strong>The Wizard:</strong> when you ask the Wizard for a piece or a picture, your
            words and the piece go to an AI service reached through Lovable. We don&rsquo;t send
            your name or anything about your account. If you tell him he got it right or wrong,
            we keep what you asked for and what he made, without your name, for up to 180 days, to make him better.
          </li>
          <li>
            <strong>NPCs:</strong> our own automated characters, marked NPC, can answer what you post in
            the forum, games you share, requests for a piece, private messages you send to one of them, and messages to support that aren&rsquo;t about
            your account, a bug or copied work. To write an answer, your words and the game or piece they are
            about go to an AI service reached through Lovable. We don&rsquo;t send your name, your email or
            anything else about your account. You can always ask for a person instead. One of them, the
            Gatekeeper, checks shared pieces and games by fixed rules, with no AI service, and hides one
            with a fault until its maker fixes it. When you write to support with an account, and it isn&rsquo;t about your account or
            copied work, the same AI service reads your message for her, so she can ask whether it may go in the
            forum too. Nothing is posted unless you say so, and you see it first.
          </li>
          <li>
            <strong>Payments:</strong> Stripe, only when you give to the community chest. We send it your
            account email, your player number, and the amount. What you type on its page goes to
            Stripe under its own privacy policy.
          </li>
          <li>
            <strong>Videos:</strong> a post can hold a YouTube video, and Home can play our
            trailer from YouTube. Nothing goes to YouTube until you press play. Then YouTube&rsquo;s own privacy policy applies to the video.
          </li>
          <li>
            <strong>Email delivery:</strong> the email provider used to send emails about your
            account and your requests, and news if you asked for it.
          </li>
        </ul>
        <p>
          <strong>Copyright notices:</strong> if you send us a formal notice about copied work, or
          ask for your post back after one, we send it to the other person, with your contact
          details in it.
        </p>
        <p>
          We may disclose information if we believe in good faith that it is required by
          law, or to protect the rights, property, or safety of Prism Chess, our users, or
          others. If we are ever acquired or merge with another company, account data may
          be transferred as part of that transaction, subject to this Privacy Policy.
        </p>

        <h2 id="choices">4. Your choices</h2>
        <ul>
          <li>You can change your marketing, community, and gameplay notification
              opt-ins at any time in your profile settings. Emails we send for them have a link to stop them.</li>
          <li>You can turn browser push notifications on or off at any time.</li>
          <li>The leaderboards show your name with your points, the plays of games you shared, and your
              Dark Prism results, to visitors too. To stay off them, turn off &ldquo;Show my stats to other
              players&rdquo; in your profile.</li>
          <li>You can edit or remove your profile information, including your avatar.</li>
          <li>You can delete published variants, pieces, forum posts, and comments,
              subject to the survival rules in the Terms.</li>
          <li>You can change your email and password, and delete your account, on your <Link to="/account" className="underline">Account page</Link>.</li>
        </ul>

        <h2 id="retention" >5. Retention &amp; deletion</h2>
        <p>
          We keep account data for as long as your account is active and as long as we
          reasonably need it for the purposes described above. When you delete your
          account we delete your profile, messages, friends and private work right away. Some
          User Content you have published (variants, pieces, forum posts you contributed
          to) may remain on the service in a de-identified form so games and discussions
          others have built on top of it keep working. Backups and security logs may
          persist for a limited period.
        </p>

        <h2 id="children">6. Children</h2>
        <p>
          Prism Chess is not directed to children under 13 and we do not knowingly collect
          personal information from anyone under 13. If you believe a child under 13 has
          created an account, please <a href="#contact" className="underline">contact us</a> so we can remove it.
        </p>

        <h2 id="security">7. Security</h2>
        <p>
          We use industry-standard measures to protect your data, including encryption in
          transit, scoped access controls, and row-level security on our database. No
          online service can be perfectly secure; you are responsible for keeping your
          account credentials safe.
        </p>

        <h2 id="changes">8. Changes</h2>
        <p>
          We may update this Privacy Policy from time to time. When we make a material
          change we will update the &ldquo;Last updated&rdquo; date and the version number
          above and may ask you to re-accept inside the app.
        </p>

        <h2 id="contact">9. Contact</h2>
        <p>
          For privacy questions, a copy of your data, or help with deleting your account,{" "}
          <Link to="/help" hash="contact" className="underline">write to us</Link>.
        </p>

        <hr className="my-8" />
        <p className="text-xs text-muted-foreground">
          See also our <Link to="/terms" className="underline">Terms of Service</Link>.
        </p>
      </article>
    </AppShell>
  );
}
