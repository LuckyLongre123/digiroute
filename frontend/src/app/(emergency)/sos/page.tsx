'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  PhoneCall,
  Copy,
  Check,
  X,
  ShieldAlert,
  Navigation,
  MessageSquare,
  Radio,
  ExternalLink,
  Users,
  RefreshCw,
} from 'lucide-react';
import { resolveSosBeaconFromCoords } from '@/lib/sos/geolocation';

type SosGpsStatus = 'locating' | 'ready' | 'out_of_bounds' | 'error';

interface SosBeaconState {
  digipin: string | null;
  coordinates: string | null;
  accuracy: string | null;
  lat: number | null;
  lng: number | null;
}

const EMPTY_BEACON: SosBeaconState = {
  digipin: null,
  coordinates: null,
  accuracy: null,
  lat: null,
  lng: null,
};

/**
 * /sos: Emergency Dispatch Mode (ROUTE-05)
 *
 * Full-screen crimson canvas designed for extreme panic / high sunlight outdoor conditions:
 * 1. Immediate 112 Emergency Dialer (72px amber thumb-zone CTA, always enabled).
 * 2. Real-time watchPosition GPS beacon with dynamic precision & @/lib/digipin encoding.
 * 3. Direct SMS Location Intent (sms:112) & Community SOS Broadcast gated on real in-bounds GPS fix.
 * 4. Strict Anti-Slop: Geist sans-serif, title-case labels, zero em-dashes.
 */
