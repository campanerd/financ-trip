# Lançar por frase (beta): testes da IA

Registro dos testes feitos para escolher a IA que roda dentro do aparelho (issue #49, versão 1.2.1).
A ideia: a pessoa escreve uma frase, como "gastei R$45 no mercado", e uma IA no próprio celular
entende o valor. Nada sai do aparelho.

> **Importante:** todos os números abaixo foram medidos no navegador do computador, **não no iPhone**.
> O tempo e o peso no celular ainda precisam ser medidos depois do deploy.

## Como testamos

| Item           | Como foi                                                                                                                                                          |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Onde rodou     | Painel de navegador do app Claude (Chromium), Windows 11, servidor de desenvolvimento em `localhost`                                                              |
| Placa de vídeo | WebGPU com adaptador Intel (placa integrada, sem placa dedicada)                                                                                                  |
| Biblioteca     | WebLLM 0.2.89 (Apache-2.0), roda o modelo na placa de vídeo do aparelho                                                                                           |
| Resposta da IA | Obrigada a seguir um formato JSON (JSON Schema), então sempre vem lida e válida                                                                                   |
| Sorteio        | Desligado (`temperature: 0`): a mesma frase dá sempre a mesma resposta                                                                                            |
| Instruções     | Em português, mais 4 exemplos (pares frase e resposta). **Nenhum exemplo é frase da bateria** (há um teste automático que garante isso)                           |
| Bateria        | 15 frases, abaixo, com os valores certos de cada uma                                                                                                              |
| Correção       | Compara os valores achados com os certos. A ordem não importa. Valor a mais, a menos ou errado reprova a frase. Na frase sem dinheiro, a IA tem de não achar nada |
| Tempo          | Por frase, desde o pedido até a resposta lida. A **primeira frase** é à parte: inclui o aquecimento da placa de vídeo                                             |

### As quatro rodadas

| #   | Modelo       | O que a IA devolvia   | Observação                                                                                                                                                                               |
| --- | ------------ | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | Qwen2.5 0.5B | 8 campos por item     | Deu **0 de 15**: o último exemplo do script era "sem lançamento", e a IA passou a responder lista vazia para tudo. Corrigido movendo esse exemplo para o começo. Não conta na comparação |
| 1   | Qwen2.5 0.5B | 8 campos por item     | Rodada com o script corrigido                                                                                                                                                            |
| 2   | Llama 3.2 1B | 8 campos por item     | Mesmo script e mesmas frases                                                                                                                                                             |
| 3   | Llama 3.2 1B | **Só trecho e valor** | Opção B: tipo, data e categoria ficam com o código. Rodada pelo botão do cartão em Ajustes                                                                                               |

Os 8 campos eram: trecho, valor, tipo (saída, entrada ou guardar), quando (passado ou futuro), dia,
semana, categoria e descrição. As rodadas 1 e 2 foram feitas por um script na própria página,
chamando os mesmos módulos do app. A rodada 3 usou a tela.

## Os modelos

|                                   | Qwen2.5 0.5B                        | Llama 3.2 1B                          |
| --------------------------------- | ----------------------------------- | ------------------------------------- |
| Identificador                     | `Qwen2.5-0.5B-Instruct-q4f16_1-MLC` | `Llama-3.2-1B-Instruct-q4f16_1-MLC`   |
| Download                          | cerca de 290 MB                     | cerca de 705 MB                       |
| Carregar na primeira vez          | 20,5 s                              | 43,4 s                                |
| Carregar com o modelo já guardado | 1,2 a 1,4 s                         | 2,5 s                                 |
| Idiomas                           | Vários, inclusive português         | Lista o português entre os suportados |

## As frases e os valores certos

| #   | Código         | O que mede                             | Frase                                                                                                                                                                | Valores certos (R$) |
| --- | -------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| 1   | `simple`       | Simples                                | gastei R$45 no mercado                                                                                                                                               | 45                  |
| 2   | `decimals`     | Centavos                               | gastei 12,50 no uber                                                                                                                                                 | 12,50               |
| 3   | `words`        | Número por extenso                     | gastei cinco reais no mercado                                                                                                                                        | 5                   |
| 4   | `big-words`    | Extenso grande                         | gastei mil e duzentos reais no aluguel                                                                                                                               | 1200                |
| 5   | `typo-word`    | Extenso com erro                       | gastei sinco reais no mercado                                                                                                                                        | 5                   |
| 6   | `joined`       | Palavras coladas                       | gastei35 nomercado                                                                                                                                                   | 35                  |
| 7   | `bill`         | Conta                                  | paguei 120 na conta de luz                                                                                                                                           | 120                 |
| 8   | `income`       | Entrada                                | recebi 3000 de salário                                                                                                                                               | 3000                |
| 9   | `saving`       | Guardar                                | guardei 200 na caixinha                                                                                                                                              | 200                 |
| 10  | `yesterday`    | Ontem                                  | ontem ganhei cem reais de um freela                                                                                                                                  | 100                 |
| 11  | `day-before`   | Anteontem                              | anteontem paguei 80 de farmácia                                                                                                                                      | 80                  |
| 12  | `future`       | Futuro                                 | sexta que vem vou pagar 300 de aluguel                                                                                                                               | 300                 |
| 13  | `two-items`    | Dois valores                           | paguei 40 de cinema e 25 de lanche hoje                                                                                                                              | 40 e 25             |
| 14  | `long-message` | Mensagem longa, com erros de propósito | bom dia, hoje eu gastei 35 no mercado, ontem ganhei cem reais de um freelance e na quarta da semana que vem vou ter que gastar cento cinquenta na taxa do meu cartao | 35, 100 e 150       |
| 15  | `no-money`     | Sem dinheiro                           | bom dia, tudo bem?                                                                                                                                                   | nenhum              |

## Resultado por frase

✓ = valores certos. ✗ = errou (o que a IA leu ou deixou de ler vem ao lado). O tempo vem entre
parênteses.

| #   | Frase (resumo)   | Qwen 0.5B, 8 campos     | Llama 1B, 8 campos          | Llama 1B, só valor                         |
| --- | ---------------- | ----------------------- | --------------------------- | ------------------------------------------ |
| 1   | Simples          | ✓ (31,9 s)              | ✓ (36,7 s)                  | ✓ (27,6 s)                                 |
| 2   | Centavos         | ✓ (8,9 s)               | ✓ (11,3 s)                  | ✓ (4,9 s)                                  |
| 3   | Extenso          | ✓ (8,2 s)               | ✓ (11,1 s)                  | ✓ (4,6 s)                                  |
| 4   | Extenso grande   | ✗ leu 100 (9,1 s)       | ✗ leu 1000 (12,4 s)         | ✗ leu 1600 (5,1 s)                         |
| 5   | Extenso com erro | ✗ leu 0,5 (9,3 s)       | ✓ (11,5 s)                  | ✗ leu 0,5 (4,8 s)                          |
| 6   | Palavras coladas | ✓ (7,7 s)               | ✓ (11,2 s)                  | ✓ (4,4 s)                                  |
| 7   | Conta            | ✓ (8,4 s)               | ✓ (11,0 s)                  | ✓ (4,6 s)                                  |
| 8   | Entrada          | ✓ (8,4 s)               | ✓ (11,7 s)                  | ✓ (4,6 s)                                  |
| 9   | Guardar          | ✓ (8,4 s)               | ✓ (11,4 s)                  | ✓ (4,6 s)                                  |
| 10  | Ontem            | ✓ (8,3 s)               | ✓ (11,5 s)                  | ✓ (4,9 s)                                  |
| 11  | Anteontem        | ✓ (8,5 s)               | ✓ (12,3 s)                  | ✓ (4,9 s)                                  |
| 12  | Futuro           | ✓ (8,6 s)               | ✓ (13,2 s)                  | ✓ (5,0 s)                                  |
| 13  | Dois valores     | ✓ (11,9 s)              | ✗ faltou o 25 (12,9 s)      | ✗ faltou o 25 (5,3 s)                      |
| 14  | Mensagem longa   | ✗ só achou o 35 (8,7 s) | ✓ (25,9 s)                  | ✗ leu 35 e 505; faltaram 100 e 150 (9,5 s) |
| 15  | Sem dinheiro     | ✓ (3,4 s)               | ✗ inventou um item (12,1 s) | ✓ (3,0 s)                                  |

## Comparação

|                                            | Qwen 0.5B, 8 campos | Llama 1B, 8 campos | Llama 1B, só valor | Critério proposto |
| ------------------------------------------ | ------------------- | ------------------ | ------------------ | ----------------- |
| Frases com os valores certos               | **12 de 15**        | **12 de 15**       | **11 de 15**       | 8 de 10 (80%)     |
| Só nas 14 frases com dinheiro              | 11 de 14            | 12 de 14           | 10 de 14           |                   |
| Percentual (15 frases)                     | 80%                 | 80%                | 73%                |                   |
| Tudo certo (valor, tipo, data e categoria) | 1 de 15             | 2 de 15            | não se aplica      |                   |
| Tempo médio por frase, sem a primeira      | 8,4 s               | 12,8 s             | 5,0 s              | até 5 s           |
| Tempo médio contando a primeira            | 10,0 s              | 14,4 s             | 6,5 s              |                   |
| Primeira frase (aquecimento)               | 31,9 s              | 36,7 s             | 27,6 s             |                   |
| Download                                   | 290 MB              | 705 MB             | 705 MB             | até 500 MB        |

Os critérios (500 MB, 5 s por frase, 8 de 10 certas) são a minha proposta e ainda não foram
confirmados.

## O leitor por código (PR2)

Depois das rodadas acima, o código passou a ler a frase sozinho, sem IA: acha os valores (dígitos e
números por extenso, mesmo com erro de digitação ou palavras coladas), separa a frase em itens e
decide tipo, data e categoria por vocabulário fechado. Ele roda na hora, sem baixar nada. No cartão
de Ajustes aparece como "Código leu", ao lado do "IA leu" quando a IA está carregada.

| O que o código lê | Como                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| Valor             | Dígitos ("45", "12,50", "R$ 1.200,00") e extenso ("cinco", "mil e duzentos", "cento cinquenta") |
| Tipo              | Verbo da frase: gastei/paguei (saída), recebi/ganhei (entrada), guardei (guardar)               |
| Data              | Hoje, ontem, anteontem, amanhã, dia da semana, "que vem", "passada", "da semana que vem"        |
| Categoria         | Palavras da frase: mercado, uber, aluguel, conta de luz, salário, freela, farmácia...           |
| Dúvida            | Valor com erro de escrita ("sinco") ou palavras coladas ("gastei35") aparece como "conferir"    |

|                                            | Código       | Llama 1B, só valor |
| ------------------------------------------ | ------------ | ------------------ |
| Frases com os valores certos               | **15 de 15** | 11 de 15           |
| Tudo certo (valor, tipo, data e categoria) | **15 de 15** | não se aplica      |
| Tempo por frase                            | instantâneo  | 5,0 s              |
| Download                                   | nenhum       | 705 MB             |

> **Cuidado com esse 15 de 15:** as regras do código foram escritas olhando estas mesmas 15 frases
> (e a mensagem longa que você mandou). É o mínimo esperado, não uma prova de que o código acerta
> frases novas. Só o uso de verdade vai mostrar onde ele erra. Para isso o cartão aceita qualquer
> frase digitada.

Limites conhecidos: dia do mês ("dia 10") e quantidades ("2 pizzas de 30") ainda não são lidos.

## O que aprendemos

- **Tipo, data e categoria:** o modelo pequeno erra quase tudo. Marca "futuro" e um dia da semana
  aleatório até para "gastei R$45 no mercado". Por isso a IA passou a ler só o valor, e esses
  campos ficam com o código (vocabulário fechado: "gastei", "ontem", "quarta"...).
- **O que a IA erra no valor:** número escrito por extenso ("mil e duzentos", "sinco", "cento e
  cinquenta") e mensagens com vários valores. O leitor por código (PR2) resolve esses casos na
  bateria.
- **Llama contra Qwen:** o Llama entende melhor os casos difíceis (acertou a mensagem longa e o
  "sinco" quando lia os 8 campos), mas pesa 2,4 vezes mais e demora mais. Lendo só o valor, o
  tempo caiu para menos da metade, mas a mensagem longa piorou: sem os campos extras, a IA
  parece separar pior os itens.
- **Frase sem dinheiro:** o exemplo "sem lançamento" precisa vir **primeiro** no script. No fim,
  a IA responde lista vazia para tudo.
- **Aquecimento:** a primeira frase de cada sessão demora de 28 a 37 s. As seguintes são rápidas.

## Limites do que medimos

- Tudo no computador, com placa de vídeo integrada. O iPhone pode ser mais rápido ou mais lento.
- Uma rodada por configuração. Com `temperature: 0` o resultado se repete, mas não testamos variações
  do script nem mais frases.
- A bateria tem 15 frases: a diferença de uma frase (6,7 pontos percentuais) pode ser ruído.
- O inglês nas instruções chegou a ser previsto, mas não foi testado (a decisão foi só português).

## Próximos passos

1. ~~**PR2:** leitor de valores por código e a coluna "código leu" no cartão.~~ Feito.
2. Medir no iPhone depois do deploy e registrar aqui.
3. ~~**PR3:** salvar o lançamento (com Desfazer e Editar); itens no futuro viram previsões.~~ Feito:
   cada item tem "Lançar" (ou "Criar previsão", se for no futuro), e depois "Desfazer" e "Editar".
