// Branded mobile-first public catalog launcher page (/catalogs) synced from Admin WhatsApp Message 3
import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen } from 'lucide-react';
import {
  DEFAULT_PRESTAIR_THIRD_LINK_BUTTONS,
  normalizeSafeHttpUrl,
  sanitizeWhatsAppLinkButtons,
  type WhatsAppLinkButton,
} from '../utils/leadLogic';

interface CatalogsPageProps {
  onNavigateHome: () => void;
}

const LOGO_SRC = '/src/assets/images/prestier_logo_emblem_1795501498338.jpg';
const FACTORY_BG_SRC =
  '/src/assets/images/stainless_steel_equipment_factory_1795544754673.jpg';

function getDisplayHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

export const CatalogsPage: React.FC<CatalogsPageProps> = ({ onNavigateHome }) => {
  const [title, setTitle] = useState('Prestair System LLP');
  const [subtitle, setSubtitle] = useState('Food Service Equipments');
  const [buttons, setButtons] = useState<WhatsAppLinkButton[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [usedFallback, setUsedFallback] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Prestair System LLP — Product Catalogs';
    return () => {
      document.title = prevTitle;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadCatalogs = async () => {
      try {
        const res = await fetch(`/api/public/catalogs?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as {
          title?: unknown;
          subtitle?: unknown;
          buttons?: unknown;
        };
        if (!active) return;
        if (typeof data.title === 'string' && data.title.trim()) {
          setTitle(data.title.trim());
        }
        if (typeof data.subtitle === 'string' && data.subtitle.trim()) {
          setSubtitle(data.subtitle.trim());
        }
        setButtons(sanitizeWhatsAppLinkButtons(data.buttons));
        setUsedFallback(false);
      } catch {
        if (!active) return;
        setButtons([...DEFAULT_PRESTAIR_THIRD_LINK_BUTTONS]);
        setUsedFallback(true);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void loadCatalogs();
    return () => {
      active = false;
    };
  }, []);

  const safeButtons = buttons
    .map((btn) => {
      const safeUrl = normalizeSafeHttpUrl(btn.url);
      if (!safeUrl || !btn.label.trim()) return null;
      return { ...btn, url: safeUrl };
    })
    .filter((item): item is WhatsAppLinkButton => item !== null);

  return (
    <div className="relative min-h-dvh flex flex-col bg-slate-900 text-slate-900 overflow-x-hidden">
      {/* Stainless Steel Facility Background with measured readability scrim */}
      <div className="fixed inset-0 -z-10 bg-slate-900">
        {!bgFailed ? (
          <img
            src={FACTORY_BG_SRC}
            alt="Prestair System LLP Food Service Equipment Facility"
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-slate-900 via-slate-800 to-sky-950" />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-b from-slate-950/65 via-slate-950/50 to-slate-950/75"
          aria-hidden="true"
        />
      </div>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-2xl mx-auto flex flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
        <section className="w-full rounded-2xl bg-white/95 backdrop-blur-md shadow-2xl border border-white/60 overflow-hidden">
          {/* Brand Header Block */}
          <div className="px-6 pt-7 pb-6 sm:px-9 sm:pt-9 sm:pb-7 border-b border-slate-200/90">
            <div className="flex items-center gap-4">
              {!logoFailed ? (
                <img
                  src={LOGO_SRC}
                  alt="Prestair System LLP Emblem"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-14 w-14 sm:h-16 sm:w-16 rounded-xl object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-xl bg-slate-900 flex items-center justify-center font-display font-bold text-white text-lg shrink-0">
                  PS
                </div>
              )}

              <div className="min-w-0">
                <p className="font-display text-xs sm:text-sm font-bold text-sky-800 underline decoration-amber-500 decoration-2 underline-offset-3 truncate">
                  {subtitle}
                </p>
                <p className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate pt-0.5">
                  {title}
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-1.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Digital Product Catalogs
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Tap any button below to open our interactive catalog directly.
              </p>
            </div>
          </div>

          {/* Big Touch-Friendly Real Catalog Buttons */}
          <div className="px-6 py-6 sm:px-9 sm:py-8 space-y-4">
            {isLoading ? (
              <div className="space-y-3" aria-label="Loading catalogs">
                {[0, 1, 2].map((skeletonIdx) => (
                  <div
                    key={skeletonIdx}
                    className="h-20 w-full rounded-xl bg-slate-100 animate-pulse"
                  />
                ))}
              </div>
            ) : safeButtons.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-5 py-10 text-center space-y-3">
                <BookOpen className="h-8 w-8 text-slate-400 mx-auto" />
                <p className="font-display text-base font-bold text-slate-900">
                  No catalogs published yet
                </p>
                <p className="text-sm text-slate-600 max-w-sm mx-auto">
                  Submit an inquiry below and our team will share the latest product catalogs directly on WhatsApp.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-3.5" data-testid="catalog-buttons-list">
                {safeButtons.map((btn, idx) => {
                  const host = getDisplayHost(btn.url);
                  const orderLabel = String(idx + 1).padStart(2, '0');
                  return (
                    <a
                      key={btn.id}
                      href={btn.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group w-full min-h-[72px] flex items-center justify-between gap-3 sm:gap-4 rounded-xl bg-slate-900 hover:bg-sky-900 active:scale-[0.99] text-white px-4 py-4 sm:px-5 sm:py-4 transition-all duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sky-500/50 focus-visible:ring-offset-2"
                    >
                      <div className="flex items-start gap-3 sm:gap-3.5 min-w-0">
                        <span className="font-mono text-xs sm:text-sm font-semibold text-sky-300 tabular-nums pt-0.5 shrink-0">
                          {orderLabel}
                        </span>
                        <div className="min-w-0">
                          <span className="block font-display text-base sm:text-lg font-bold leading-snug text-white [text-wrap:balance]">
                            {btn.label}
                          </span>
                          <span className="block text-xs sm:text-sm text-slate-300 pt-0.5 truncate">
                            Open catalog{host ? ` · ${host}` : ''}
                          </span>
                        </div>
                      </div>

                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 group-hover:bg-white/20 text-white shrink-0 transition-colors"
                        aria-hidden="true"
                      >
                        <ArrowUpRight className="h-5 w-5" />
                      </span>
                    </a>
                  );
                })}
              </div>
            )}

            {usedFallback && !isLoading && safeButtons.length > 0 && (
              <p className="text-xs text-slate-500 pt-1">
                Showing default Prestair catalogs while reconnecting to the live list.
              </p>
            )}
          </div>

          {/* Footer Action Row */}
          <div className="px-6 py-5 sm:px-9 bg-slate-50/90 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-sm text-slate-600">
              Need pricing or a custom kitchen quote?
            </p>
            <button
              type="button"
              onClick={onNavigateHome}
              className="min-h-11 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold px-4 py-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Submit an Inquiry</span>
            </button>
          </div>
        </section>

        <p className="mt-5 text-center text-xs text-slate-200/90">
          {title} · {subtitle}
        </p>
      </main>
    </div>
  );
};
