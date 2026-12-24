/**
 * Reading a number a person typed, on any phone.
 *
 * Two jobs, both pure functions:
 *
 *  1. Normalise what the keypad produced. A phone set to Arabic types
 *     Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩), the Arabic decimal separator (٫) and the
 *     Arabic comma, and a paste can carry a thin or non-breaking space. None of
 *     those are characters Number() reads, which is why a field that only
 *     handled ASCII silently produced nothing on a technician's phone.
 *
 *  2. Say what the text means: empty, a number, or invalid. "Empty" covers a
 *     lone separator: pressing "." before any digit is not a value and not a
 *     mistake, it is a field that has nothing in it yet.
 *
 * Nothing here consults the browser or the system locale, so the same text
 * means the same number everywhere, and the field keeps the digits it was given.
 */

/**
 * The shape a numeric-input complaint has. It matches the app's ValidationIssue
 * so the field can hand its message to the same place as every other warning;
 * declared here so this module carries no dependency on the chemistry types.
 */
export interface ValidationIssue {
  code: string;
  field: string;
  severity: 'error' | 'warning';
  message: string;
}

/** ٠..٩ (U+0660..U+0669) and ۰..۹ (U+06F0..U+06F9, Persian/Urdu keyboards). */
const ARABIC_INDIC = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_INDIC = /[\u06F0-\u06F9]/g;

/** Every character that can stand for the decimal separator, or for grouping. */
const DECIMAL_SEPARATORS = /[\u066B\u060C,]/g; // ٫ ، , (a comma is a decimal point here)
const GROUPING_AND_SPACE = /[\u066C\u00A0\u202F\u2009\u2007\u2008 '\u2019]/g;
const UNICODE_MINUS = /[\u2212\u2013\u2014]/g;

/** Arabic-Indic and Persian digits to ASCII, leaving everything else alone. */
export const toAsciiDigits = (raw: string): string =>
  raw
    .replace(ARABIC_INDIC, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(EXTENDED_ARABIC_INDIC, (digit) => String(digit.charCodeAt(0) - 0x06f0));

/**
 * The text with every character that has one meaning in a number folded into
 * the ASCII character that means it: digits to 0-9, any decimal separator to
 * ".", any minus to "-", grouping and spaces dropped.
 */
export const normaliseNumericText = (raw: string): string => {
  if (typeof raw !== 'string') return '';
  return toAsciiDigits(raw)
    .replace(GROUPING_AND_SPACE, '')
    .replace(UNICODE_MINUS, '-')
    .replace(DECIMAL_SEPARATORS, '.');
};

/** True when there is no digit at all: '', ' ', '.', ',', '٫', '-'. */
export const isBlankNumericText = (raw: string): boolean =>
  !/[0-9]/.test(normaliseNumericText(raw));

export interface SanitiseOptions {
  /** Whole numbers only, for piece counts and lengths in mm. */
  digitsOnly?: boolean;
  /** Keep a leading minus. Off by default; negatives are caught by the rule. */
  allowNegative?: boolean;
}

/**
 * What may stay in the field while he types: digits, at most one decimal
 * separator, and a leading minus when the field takes one. A second separator
 * is dropped rather than kept, so pressing "." twice leaves one "." and never
 * a "." that the field cannot parse.
 */
export const sanitiseNumericText = (raw: string, options: SanitiseOptions = {}): string => {
  const text = normaliseNumericText(raw);
  const wantsNegative = options.allowNegative === true;
  let negative = wantsNegative && text.trimStart().startsWith('-');
  let seenSeparator = false;
  let digits = '';

  for (const character of text) {
    if (character >= '0' && character <= '9') {
      digits += character;
      continue;
    }
    if (character === '.' && options.digitsOnly !== true && !seenSeparator) {
      seenSeparator = true;
      digits += '.';
    }
  }

  if (negative && digits === '') negative = false;
  return negative ? `-${digits}` : digits;
};

/**
 * The number in the text, or null when the field holds nothing (which includes
 * a lone separator and a lone minus). Malformed text that survived sanitising
 * is treated as empty too: the field never invents a value.
 */
export const parseNumericText = (raw: string): number | null => {
  const text = normaliseNumericText(raw);
  if (!/[0-9]/.test(text)) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
};

/**
 * How a number is written into the field: plain ASCII digits with a dot, never
 * a grouping separator, and an empty string for "no value". The app's own
 * digits, so the screen reads the same whatever the phone's language is.
 */
export const formatNumericText = (value: number | null | undefined): string =>
  typeof value === 'number' && Number.isFinite(value) ? String(value) : '';

export interface NumericRule {
  /** Validation field id, e.g. 'density'. */
  field: string;
  /** English label used in messages, e.g. 'Density'. */
  label: string;
  /** Arabic label used in the same message. */
  labelAr: string;
  /** Unit shown after the label, e.g. 'kg/m³'. */
  unit?: string;
  /** A zero is allowed (default: the value has to be greater than zero). */
  allowZero?: boolean;
  /** Largest value accepted. */
  max?: number;
  /** Whole numbers only. */
  integer?: boolean;
}

export type NumericReading =
  | { kind: 'empty' }
  | { kind: 'invalid'; reason: 'format' | 'not-positive' | 'above-max' | 'not-integer' }
  | { kind: 'number'; value: number };

/**
 * What the text in a field means under a rule. Empty stays empty and is not an
 * error: a field nobody has filled in yet is not a mistake.
 */
export const readNumericInput = (raw: string, rule?: Partial<NumericRule>): NumericReading => {
  const text = normaliseNumericText(raw);
  if (!/[0-9]/.test(text)) return { kind: 'empty' };

  const value = Number(text);
  if (!Number.isFinite(value)) return { kind: 'invalid', reason: 'format' };
  if (rule?.integer === true && !Number.isInteger(value)) {
    return { kind: 'invalid', reason: 'not-integer' };
  }
  if (rule?.allowZero === true ? value < 0 : value <= 0) {
    return { kind: 'invalid', reason: 'not-positive' };
  }
  if (typeof rule?.max === 'number' && value > rule.max) {
    return { kind: 'invalid', reason: 'above-max' };
  }
  return { kind: 'number', value };
};

/**
 * The message for a field, or null when there is nothing to say: empty fields
 * say nothing, so nothing turns red before he has typed anything.
 */
export const numericInputIssue = (
  raw: string,
  rule: NumericRule
): ValidationIssue | null => {
  const reading = readNumericInput(raw, rule);
  if (reading.kind !== 'invalid') return null;

  const unit = rule.unit ? ` ${rule.unit}` : '';
  const message =
    reading.reason === 'format'
      ? `${rule.label} must be a number / ${rule.labelAr} لازم يكون رقم`
      : reading.reason === 'not-integer'
        ? `${rule.label} must be a whole number / ${rule.labelAr} لازم يكون رقم صحيح`
        : reading.reason === 'above-max'
          ? `${rule.label} must not be more than ${rule.max}${unit} / ${rule.labelAr} مش أكتر من ${rule.max}`
          : `${rule.label} must be a number greater than 0${unit} / ${rule.labelAr} لازم يكون رقم أكبر من صفر`;

  return {
    code: `${rule.field}_invalid`,
    field: rule.field,
    severity: 'error',
    message,
  };
};