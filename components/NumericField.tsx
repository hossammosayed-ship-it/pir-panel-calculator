import React, { useEffect, useRef, useState } from 'react';
import {
  formatNumericText,
  parseNumericText,
  sanitiseNumericText,
} from '../utils/numericInput';

/**
 * A number the person types.
 *
 * It is a text field with inputMode="decimal", not type="number", for two
 * reasons that both showed up on a phone: a number input on a device set to
 * Arabic takes no Arabic-Indic digits and reports an empty value, so the
 * keypad looks dead; and when the browser keeps text it cannot parse (a lone
 * ".") React never writes the state back over it, so the field keeps a dot it
 * does not mean.
 *
 * So the field owns its own text and the app only sees a number or null. The
 * text is normalised on the way in (Arabic digits to ASCII, one separator at
 * most), the value is settled on blur, and a field with nothing in it stays
 * empty and shows its placeholder.
 */

export interface NumericFieldProps
  extends Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    'value' | 'onChange' | 'type' | 'onBlur'
  > {
  /** The number in the field, or null/NaN when it is empty. */
  value: number | null | undefined;
  /** Called on every keystroke with the number, or null when the field is empty. */
  onValueChange: (value: number | null) => void;
  /** Called when the field is left, with the settled value. */
  onValueBlur?: (value: number | null) => void;
  /**
   * A number this screen treats as "nothing typed", e.g. 0 for the calculators
   * that hold plain numbers. Never used where a real 0 is a mistake.
   */
  blankValue?: number;
  /** Whole numbers only. */
  digitsOnly?: boolean;
  /** Keep a leading minus in the field. */
  allowNegative?: boolean;
}

const isBlank = (value: number | null | undefined, blankValue?: number): boolean =>
  typeof value !== 'number' ||
  !Number.isFinite(value) ||
  (typeof blankValue === 'number' && value === blankValue);

export const NumericField: React.FC<NumericFieldProps> = ({
  value,
  onValueChange,
  onValueBlur,
  blankValue,
  digitsOnly = false,
  allowNegative = true,
  inputMode,
  ...rest
}) => {
  const initial = isBlank(value, blankValue) ? null : (value as number);
  const [text, setText] = useState<string>(() => formatNumericText(initial));
  const lastEmitted = useRef<number | null>(initial);

  // Follow the value when something other than this field changes it: a loaded
  // recipe, a system switch, a reset. Our own keystrokes are already in `text`,
  // and they arrive back here as the value we just emitted, so they are skipped.
  useEffect(() => {
    const incoming = isBlank(value, blankValue) ? null : (value as number);
    if (incoming === lastEmitted.current) return;
    lastEmitted.current = incoming;
    setText(formatNumericText(incoming));
  }, [value, blankValue]);

  const emit = (next: number | null) => {
    lastEmitted.current = next;
    onValueChange(next);
  };

  return (
    <input
      {...rest}
      type="text"
      dir="ltr"
      inputMode={inputMode ?? (digitsOnly ? 'numeric' : 'decimal')}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck={false}
      enterKeyHint="done"
      value={text}
      onChange={(event) => {
        const next = sanitiseNumericText(event.target.value, { digitsOnly, allowNegative });
        setText(next);
        emit(parseNumericText(next));
      }}
      onBlur={() => {
        const settled = parseNumericText(text);
        const shown = formatNumericText(settled);
        setText(shown);
        lastEmitted.current = settled;
        onValueBlur?.(settled);
      }}
    />
  );
};