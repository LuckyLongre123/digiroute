import { describe, it, expect } from 'bun:test';
import { analyzeDigipinInput } from './validation';

describe('analyzeDigipinInput', () => {
  it('uppercases input, ignores hyphens, and parses a valid 10-char DIGIPIN', () => {
    const result = analyzeDigipinInput('39j-m99-p923');

    expect(result).toEqual({
      formatted: '39J-M99-P923',
      clean: '39JM99P923',
      cleanLength: 10,
      remaining: 0,
      rejectedChars: [],
    });
  });

  it('silently ignores whitespace and hyphens when computing formatted and remaining count', () => {
    const result = analyzeDigipinInput(' 39J - M99 ');

    expect(result).toEqual({
      formatted: '39J-M99',
      clean: '39JM99',
      cleanLength: 6,
      remaining: 4,
      rejectedChars: [],
    });
  });

  it('auto-strips disallowed characters outside DIGIPIN_CHARSET and returns deduplicated uppercase rejectedChars', () => {
    const result = analyzeDigipinInput('39a0i1oA0');

    expect(result).toEqual({
      formatted: '39',
      clean: '39',
      cleanLength: 2,
      remaining: 8,
      rejectedChars: ['A', '0', 'I', '1', 'O'],
    });
  });

  it('caps clean and formatted output at DIGIPIN_CODE_LENGTH (10) so remaining never goes negative', () => {
    const result = analyzeDigipinInput('39JM99P923CF');

    expect(result).toEqual({
      formatted: '39J-M99-P923',
      clean: '39JM99P923',
      cleanLength: 10,
      remaining: 0,
      rejectedChars: [],
    });
  });
});
