import {
  decode,
  encode,
  formatDigipin,
  isValid,
  isWithinIndiaBounds,
} from '@/lib/digipin';

export type SosBeaconResolution =
  | {
      status: 'ready';
      digipin: string;
      formattedCoords: string;
      accuracyText: string;
      lat: number;
      lng: number;
      accuracyMeters: number;
    }
  | {
      status: 'out_of_bounds';
      digipin: null;
      formattedCoords: string;
      accuracyText: string;
      lat: number;
      lng: number;
      accuracyMeters: number;
    }
  | {
      status: 'error';
      digipin: null;
      formattedCoords: null;
      accuracyText: null;
      lat: null;
      lng: null;
      accuracyMeters: null;
    };

export interface DecodedResponderCoordinates {
  valid: boolean;
  lat: number | null;
  lng: number | null;
  digipin: string;
}

export function normalizeAccuracyMeters(accuracyMeters: number): number | null {
  if (!Number.isFinite(accuracyMeters) || accuracyMeters < 0) {
    return null;
  }
  return Math.max(1, Math.round(accuracyMeters));
}

export function formatGpsAccuracy(accuracyMeters: number): string {
  const meters = normalizeAccuracyMeters(accuracyMeters);
  if (meters === null) {
    return '±0m (Unknown Precision)';
  }
  if (meters <= 25) {
    return `±${meters}m (High Precision)`;
  }
  if (meters <= 100) {
    return `±${meters}m (Moderate Precision)`;
  }
  return `±${meters}m (Low Precision)`;
}

export function formatCoordinates(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

export function resolveSosBeaconFromCoords(
  lat: number,
  lng: number,
  accuracyMeters: number
): SosBeaconResolution {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      status: 'error',
      digipin: null,
      formattedCoords: null,
      accuracyText: null,
      lat: null,
      lng: null,
      accuracyMeters: null,
    };
  }

  const formattedCoords = formatCoordinates(lat, lng);
  const normalizedAccuracy = normalizeAccuracyMeters(accuracyMeters) ?? 0;
  const accuracyText = formatGpsAccuracy(accuracyMeters);

  if (!isWithinIndiaBounds(lat, lng)) {
    return {
      status: 'out_of_bounds',
      digipin: null,
      formattedCoords,
      accuracyText,
      lat,
      lng,
      accuracyMeters: normalizedAccuracy,
    };
  }

  try {
    const digipin = encode(lat, lng, true);
    return {
      status: 'ready',
      digipin,
      formattedCoords,
      accuracyText,
      lat,
      lng,
      accuracyMeters: normalizedAccuracy,
    };
  } catch {
    return {
      status: 'out_of_bounds',
      digipin: null,
      formattedCoords,
      accuracyText,
      lat,
      lng,
      accuracyMeters: normalizedAccuracy,
    };
  }
}

export function decodeResponderCoordinates(
  rawId: string | undefined | null
): DecodedResponderCoordinates {
  const candidate = (rawId ?? '').trim().toUpperCase();
  if (!candidate || !isValid(candidate)) {
    return {
      valid: false,
      lat: null,
      lng: null,
      digipin: candidate,
    };
  }

  try {
    const decoded = decode(candidate);
    return {
      valid: true,
      lat: decoded.center.lat,
      lng: decoded.center.lng,
      digipin: formatDigipin(candidate),
    };
  } catch {
    return {
      valid: false,
      lat: null,
      lng: null,
      digipin: candidate,
    };
  }
}
