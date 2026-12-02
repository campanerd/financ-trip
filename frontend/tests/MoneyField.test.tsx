import type { Currency } from '@financ-trip/backend';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { afterEach, describe, expect, it } from 'vitest';
import { MoneyField } from '../src/components/MoneyField';

// Mostra o estado de fora para conferir o que o campo entrega
function Harness({ initial = '' }: { initial?: string }) {
  const [amount, setAmount] = useState(initial);
  const [currency, setCurrency] = useState<Currency>('BRL');
  return (
    <>
      <MoneyField
        id="value"
        amount={amount}
        currency={currency}
        onAmount={setAmount}
        onCurrency={setCurrency}
      />
      <output data-testid="state">{amount}</output>
    </>
  );
}

const field = () => screen.getByLabelText('Valor') as HTMLInputElement;
const type = (value: string) => fireEvent.input(field(), { target: { value } });

describe('MoneyField', () => {
  afterEach(cleanup);

  it('uses the numeric keypad', () => {
    render(<Harness />);

    expect(field().getAttribute('inputmode')).toBe('numeric');
  });

  it('fills the digits from the cents while typing', () => {
    render(<Harness />);

    type('1');
    expect(field().value).toBe('0,01');
    type('0,012');
    expect(field().value).toBe('0,12');
    type('0,123');
    expect(field().value).toBe('1,23');
    type('1,234');
    expect(field().value).toBe('12,34');
    type('12,345');
    expect(field().value).toBe('123,45');
    type('123,456');
    expect(field().value).toBe('1.234,56');
  });

  it('removes the last digit when the user erases', () => {
    render(<Harness initial="1.234,56" />);

    type('1.234,5');

    expect(field().value).toBe('123,45');
    expect(screen.getByTestId('state').textContent).toBe('123,45');
  });

  it('opens an existing value already formatted', () => {
    render(<Harness initial="1.234,56" />);

    expect(field().value).toBe('1.234,56');
  });

  it('does not accept letters or symbols', () => {
    render(<Harness />);

    type('abc');

    expect(field().value).toBe('');
    expect(screen.getByTestId('state').textContent).toBe('');
  });

  it('keeps the field clean when a digit goes past the limit', () => {
    render(<Harness initial="9.999.999.999,99" />);

    type('9.999.999.999,999');

    expect(field().value).toBe('9.999.999.999,99');
  });

  it('reads a pasted value as an amount', () => {
    render(<Harness />);

    fireEvent.input(field(), { target: { value: 'R$ 12,50' }, inputType: 'insertFromPaste' });

    expect(field().value).toBe('12,50');
  });
});
