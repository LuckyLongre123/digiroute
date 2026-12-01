import {
  DIGIPIN_CHARSET,
  DIGIPIN_CODE_LENGTH,
  cleanDigipin,
  formatDigipin,
} from './engine';

const digits = DIGIPIN_CHARSET.split('').filter((ch) => /[0-9]/.test(ch));
const letters = DIGIPIN_CHARSET.split('')
  .filter((ch) => /[A-Z]/.test(ch))
  .sort();

export const DIGIPIN_ALLOWED_DIGITS =
  digits.length > 1
    ? `${digits[0]}–${digits[digits.length - 1]}`
    : digits.join(', ');

export const DIGIPIN_ALLOWED_LETTERS = letters.join(', ');

export interface DigipinInputAnalysis {
  formatted: string;
  clean: string;
  cleanLength: number;
  remaining: number;
  rejectedChars: string[];
}

const ALLOWED_CHAR_SET = new Set(DIGIPIN_CHARSET.split(''));

/**
 * Analyze raw DIGIPIN input from typing or pasting.
 * Auto-uppercases, silently ignores hyphens and whitespace, strips disallowed characters
 * outside DIGIPIN_CHARSET, caps at DIGIPIN_CODE_LENGTH, and reports deduplicated rejected chars.
 */
export function analyzeDigipinInput(rawInput: string): DigipinInputAnalysis {
  const upper = (rawInput || '').toUpperCase();
  const rejectedSet = new Set<string>();

  for (const ch of upper) {
    if (ch === '-' || /\s/.test(ch)) continue;
    if (!ALLOWED_CHAR_SET.has(ch)) {
      rejectedSet.add(ch);
    }
  }

  const cappedClean = cleanDigipin(upper).slice(0, DIGIPIN_CODE_LENGTH);
  const formatted = formatDigipin(cappedClean);
  const cleanLength = cappedClean.length;
  const remaining = Math.max(0, DIGIPIN_CODE_LENGTH - cleanLength);

  return {
    formatted,
    clean: cappedClean,
    cleanLength,
    remaining,
    rejectedChars: Array.from(rejectedSet),
  };
}
