// Texto sem maiúsculas nem acentos, com o MESMO tamanho do original (cada letra vira uma letra).
// Assim dá para achar palavras no texto simplificado e recortar o trecho no texto original.
export function fold(text: string): string {
  let result = '';
  for (let index = 0; index < text.length; index++) {
    const letter = text.charAt(index).normalize('NFD').charAt(0).toLowerCase();
    result += letter.length === 1 ? letter : text.charAt(index);
  }
  return result;
}

export type Token = {
  readonly text: string;
  readonly start: number;
  readonly end: number;
};

// Pedaços do texto simplificado: "r$", números (com ponto ou vírgula), palavras e símbolos soltos.
// "gastei35" vira "gastei" e "35"; "R$45" vira "r$" e "45".
export function tokenize(folded: string): Token[] {
  const tokens: Token[] = [];
  for (const match of folded.matchAll(/r\$|\d+(?:[.,]\d+)*|[a-z]+|\S/g)) {
    tokens.push({ text: match[0], start: match.index, end: match.index + match[0].length });
  }
  return tokens;
}

// Quantas trocas, inserções, remoções ou letras trocadas de lugar separam duas palavras
export function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const columns = b.length + 1;
  const table: number[][] = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: columns }, (_, column) => (row === 0 ? column : column === 0 ? row : 0)),
  );
  for (let row = 1; row < rows; row++) {
    for (let column = 1; column < columns; column++) {
      const cost = a[row - 1] === b[column - 1] ? 0 : 1;
      let best = Math.min(
        table[row - 1]![column]! + 1,
        table[row]![column - 1]! + 1,
        table[row - 1]![column - 1]! + cost,
      );
      if (row > 1 && column > 1 && a[row - 1] === b[column - 2] && a[row - 2] === b[column - 1]) {
        best = Math.min(best, table[row - 2]![column - 2]! + 1);
      }
      table[row]![column] = best;
    }
  }
  return table[a.length]![b.length]!;
}
