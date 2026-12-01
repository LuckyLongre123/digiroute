import { describe, it, expect } from 'bun:test';
import { encode } from '@/lib/digipin';
import {
  formatGpsAccuracy,
  formatCoordinates,
  resolveSosBeaconFromCoords,
  decodeResponderCoordinates,
} from './geolocation';

describe('SOS Geolocation Utilities', () => {
  it('formats GPS accuracy dynamically across High, Moderate, and Low precision tiers', () => {
    expect(formatGpsAccuracy(12)).toBe('±12m (High Precision)');
    expect(formatGpsAccuracy(25)).toBe('±25m (High Precision)');
    expect(formatGpsAccuracy(64)).toBe('±64m (Moderate Precision)');
    expect(formatGpsAccuracy(100)).toBe('±100m (Moderate Precision)');

    const lowPrecision = formatGpsAccuracy(180);
    expect(lowPrecision).toBe('±180m (Low Precision)');
    expect(lowPrecision).not.toContain('High Precision');

    expect(formatGpsAccuracy(0.4)).toBe('±1m (High Precision)');
    expect(formatGpsAccuracy(Number.NaN)).toBe('±0m (Unknown Precision)');
  });

  it('formats positive and negative latitude/longitude coordinates cleanly', () => {
    expect(formatCoordinates(12.9797, 77.5907)).toBe(
      '12.9797° N, 77.5907° E'
    );
    expect(formatCoordinates(-33.8688, 151.2093)).toBe(
      '33.8688° S, 151.2093° E'
    );
    expect(formatCoordinates(51.5074, -0.1278)).toBe(
      '51.5074° N, 0.1278° W'
    );
  });

  it('resolves valid in-India coordinates into a ready DIGIPIN beacon and marks out-of-bounds coordinates safely without throwing', () => {
    const inIndia = resolveSosBeaconFromCoords(12.9797, 77.5907, 14.2);
    expect(inIndia.status).toBe('ready');
    expect(inIndia.digipin).toBe(encode(12.9797, 77.5907, true));
    expect(inIndia.formattedCoords).toBe('12.9797° N, 77.5907° E');
    expect(inIndia.accuracyText).toBe('±14m (High Precision)');
    expect(inIndia.lat).toBe(12.9797);
    expect(inIndia.lng).toBe(77.5907);
    expect(inIndia.accuracyMeters).toBe(14);

    const outOfIndia = resolveSosBeaconFromCoords(51.5074, -0.1278, 165);
    expect(outOfIndia.status).toBe('out_of_bounds');
    expect(outOfIndia.digipin).toBeNull();
    expect(outOfIndia.formattedCoords).toBe('51.5074° N, 0.1278° W');
    expect(outOfIndia.accuracyText).toBe('±165m (Low Precision)');
    expect(outOfIndia.lat).toBe(51.5074);
    expect(outOfIndia.lng).toBe(-0.1278);
    expect(outOfIndia.accuracyMeters).toBe(165);
  });

  it('decodes valid responder DIGIPINs and rejects invalid strings without crashing', () => {
    const bengaluruCode = encode(12.9797, 77.5907, true);
    const decoded = decodeResponderCoordinates(bengaluruCode.toLowerCase());
    expect(decoded.valid).toBe(true);
    expect(decoded.digipin).toBe(bengaluruCode);
    expect(decoded.lat).not.toBeNull();
    expect(decoded.lng).not.toBeNull();
    expect(Math.abs((decoded.lat ?? 0) - 12.9797)).toBeLessThan(0.01);
    expect(Math.abs((decoded.lng ?? 0) - 77.5907)).toBeLessThan(0.01);

    const invalid = decodeResponderCoordinates('INVALID-CODE-99');
    expect(invalid).toEqual({
      valid: false,
      lat: null,
      lng: null,
      digipin: 'INVALID-CODE-99',
    });

    const empty = decodeResponderCoordinates(null);
    expect(empty).toEqual({
      valid: false,
      lat: null,
      lng: null,
      digipin: '',
    });
  });
});
