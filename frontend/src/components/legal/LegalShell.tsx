'use client';

import {
  LEGAL_TABS,
  normalizeLegalPath,
  resolveLegalMeta,
} from '@/lib/legal/routes';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function LegalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const activePath = normalizeLegalPath(pathname);
  const meta = resolveLegalMeta(pathname);

  return (
    <div className="space-y-8 py-2 md:space-y-10 md:py-4">
      <header className="border-border space-y-5 border-b pb-6 md:pb-8">
        <div>
          <Link
            href="/"
            className="pressable text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex items-center gap-2 rounded-sm text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none md:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
        </div>

        <div className="space-y-3">
          <div className="bg-primary/5 border-primary/20 text-primary inline-flex items-center rounded border px-2.5 py-1 text-xs font-semibold tracking-wider uppercase">
            DigiRoute Legal &amp; Privacy
          </div>

          <h1 className="text-foreground text-2xl leading-tight font-bold tracking-tight md:text-4xl">
            {meta.title}
          </h1>

          <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
            {meta.subtitle}
          </p>

          <p className="text-muted-foreground text-xs md:text-sm">
            Last updated:{' '}
            <time
              dateTime={meta.lastUpdatedIso}
              className="text-foreground font-semibold"
            >
              {meta.lastUpdated}
            </time>
            . {meta.effectiveNote}
          </p>
        </div>

        <nav
          aria-label="Legal documents"
          className="bg-muted/60 border-border inline-flex max-w-full flex-wrap items-center gap-2 rounded border p-1"
        >
          {LEGAL_TABS.map((tab) => {
            const isActive = activePath === tab.href;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={isActive ? 'page' : undefined}
                className={`pressable focus-visible:ring-ring focus-visible:ring-offset-background rounded-sm px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none sm:text-sm ${isActive
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground hover:bg-background/70'
                  }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      </header>

      {children}
    </div>
  );
}
