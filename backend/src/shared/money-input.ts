import { DomainError } from './domain-error';

// Converte o que a pessoa digitou em centavos, sem passar por número com vírgula.
// Aceita o jeito brasileiro ("1.234,56", "12,5") e também "12.50" vindo de outro teclado.
export function parseAmount(text: string): number {
  const cleaned = text.replace(/[\sR$€ ]/g, '');
  if (cleaned === '') {
    throw new DomainError('Digite um valor.');
  }
  if (!/^[\d.,]+$/.test(cleaned)) {
    throw new DomainError('Use só números, ponto e vírgula no valor.');
  }

  let integerPart: string;
  let decimalPart = '';
  const lastComma = cleaned.lastIndexOf(',');
  if (lastComma >= 0) {
    // Com vírgula: ela separa os centavos e os pontos são de milhar
    integerPart = cleaned.slice(0, lastComma).replace(/\./g, '');
    decimalPart = cleaned.slice(lastComma + 1);
  } else {
    const parts = cleaned.split('.');
    const last = parts[parts.length - 1];
    if (parts.length === 2 && last.length <= 2) {
      // Um único ponto com até 2 casas depois: é a separação dos centavos
      integerPart = parts[0];
      decimalPart = last;
    } else {
      integerPart = parts.join('');
    }
  }

  if (integerPart.includes(',') || !/^\d*$/.test(integerPart) || !/^\d*$/.test(decimalPart)) {
    throw new DomainError('Valor inválido.');
  }
  if (decimalPart.length > 2) {
    throw new DomainError('Use no máximo 2 casas depois da vírgula.');
  }

  const cents = Number(integerPart || '0') * 100 + Number(decimalPart.padEnd(2, '0') || '0');
  if (!Number.isSafeInteger(cents)) {
    throw new DomainError('Valor grande demais.');
  }
  return cents;
}

// Centavos de volta para o campo de edição: 123456 -> "1.234,56"
export function amountToInput(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = String(Math.trunc(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${whole},${String(abs % 100).padStart(2, '0')}`;
}

// Limite de dígitos do campo: 12 dígitos dão até 9.999.999.999,99, bem abaixo do limite seguro de inteiros
const MAX_DIGITS = 12;

// Máscara de app de banco: só contam os dígitos, que preenchem a partir dos centavos.
// "5" -> "0,05", "500" -> "5,00", "150000" -> "1.500,00". Sem dígitos (ou só zeros) o campo fica vazio.
export function maskAmount(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, MAX_DIGITS);
  const cents = Number(digits || '0');
  return cents === 0 ? '' : amountToInput(cents);
}

// Texto colado já vem com a vírgula dos centavos ("12,50"), então vale como valor
// e não como sequência de dígitos. Se não der para ler, cai na máscara comum.
export function maskPastedAmount(text: string): string {
  try {
    return maskAmount(amountToInput(parseAmount(text)));
  } catch {
    return maskAmount(text);
  }
}
