import { describe, expect, it } from 'vitest';
import {
  formatNumericText,
  isBlankNumericText,
  normaliseNumericText,
  numericInputIssue,
  parseNumericText,
  readNumericInput,
  sanitiseNumericText,
  toAsciiDigits,
} from './numericInput';

const DENSITY = {
  field: 'density',
  label: 'Density',
  labelAr: 'الكثافة',
  unit: 'kg/m³',
};

describe('digits from an Arabic keyboard', () => {
  it('turns Arabic-Indic digits into ASCII', () => {
    expect(toAsciiDigits('٠١٢٣٤٥٦٧٨٩')).toBe('0123456789');
    expect(toAsciiDigits('۴۰')).toBe('40');
  });

  it('reads a number typed entirely in Arabic', () => {
    expect(parseNumericText('٤٠')).toBe(40);
    expect(parseNumericText('١٫٥')).toBe(1.5);
  });

  it('reads the Arabic decimal separator as a decimal point', () => {
    expect(normaliseNumericText('١٫٥')).toBe('1.5');
    expect(parseNumericText('2٫25')).toBe(2.25);
  });

  it('drops spaces and the Arabic thousands separator', () => {
    expect(parseNumericText('9 200')).toBe(9200);
    expect(parseNumericText('1٬234')).toBe(1234);
  });

  it('reads a comma as the decimal separator, so it cannot group thousands', () => {
    // He writes 1,5 for one and a half, so a comma is a decimal point here.
    // A pasted "9,200" therefore reads as 9.2; the Arabic thousands separator
    // (٬) and spaces are the grouping characters this app drops.
    expect(parseNumericText('9,200')).toBe(9.2);
  });
});

describe('what the text means', () => {
  it('treats an empty field as empty, not as zero', () => {
    expect(parseNumericText('')).toBeNull();
    expect(parseNumericText('   ')).toBeNull();
    expect(readNumericInput('', DENSITY)).toEqual({ kind: 'empty' });
  });

  it('treats a lone separator as empty', () => {
    for (const text of ['.', ',', '٫', '-', '-.', '..']) {
      expect(parseNumericText(text)).toBeNull();
      expect(readNumericInput(text, DENSITY)).toEqual({ kind: 'empty' });
      expect(isBlankNumericText(text)).toBe(true);
    }
  });

  it('reads a number with a dot or a comma decimal separator', () => {
    expect(parseNumericText('0.5')).toBe(0.5);
    expect(parseNumericText('1,5')).toBe(1.5);
    expect(parseNumericText('.5')).toBe(0.5);
    expect(parseNumericText('١٢٥')).toBe(125);
  });

  it('reads a trailing separator as the number before it', () => {
    expect(parseNumericText('5.')).toBe(5);
    expect(parseNumericText('5,')).toBe(5);
    expect(readNumericInput('5.', DENSITY)).toEqual({ kind: 'number', value: 5 });
  });

  it('reads zero as a number', () => {
    expect(parseNumericText('0')).toBe(0);
    expect(parseNumericText('٠')).toBe(0);
  });

  it('reads a negative number', () => {
    expect(parseNumericText('-3')).toBe(-3);
    expect(parseNumericText('−3')).toBe(-3);
  });
});

describe('what the field keeps while typing', () => {
  it('never keeps a separator that doubles up', () => {
    expect(sanitiseNumericText('1..5')).toBe('1.5');
    expect(sanitiseNumericText('5..')).toBe('5.');
    expect(sanitiseNumericText('.')).toBe('.');
    expect(sanitiseNumericText('12.34.56')).toBe('12.3456');
  });

  it('keeps Arabic digits out of the field, in ASCII', () => {
    expect(sanitiseNumericText('١٢٣')).toBe('123');
    expect(sanitiseNumericText('١٫٥')).toBe('1.5');
  });

  it('keeps only digits when the field is a count', () => {
    expect(sanitiseNumericText('1.5', { digitsOnly: true })).toBe('15');
    expect(sanitiseNumericText('١٢', { digitsOnly: true })).toBe('12');
    expect(sanitiseNumericText('9,200', { digitsOnly: true })).toBe('9200');
  });

  it('keeps a leading minus only when the field takes one', () => {
    expect(sanitiseNumericText('-5', { allowNegative: true })).toBe('-5');
    expect(sanitiseNumericText('-5')).toBe('5');
    expect(sanitiseNumericText('-', { allowNegative: true })).toBe('');
  });
});

describe('what the field displays', () => {
  it('shows nothing for a value that is not there', () => {
    expect(formatNumericText(null)).toBe('');
    expect(formatNumericText(undefined)).toBe('');
    expect(formatNumericText(Number.NaN)).toBe('');
  });

  it('writes plain ASCII digits with a dot, never the locale format', () => {
    expect(formatNumericText(40)).toBe('40');
    expect(formatNumericText(1.5)).toBe('1.5');
    expect(formatNumericText(0)).toBe('0');
    expect(formatNumericText(1250.25)).toBe('1250.25');
  });
});

describe('validation', () => {
  it('says nothing about an empty field or a lone separator', () => {
    expect(numericInputIssue('', DENSITY)).toBeNull();
    expect(numericInputIssue('.', DENSITY)).toBeNull();
    expect(numericInputIssue('٫', DENSITY)).toBeNull();
  });

  it('rejects zero where a positive number is needed', () => {
    const issue = numericInputIssue('0', DENSITY);
    expect(issue?.code).toBe('density_invalid');
    expect(issue?.message).toContain('greater than 0');
    expect(issue?.message).toContain('أكبر من صفر');
  });

  it('accepts a decimal in either separator', () => {
    expect(numericInputIssue('0.5', DENSITY)).toBeNull();
    expect(numericInputIssue('1,5', DENSITY)).toBeNull();
    expect(numericInputIssue('١٫٥', DENSITY)).toBeNull();
  });

  it('accepts a trailing separator as the number before it', () => {
    expect(numericInputIssue('5.', DENSITY)).toBeNull();
  });

  it('rejects a negative number where a positive one is needed', () => {
    expect(numericInputIssue('-2', DENSITY)?.code).toBe('density_invalid');
  });

  it('lets a zero through where the rule allows it', () => {
    const rule = { ...DENSITY, field: 'kerf', label: 'Saw kerf', labelAr: 'عرض المنشار', allowZero: true };
    expect(numericInputIssue('0', rule)).toBeNull();
    expect(numericInputIssue('-1', rule)).not.toBeNull();
  });

  it('rejects a value above the maximum', () => {
    const rule = { ...DENSITY, field: 'nco', label: 'NCO', labelAr: 'نسبة NCO', max: 100 };
    expect(numericInputIssue('120', rule)?.message).toContain('not be more than 100');
    expect(numericInputIssue('99', rule)).toBeNull();
  });

  it('rejects a fraction where a whole number is needed', () => {
    const rule = { ...DENSITY, field: 'pcs', label: 'Pieces', labelAr: 'العدد', integer: true };
    expect(numericInputIssue('1.5', rule)?.message).toContain('whole number');
    expect(numericInputIssue('2', rule)).toBeNull();
  });
});