export default function SosPage() {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [broadcastState, setBroadcastState] = useState<
    'idle' | 'broadcasting' | 'sent'
  >('idle');
  const [helpersCount, setHelpersCount] = useState(4);

  const [gpsStatus, setGpsStatus] = useState<SosGpsStatus>('locating');
  const [beacon, setBeacon] = useState<SosBeaconState>(EMPTY_BEACON);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  // Track whether a valid in-bounds GPS fix is already locked so transient watch timeouts do not wipe it
  const hasReadyFixRef = useRef(false);

  // Admin easter egg: 7 clicks within 3 seconds on the Copy button
  const copyClickCountRef = useRef(0);
  const copyClickTimestampRef = useRef(0);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      hasReadyFixRef.current = false;
      setGpsStatus('error');
      setBeacon(EMPTY_BEACON);
      setGpsError('Geolocation is not supported by this browser or device.');
      return;
    }

    let isActive = true;

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        if (!isActive) return;

        const resolved = resolveSosBeaconFromCoords(
          position.coords.latitude,
          position.coords.longitude,
          position.coords.accuracy
        );

        if (resolved.status === 'ready') {
          hasReadyFixRef.current = true;
          setGpsStatus('ready');
          setGpsError(null);
          setBeacon({
            digipin: resolved.digipin,
            coordinates: resolved.formattedCoords,
            accuracy: resolved.accuracyText,
            lat: resolved.lat,
            lng: resolved.lng,
          });
          return;
        }

        if (resolved.status === 'out_of_bounds') {
          hasReadyFixRef.current = false;
          setGpsStatus('out_of_bounds');
          setGpsError(null);
          setBeacon({
            digipin: null,
            coordinates: resolved.formattedCoords,
            accuracy: resolved.accuracyText,
            lat: resolved.lat,
            lng: resolved.lng,
          });
          return;
        }

        if (!hasReadyFixRef.current) {
          setGpsStatus('error');
          setBeacon(EMPTY_BEACON);
          setGpsError('Invalid GPS reading received. Please retry.');
        }
      },
      (error) => {
        if (!isActive) return;

        if (error.code === error.PERMISSION_DENIED) {
          hasReadyFixRef.current = false;
          setGpsStatus('error');
          setBeacon(EMPTY_BEACON);
          setGpsError(
            'Location permission denied. Enable GPS access in browser settings and retry.'
          );
          return;
        }

        // Preserve any previously acquired real fix if a subsequent watch tick times out
        if (hasReadyFixRef.current) {
          return;
        }

        setGpsStatus('error');
        setBeacon(EMPTY_BEACON);
        if (error.code === error.TIMEOUT) {
          setGpsError(
            'GPS signal timed out. Move toward open sky and tap Retry GPS.'
          );
        } else {
          setGpsError(
            'Unable to acquire device GPS coordinates. Check location services and retry.'
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );

    return () => {
      isActive = false;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [retryNonce]);

  const handleRetryGps = () => {
    hasReadyFixRef.current = false;
    setGpsStatus('locating');
    setGpsError(null);
    setBeacon(EMPTY_BEACON);
    setRetryNonce((prev) => prev + 1);
  };

  const hasValidBeacon =
    gpsStatus === 'ready' &&
    Boolean(beacon.digipin) &&
    beacon.lat !== null &&
    beacon.lng !== null;

  const beaconSmsText = hasValidBeacon
    ? `EMERGENCY SOS: Location at DIGIPIN ${beacon.digipin} (${beacon.coordinates}, accuracy ${beacon.accuracy}). Need immediate assistance!`
    : '';

  const handleCopyBeacon = async () => {
    if (!hasValidBeacon || !beaconSmsText) return;

    // Easter egg: 7 clicks within 3 seconds -> /admin/login
    const now = Date.now();
    if (now - copyClickTimestampRef.current > 3000) {
      copyClickCountRef.current = 0;
    }
    if (copyClickTimestampRef.current === 0) {
      copyClickTimestampRef.current = now;
    }
    copyClickCountRef.current += 1;

    if (copyClickCountRef.current >= 7) {
      copyClickCountRef.current = 0;
      copyClickTimestampRef.current = 0;
      router.push('/admin/login');
      return;
    }

    try {
      await navigator.clipboard.writeText(beaconSmsText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Simulate Community SOS broadcast over 100m radius
  const handleCommunityBroadcast = () => {
    if (!hasValidBeacon || broadcastState !== 'idle') return;
    setBroadcastState('broadcasting');

    setTimeout(() => {
      setBroadcastState('sent');
      setHelpersCount(Math.floor(Math.random() * 3) + 3); // 3 to 5 nearby helpers
    }, 1200);
  };

  return (
    <div
      className="flex min-h-[100dvh] w-full flex-col items-center justify-between py-6 font-sans select-none"
      style={{
        backgroundColor: 'var(--sos-bg, #B91C1C)',
        color: 'var(--sos-text, #FFFFFF)',
      }}
    >
      <div className="flex w-full max-w-sm flex-1 flex-col justify-between space-y-6 px-4">
        {/* ─── 1. TOP BAR: EMERGENCY BEACON INDICATOR & EXIT ───────────────── */}
        <div className="flex shrink-0 items-center justify-between border-b border-red-500/40 pb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 animate-pulse text-amber-300" />
            <span className="font-mono text-xs font-bold tracking-widest text-amber-300 uppercase">
              Live Emergency Beacon
            </span>
          </div>
          <Link
            href="/"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] bg-black/20 text-white transition-colors hover:bg-black/40"
            aria-label="Exit SOS"
          >
            <X className="h-5 w-5" />
          </Link>
        </div>

        {/* ─── 2. CENTER ZONE: BEACON DATA & SMS INTENT ────────────────────── */}
        <div className="my-auto space-y-4 py-2">
          <div>
            <h1 className="mb-1 font-sans text-2xl font-bold tracking-tight text-white">
              EMERGENCY DISPATCH: 112
            </h1>
            <p className="font-sans text-sm leading-relaxed text-red-100/90">
              Share your exact location with responders.
            </p>
          </div>

          {/* Exact Micro-Address Beacon Card */}
          <div className="space-y-2 rounded-[4px] border border-white/20 bg-black/30 p-4 text-center shadow-md">
            <div className="font-sans text-[11px] font-medium tracking-wider text-red-200 uppercase">
              Your exact micro-address
            </div>

            {gpsStatus === 'locating' && (
              <div className="space-y-2 py-1" role="status" aria-live="polite">
                <div className="animate-pulse font-mono text-xl font-bold tracking-wider text-amber-300">
                  Locating GPS signal...
                </div>
                <div className="flex items-center justify-center gap-2 font-mono text-xs text-red-100">
                  <Navigation className="h-3.5 w-3.5 shrink-0 animate-pulse text-amber-300" />
                  <span>Acquiring real-time device coordinates...</span>
                </div>
              </div>
            )}

            {gpsStatus === 'error' && (
              <div className="space-y-2.5 py-1" role="alert">
                <div className="font-mono text-lg font-bold tracking-wide text-amber-300">
                  GPS Signal Unavailable
                </div>
                <p className="font-sans text-xs leading-relaxed text-red-100">
                  {gpsError || 'Unable to read device GPS coordinates.'}
                </p>
                <button
                  type="button"
                  id="retry-gps-btn"
                  onClick={handleRetryGps}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border border-amber-300/50 bg-black/40 px-3 py-1.5 font-sans text-xs font-semibold text-amber-300 transition-colors hover:bg-black/60 active:scale-[0.98]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Retry GPS</span>
                </button>
              </div>
            )}

            {gpsStatus === 'out_of_bounds' && (
              <div className="space-y-2 py-0.5" role="status" aria-live="polite">
                <div className="font-mono text-base font-bold tracking-wide text-amber-300">
                  Outside India (DIGIPIN unavailable)
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs text-red-100">
                  <Navigation className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>{beacon.coordinates}</span>
                  <span>•</span>
                  <span>{beacon.accuracy}</span>
                </div>
                <button
                  type="button"
                  id="retry-gps-btn"
                  onClick={handleRetryGps}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border border-white/25 bg-white/10 px-2.5 py-1 font-sans text-[11px] font-semibold text-white transition-colors hover:bg-white/20 active:scale-[0.98]"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Retry GPS</span>
                </button>
              </div>
            )}

            {gpsStatus === 'ready' && beacon.digipin && (
              <>
                <div className="font-mono text-3xl font-bold tracking-wider text-amber-300">
                  {beacon.digipin}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs text-red-100">
                  <Navigation className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span>{beacon.coordinates}</span>
                  <span>•</span>
                  <span>{beacon.accuracy}</span>
                </div>
              </>
            )}
          </div>

          {/* Direct SMS Intent & Copy Dual Action */}
          <div className="flex items-center gap-2 pt-1 font-sans">
            {hasValidBeacon ? (
              <a
                href={`sms:112?body=${encodeURIComponent(beaconSmsText)}`}
                id="sms-location-btn"
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-white/25 bg-white/15 px-3 py-3 font-sans text-xs font-semibold text-white shadow-xs transition-all hover:bg-white/25 active:scale-[0.98] sm:text-sm"
              >
                <MessageSquare className="h-4 w-4 shrink-0 text-amber-300" />
                <span>SMS Location to 112</span>
              </a>
            ) : (
              <button
                type="button"
                id="sms-location-btn"
                disabled
                aria-disabled="true"
                className="flex flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-[4px] border border-white/20 bg-white/10 px-3 py-3 font-sans text-xs font-semibold text-white/70 opacity-50 shadow-xs sm:text-sm"
              >
                <MessageSquare className="h-4 w-4 shrink-0 text-amber-300/70" />
                <span>SMS Location to 112</span>
              </button>
            )}
            <button
              onClick={handleCopyBeacon}
              type="button"
              id="copy-beacon-btn"
              disabled={!hasValidBeacon}
              aria-disabled={!hasValidBeacon}
              className={`shrink-0 rounded-[4px] border p-3 text-white shadow-xs transition-all ${
                hasValidBeacon
                  ? 'cursor-pointer border-white/25 bg-white/15 hover:bg-white/25 active:scale-[0.98]'
                  : 'cursor-not-allowed border-white/20 bg-white/10 opacity-50'
              }`}
              title={
                hasValidBeacon
                  ? 'Copy location text'
                  : 'Waiting for real GPS DIGIPIN fix'
              }
              aria-label="Copy location text"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-300" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* ─── 3. BOTTOM THUMB ZONE: 72PX DIAL 112 CTA & COMMUNITY BROADCAST ── */}
        <div className="shrink-0 space-y-3 border-t border-red-500/40 pt-3 font-sans">
          {/* 72px Primary Amber Call 112 CTA */}
          <a
            href="tel:112"
            id="dial-112-btn"
            className="flex h-[72px] w-full cursor-pointer items-center justify-center gap-3 rounded-[4px] font-sans text-xl font-bold tracking-wide shadow-lg transition-transform hover:opacity-95 active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--sos-dial-btn, #FBBF24)',
              color: 'var(--sos-dial-text, #0F172A)',
            }}
          >
            <PhoneCall className="h-7 w-7 fill-current" />
            <span>DIAL 112 NOW</span>
          </a>

          {/* Community SOS Broadcast Button (100m Radius Feature) */}
          {broadcastState === 'idle' && (
            <button
              type="button"
              id="alert-nearby-helpers-btn"
              onClick={handleCommunityBroadcast}
              disabled={!hasValidBeacon}
              aria-disabled={!hasValidBeacon}
              className={`flex w-full items-center justify-center gap-2 rounded-[4px] border px-4 py-3 font-sans text-xs font-bold shadow-md transition-all sm:text-sm ${
                hasValidBeacon
                  ? 'cursor-pointer border-amber-300/40 bg-black/40 text-amber-300 hover:bg-black/60 active:scale-[0.98]'
                  : 'cursor-not-allowed border-amber-300/20 bg-black/30 text-amber-300/60 opacity-50'
              }`}
            >
              <Radio
                className={`h-4 w-4 text-amber-300 ${hasValidBeacon ? 'animate-pulse' : 'opacity-60'}`}
              />
              <span>Alert Nearby Helpers (100m)</span>
            </button>
          )}

          {broadcastState === 'broadcasting' && (
            <div className="flex w-full items-center justify-center gap-2 rounded-[4px] border border-amber-300/40 bg-black/50 px-4 py-3 font-sans text-xs font-semibold text-amber-200 sm:text-sm">
              <span className="h-3 w-3 animate-ping rounded-full bg-amber-400" />
              <span>Broadcasting distress signal...</span>
            </div>
          )}

          {broadcastState === 'sent' && hasValidBeacon && beacon.digipin && (
            <div className="animate-in fade-in space-y-2 rounded-[4px] border border-emerald-400/40 bg-black/40 p-2.5 text-center font-sans duration-200">
              <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-300">
                <Users className="h-4 w-4 text-emerald-400" />
                <span>
                  Alert broadcast to {helpersCount} nearby helpers within 100m
                </span>
              </div>
              <Link
                href={`/sos/respond/${beacon.digipin}`}
                className="inline-flex items-center gap-1 font-sans text-[11px] font-semibold text-amber-300 underline hover:text-amber-200"
              >
                <span>View Community Responder Map</span>
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          )}

          {/* Clean Sans-Serif Emergency Notice */}
          <p className="pt-1 text-center font-sans text-xs text-zinc-200">
            National Emergency Hotline (India)
          </p>
        </div>
      </div>
    </div>
  );
}
