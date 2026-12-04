// minimal — vstupy pro částky a data.
import { DatePicker, InputNumber, type DatePickerProps, type InputNumberProps } from 'antd';
import { formatAmount } from './format';
import { currencyDigits } from './money';

type BaseProps = Omit<InputNumberProps<string>, 'stringMode' | 'decimalSeparator' | 'formatter' | 'parser' | 'precision'>;

export type MoneyInputProps = BaseProps & {
  /** Měna určuje počet desetinných míst. Měnu piš do popisku pole („Cena (EUR)“), ne do pole. */
  currency?: string;
};

export type DecimalInputProps = BaseProps & {
  /** Nejvyšší počet desetinných míst (množství 3, kurz 3). */
  digits: number;
  /** true = vždy všechna místa („12 450,00“); false = bez koncových nul („1“, „1,5“). Výchozí true. */
  fixed?: boolean;
};

const parseMoney = (text?: string) =>
  (text ?? '').replace(/[\s  ]/g, '').replace(',', '.').replace('−', '-');

/**
 * Částka: „12 450,00“, vpravo, tabular-nums, šířka 160 px. Hodnota ve formuláři je
 * desítkový řetězec („12450.00“) – přesný, bez chyb plovoucí čárky.
 */
export function MoneyInput({ currency = 'CZK', ...rest }: MoneyInputProps) {
  return <DecimalInput {...rest} digits={currencyDigits(currency)} />;
}

/** Desetinné číslo s českým formátem (množství, kurz). Hodnota je desítkový řetězec. Šířka 160 px. */
const trimZeros = (s: string) => (s.includes(',') ? s.replace(/0+$/, '').replace(/,$/, '') : s);

export function DecimalInput({ digits, fixed = true, className, style, ...rest }: DecimalInputProps) {
  return (
    <InputNumber<string>
      {...rest}
      stringMode
      precision={fixed ? digits : undefined}
      className={`mn-num ${className ?? ''}`}
      style={{ width: 160, ...style }}
      formatter={(value, info) => {
        if (info.userTyping) return info.input;
        if (value == null || value === '') return '';
        const s = formatAmount(value, { digits });
        return fixed ? s : trimZeros(s);
      }}
      parser={parseMoney}
    />
  );
}

/** Datum „DD.MM.YYYY“; přijme i „4.12.2026“ a „04122026“. Šířka 160 px. */
export function DateInput({ style, ...rest }: DatePickerProps) {
  return (
    <DatePicker
      {...rest}
      format={['DD.MM.YYYY', 'D.M.YYYY', 'DDMMYYYY']}
      style={{ width: 160, ...style }}
    />
  );
}
