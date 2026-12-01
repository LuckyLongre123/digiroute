import { ArrowLeft, ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

const rawUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://digiroute.antideploy.com';
const BASE_URL = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'DigiRoute Privacy Policy: client-side EXIF stripping, NanoID URL cloaking, strictly functional session cookies with no third-party ad or behavioral tracking, clear third-party map and media disclosures, and user controls.',
  alternates: {
    canonical: `${BASE_URL}/privacy`,
  },
};

const codeClass =
  'bg-muted border-border text-foreground rounded border px-1.5 py-0.5 font-mono text-[0.9em] font-medium';

const linkClass =
  'pressable text-primary font-semibold underline underline-offset-2 transition-colors hover:text-primary/80';

export default function PrivacyPolicyPage() {
  return (
    <div className="animate-in fade-in space-y-10 py-6 duration-150 md:py-10">
      {/* Back nav */}
      <div>
        <Link
          href="/"
          className="pressable text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-xs font-medium transition-colors md:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Home</span>
        </Link>
      </div>

      {/* Header */}
      <header className="space-y-3">
        <h1 className="text-foreground text-2xl leading-tight font-bold tracking-tight md:text-4xl">
          Privacy Policy
        </h1>
        <p className="text-muted-foreground text-xs md:text-sm">
          Last updated:{' '}
          <time dateTime="2026-12-01" className="text-foreground font-semibold">
            1 December 2026
          </time>
          . Effective immediately for all DigiRoute services.
        </p>
      </header>

      {/* Foundational Principle */}
      <section className="bg-primary/5 border-primary/20 rounded border p-5 md:p-6">
        <div className="text-primary mb-2 text-xs font-semibold tracking-wider uppercase">
          Foundational Privacy Principle
        </div>
        <p className="text-foreground text-sm leading-relaxed md:text-base">
          DigiRoute exists to guide delivery personnel, visitors, and emergency
          responders to exact physical doorways while keeping data collection
          focused on doorstep navigation. We do not sell personal data, do not
          run third-party advertising networks or behavioral tracking scripts,
          and do not publish private micro-addresses without your share link.
        </p>
      </section>

      {/* Policy Sections */}
      <div className="space-y-8 md:space-y-10">
        {/* 1 */}
        <section className="space-y-3">
          <h2 className="text-foreground text-lg font-bold tracking-tight md:text-xl">
            <span className="text-primary">1.</span> What We Collect
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
            Depending on whether you create a micro-address as a guest, register
            an account, or view a shared card, DigiRoute processes:
          </p>
          <ul className="text-muted-foreground marker:text-primary list-disc space-y-2 pl-5 text-sm leading-relaxed md:text-base">
            <li>
              <strong className="text-foreground font-semibold">
                Account Information (When Registered):
              </strong>{' '}
              Your name, email address, optional phone number (if added to a
              profile or updated by an administrator), and a{' '}
              <code className={codeClass}>scrypt</code>-salted password hash.
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Spatial Micro-Address Data:
              </strong>{' '}
              WGS84 base coordinates (
              <code className={codeClass}>baseLat</code>/
              <code className={codeClass}>baseLng</code>), user-refined
              entrance pin offsets (
              <code className={codeClass}>entranceLat</code>/
              <code className={codeClass}>entranceLng</code>), 10-character India
              Post DIGIPIN geocodes, and optional floor, flat, label, landmark,
              and routing notes.
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Optional Doorway Visual Lock Photo:
              </strong>{' '}
              An optional doorway image URL (
              <code className={codeClass}>doorwayPhotoUrl</code>) captured
              through live browser camera flows (or replaced by an administrator
              during moderation or media repair).
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Share Link &amp; Access Settings:
              </strong>{' '}
              A random NanoID slug (<code className={codeClass}>dg-...</code>),
              chosen expiry (<code className={codeClass}>30m</code> default for
              guests; <code className={codeClass}>1h</code>,{' '}
              <code className={codeClass}>12h</code>,{' '}
              <code className={codeClass}>24h</code>,{' '}
              <code className={codeClass}>7d</code>, custom date in edit view,
              or permanent <code className={codeClass}>never</code> for
              signed-in users), optional{' '}
              <code className={codeClass}>scrypt</code>-hashed passcode, and
              active status (<code className={codeClass}>isActive</code>).
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Device &amp; Consent Audit Metadata:
              </strong>{' '}
              On address creation, the server records creation timestamp, a
              sanitized <code className={codeClass}>User-Agent</code> string
              (capped at 500 characters), and a parsed device summary (
              <code className={codeClass}>createdDevice</code>, such as{' '}
              <code className={codeClass}>Android • Chrome</code>). Consent
              events record <code className={codeClass}>ACCEPTED</code> or{' '}
              <code className={codeClass}>REVOKED</code>, policy version{' '}
              <code className={codeClass}>v1.0</code>, source (
              <code className={codeClass}>REGISTER</code> or{' '}
              <code className={codeClass}>SETTINGS</code>), and sanitized{' '}
              <code className={codeClass}>User-Agent</code>. DigiRoute does not
              collect or store IP addresses.
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Contact Submissions:
              </strong>{' '}
              Name, email address, inquiry category, and message submitted
              through the{' '}
              <Link href="/contact" className={linkClass}>
                Contact Form
              </Link>
              .
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Browser Storage, Functional Cookies &amp; Transient GPS:
              </strong>{' '}
              Draft address state in{' '}
              <code className={codeClass}>localStorage</code> (
              <code className={codeClass}>digiroute_address_draft</code>,
              strictly omitting raw passcodes), offline drafts and staged camera
              blobs in <code className={codeClass}>IndexedDB</code> (
              <code className={codeClass}>DigiRouteDB</code>), transient toast
              messages in <code className={codeClass}>sessionStorage</code>, and
              static shell assets in the PWA Service Worker cache (
              <code className={codeClass}>digiroute-pwa-v1</code>, bypassing{' '}
              <code className={codeClass}>/api/</code>). Authentication uses
              strictly functional <code className={codeClass}>HttpOnly</code>{' '}
              JWT cookies (<code className={codeClass}>digiroute_session</code>{' '}
              for 30 days and{' '}
              <code className={codeClass}>digiroute_admin_token</code> for 24
              hours) with zero behavioral analytics or ad cookies. Visitor GPS
              from <code className={codeClass}>getCurrentPosition</code> on{' '}
              <code className={codeClass}>/a/[slug]</code> and{' '}
              <code className={codeClass}>watchPosition</code> on{' '}
              <code className={codeClass}>/sos</code> is processed in-session in
              your browser and is not saved to DigiRoute servers as tracking
              history.
            </li>
          </ul>
        </section>

        {/* 2 */}
        <section className="space-y-3">
          <h2 className="text-foreground text-lg font-bold tracking-tight md:text-xl">
            <span className="text-primary">2.</span> How We Use It
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
            DigiRoute uses collected data strictly to operate doorstep
            addressing, navigation, account security, and moderation:
          </p>
          <ul className="text-muted-foreground marker:text-primary list-disc space-y-2 pl-5 text-sm leading-relaxed md:text-base">
            <li>
              Computing ~4m x 4m geographical cells via deterministic India Post
              DIGIPIN encoding and decoding.
            </li>
            <li>
              Rendering private shareable doorstep cards (
              <code className={codeClass}>/a/[slug]</code>) and printable QR
              badges with optional doorway photos, entrance pins, and landmark
              notes.
            </li>
            <li>
              Calculating visitor distance, estimated arrival time, and route
              lines in-browser on <code className={codeClass}>/a/[slug]</code>.
            </li>
            <li>
              Enforcing optional passcodes, link expiration timestamps, and
              deactivation rules (displaying{' '}
              <code className={codeClass}>Address is not available</code> when
              unavailable).
            </li>
            <li>
              Computing local GPS coordinates and DIGIPINs in-browser on{' '}
              <code className={codeClass}>/sos</code> to assist user-initiated{' '}
              <code className={codeClass}>tel:112</code> calls and pre-filled{' '}
              <code className={codeClass}>sms:112</code> messages (DigiRoute
              does not perform automatic emergency server dispatch; in-app
              nearby helper alerts and responder or viewer tracking previews run
              as client-side simulations).
            </li>
            <li>
              Authenticating user and administrator sessions, logging consent
              changes, and reviewing abuse or takedown submissions in{' '}
              <code className={codeClass}>/admin</code>.
            </li>
          </ul>
          <p className="text-foreground text-sm leading-relaxed font-medium md:text-base">
            We do not sell, rent, or monetize personal data, run third-party
            advertising networks, or list private address cards in search
            engines or public directories without the share link.
          </p>
        </section>

        {/* 3 */}
        <section className="space-y-3">
          <h2 className="text-foreground text-lg font-bold tracking-tight md:text-xl">
            <span className="text-primary">3.</span> Client-Side EXIF Stripping
            &amp; Camera Capture
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
            Adding a Visual Lock doorway photo is optional and can be skipped
            during micro-address creation. When you choose to capture or retake
            a doorway photo in the creation wizard or dashboard edit modal,
            DigiRoute requests access only to the live hardware browser camera
            (defaulting to the rear camera{' '}
            <code className={codeClass}>
              facingMode: &apos;environment&apos;
            </code>{' '}
            with a Flip Camera toggle to the front{' '}
            <code className={codeClass}>&apos;user&apos;</code> camera) and does
            not provide a gallery or file-system picker to creators. Hardware
            media stream tracks are stopped immediately upon frame capture.
            (Administrators retain an image-replacement upload tool in the admin
            portal solely for moderation or broken-media repair.)
          </p>
          <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
            Before any doorway image leaves your browser, an offscreen HTML5
            Canvas scales the frame to a maximum dimension of{' '}
            <code className={codeClass}>1280px</code> at{' '}
            <code className={codeClass}>0.75</code> quality in{' '}
            <code className={codeClass}>WebP</code> format (falling back to{' '}
            <code className={codeClass}>JPEG</code> only if your browser does
            not support WebP Canvas encoding). Redrawing the video frame onto
            Canvas strips EXIF headers, camera make/model, hardware serial
            metadata, and embedded GPS tags before upload.
          </p>
        </section>

        {/* 4 */}
        <section className="space-y-3">
          <h2 className="text-foreground text-lg font-bold tracking-tight md:text-xl">
            <span className="text-primary">4.</span> Third-Party Sharing &amp;
            Infrastructure Providers
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
            DigiRoute does not share personal records with advertisers or data
            brokers. External services are invoked only for the infrastructure,
            media, mapping, and user-initiated navigation features below:
          </p>
          <ul className="text-muted-foreground marker:text-primary list-disc space-y-2 pl-5 text-sm leading-relaxed md:text-base">
            <li>
              <strong className="text-foreground font-semibold">
                Cloudinary:
              </strong>{' '}
              Receives direct browser image uploads (
              <code className={codeClass}>api.cloudinary.com</code>) and serves
              doorway Visual Lock imagery over CDN (
              <code className={codeClass}>res.cloudinary.com</code>), as well as
              administrator media cleanup requests.
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Mappls (MapmyIndia):
              </strong>{' '}
              Provides the interactive web map SDK and direction routing plugin
              (<code className={codeClass}>sdk.mappls.com</code>) for pin
              placement, <code className={codeClass}>/a/[slug]</code> directions
              and ETA calculation (receiving visitor origin and destination
              coordinates in-browser), and responder map rendering, plus external{' '}
              <code className={codeClass}>www.mappls.com</code> links opened
              only when tapped by the user.
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Google Maps:
              </strong>{' '}
              External turn-by-turn navigation URLs (
              <code className={codeClass}>www.google.com/maps</code>) receive
              destination coordinates only when a visitor or responder
              explicitly taps a Google Maps navigation button.
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Neon PostgreSQL &amp; Cloud Hosting:
              </strong>{' '}
              Primary PostgreSQL database and web application hosting
              infrastructure storing accounts, addresses, consent logs, and
              contact submissions, paired with local server JSON fallback
              mirrors (<code className={codeClass}>src/data/*.json</code>) for
              offline/development continuity.
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                GitHub Releases:
              </strong>{' '}
              External download destination opened only when a user explicitly
              taps the optional native Android APK download link on{' '}
              <Link href="/download-app" className={linkClass}>
                /download-app
              </Link>{' '}
              or install prompts.
            </li>
          </ul>
        </section>

        {/* 5 */}
        <section className="space-y-3">
          <h2 className="text-foreground text-lg font-bold tracking-tight md:text-xl">
            <span className="text-primary">5.</span> URL Cloaking, Passcode
            Protection, Expiry &amp; Indexing
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
            Saved micro-addresses are issued a random NanoID share slug (
            <code className={codeClass}>dg-...</code> under{' '}
            <code className={codeClass}>/a/[slug]</code>) so shared URLs do not
            expose raw coordinates in the path. As a fallback utility, if a
            visitor manually enters a valid 10-character DIGIPIN into{' '}
            <code className={codeClass}>/a/[slug]</code>, the page decodes that
            DIGIPIN mathematically in-browser.
          </p>
          <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
            When a micro-address is protected by an optional{' '}
            <code className={codeClass}>scrypt</code>-hashed passcode,
            unauthenticated responses withhold{' '}
            <code className={codeClass}>entranceLat</code>,{' '}
            <code className={codeClass}>entranceLng</code>, floor, flat,
            landmark, routing notes, and{' '}
            <code className={codeClass}>doorwayPhotoUrl</code> until the
            passcode is verified, while returning the slug, DIGIPIN, base pin
            coordinates (<code className={codeClass}>baseLat</code>/
            <code className={codeClass}>baseLng</code>), label, and lock/expiry
            metadata needed to render the unlock prompt.
          </p>
          <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
            Guest-created links default to a{' '}
            <code className={codeClass}>30m</code> (30-minute) expiration, while
            signed-in users may choose <code className={codeClass}>30m</code>,{' '}
            <code className={codeClass}>1h</code>,{' '}
            <code className={codeClass}>12h</code>,{' '}
            <code className={codeClass}>24h</code>,{' '}
            <code className={codeClass}>7d</code>, a custom date in edit view,
            or permanent (<code className={codeClass}>never</code>). Once{' '}
            <code className={codeClass}>expiresAt</code> passes or an
            administrator sets <code className={codeClass}>isActive</code> to
            false, public endpoints return HTTP{' '}
            <code className={codeClass}>404</code> with{' '}
            <code className={codeClass}>Address is not available</code> without
            disclosing why.
          </p>
          <ul className="text-muted-foreground marker:text-primary list-disc space-y-2 pl-5 text-sm leading-relaxed md:text-base">
            <li>
              <strong className="text-foreground font-semibold">
                Crawl &amp; No-Index Boundaries:
              </strong>{' '}
              <code className={codeClass}>/robots.txt</code> disallows{' '}
              <code className={codeClass}>/admin/</code>,{' '}
              <code className={codeClass}>/dashboard/</code>,{' '}
              <code className={codeClass}>/api/</code>,{' '}
              <code className={codeClass}>/a/</code>,{' '}
              <code className={codeClass}>/login</code>,{' '}
              <code className={codeClass}>/register</code>, and{' '}
              <code className={codeClass}>/track/</code>. Layout metadata also
              sets{' '}
              <code className={codeClass}>
                robots: &#123; index: false, follow: false &#125;
              </code>{' '}
              on <code className={codeClass}>/a/*</code>,{' '}
              <code className={codeClass}>/dashboard/*</code>,{' '}
              <code className={codeClass}>/login</code>,{' '}
              <code className={codeClass}>/register</code>,{' '}
              <code className={codeClass}>/admin/*</code>,{' '}
              <code className={codeClass}>/track/*</code>, and{' '}
              <code className={codeClass}>/sos/respond/*</code>.
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Canonical Sitemap:
              </strong>{' '}
              Only static public pages and tools (
              <code className={codeClass}>/</code>,{' '}
              <code className={codeClass}>/download-app</code>,{' '}
              <code className={codeClass}>/create</code>,{' '}
              <code className={codeClass}>/scan</code>,{' '}
              <code className={codeClass}>/sos</code>,{' '}
              <code className={codeClass}>/report</code>,{' '}
              <code className={codeClass}>/privacy</code>,{' '}
              <code className={codeClass}>/terms</code>, and{' '}
              <code className={codeClass}>/contact</code>) are listed in{' '}
              <code className={codeClass}>/sitemap.xml</code>.
            </li>
          </ul>
        </section>

        {/* 6 */}
        <section className="space-y-3">
          <h2 className="text-foreground text-lg font-bold tracking-tight md:text-xl">
            <span className="text-primary">6.</span> Retention, Deletion &amp;
            Your Controls
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
            You control how long your micro-addresses remain accessible and what
            details are attached:
          </p>
          <ul className="text-muted-foreground marker:text-primary list-disc space-y-2 pl-5 text-sm leading-relaxed md:text-base">
            <li>
              <strong className="text-foreground font-semibold">
                Expiry &amp; Passcodes:
              </strong>{' '}
              Choose short-lived links (<code className={codeClass}>30m</code>{' '}
              to <code className={codeClass}>7d</code>, or a custom date in edit
              view) or permanent links, and optionally lock entrance details
              behind a passcode during creation.
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Editing &amp; Deleting Saved Addresses:
              </strong>{' '}
              Update label, floor, flat, landmark, routing notes, doorway photo,
              or expiry in{' '}
              <Link href="/dashboard" className={linkClass}>
                Dashboard
              </Link>
              . Deleting an address (single or bulk) immediately removes the
              record and stored photo reference from PostgreSQL, server memory
              cache, and server JSON fallback mirrors. Note transparently that
              user-initiated address deletion does not automatically purge the
              underlying asset file from Cloudinary; Cloudinary asset cleanup is
              performed when an administrator deletes an address or photo, runs{' '}
              <code className={codeClass}>/admin/images/trash</code> orphan
              reconciliation, or processes a takedown request.
            </li>
            <li>
              <strong className="text-foreground font-semibold">
                Consent Revocation &amp; Local Cache Controls:
              </strong>{' '}
              Review or revoke terms consent (<code className={codeClass}>v1.0</code>)
              at any time in{' '}
              <Link href="/dashboard/settings" className={linkClass}>
                Dashboard &gt; Settings
              </Link>{' '}
              without losing saved addresses, clear local browser storage and
              Service Worker caches in Settings (or reset wizard drafts and{' '}
              <code className={codeClass}>IndexedDB</code> camera blobs via
              Start Over), and revoke camera or location permissions anytime in
              your browser settings.
            </li>
          </ul>
        </section>

        {/* 7 */}
        <section className="border-border space-y-3 border-t pt-8">
          <h2 className="text-foreground text-lg font-bold tracking-tight md:text-xl">
            <span className="text-primary">7.</span> Inquiries &amp; Doorway
            Photo Takedown
          </h2>
          <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
            DigiRoute does not use email support mailboxes. All privacy
            inquiries, account or media deletion requests, and doorway photo
            takedown notices must be submitted directly through our{' '}
            <Link href="/contact" className={linkClass}>
              Contact Form
            </Link>
            .
          </p>
          <div className="bg-card border-accent/40 rounded border p-4 md:p-5">
            <div className="text-accent mb-1.5 text-xs font-semibold tracking-wider uppercase">
              Doorway Photo Takedown Review
            </div>
            <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
              If an unauthorized doorway photo of your property was published
              without consent, select the &quot;Doorway Photo Takedown&quot;
              category on the{' '}
              <Link href="/contact" className={linkClass}>
                Contact Form
              </Link>{' '}
              and include the address slug or URL. Submissions are logged as
              contact records for administrator review, and verified entries are
              removed from DigiRoute&apos;s database and Cloudinary media
              storage using administrative removal tools.
            </p>
          </div>
        </section>
      </div>

      {/* Closing CTA */}
      <section className="bg-card border-border space-y-4 rounded border p-6 text-center">
        <div className="bg-primary/10 text-primary mx-auto flex h-10 w-10 items-center justify-center rounded-full">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="mx-auto max-w-md space-y-1">
          <h3 className="text-foreground text-lg font-bold tracking-tight">
            Questions about your data?
          </h3>
          <p className="text-muted-foreground text-xs leading-relaxed md:text-sm">
            Privacy inquiries and deletion requests are handled through our
            secure contact form.
          </p>
        </div>
        <div className="pt-1">
          <Link
            href="/contact"
            className="pressable bg-accent text-accent-foreground inline-flex items-center justify-center gap-2 rounded px-6 py-3 text-sm font-semibold shadow-sm transition-transform duration-75 ease-out active:scale-[0.98]"
          >
            <span>Contact the team</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
