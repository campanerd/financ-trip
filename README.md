<div align="center">

<img src="frontend/public/icon-192.png" alt="Ícone do MetaTrip" width="96" height="96" />

# MetaTrip

**Planejamento financeiro pessoal por metas, com controle do mês e caixinhas.**

Um PWA instalável, offline-first, que guarda todos os dados no próprio aparelho.

[![CI](https://github.com/campanerd/financ-trip/actions/workflows/ci.yml/badge.svg)](https://github.com/campanerd/financ-trip/actions/workflows/ci.yml)
[![Version](https://img.shields.io/github/package-json/v/campanerd/financ-trip?filename=frontend%2Fpackage.json&label=version)](https://github.com/campanerd/financ-trip/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)
![Preact](https://img.shields.io/badge/Preact-11-673AB8?logo=preact&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
[![IA](https://img.shields.io/badge/IA-Llama%203.2%201B%20%28beta%29-0467DF?logo=meta&logoColor=white)](#ia-no-aparelho-beta)

[**Abrir o app**](https://campanerd.github.io/financ-trip/) ·
[Releases](https://github.com/campanerd/financ-trip/releases) ·
[Roadmap](https://github.com/campanerd/financ-trip/issues/23) ·
[Reportar um problema](https://github.com/campanerd/financ-trip/issues/new)

<br />

<img src="docs/images/tela-resumo.webp" alt="Resumo: meta principal, outras metas e saldo disponível" width="200" />
<img src="docs/images/tela-metas.webp" alt="Lista de metas com o progresso de cada uma" width="200" />
<img src="docs/images/tela-meta.webp" alt="Tela da meta: caixinha, quanto falta e planejamento" width="200" />
<img src="docs/images/tela-mes.webp" alt="Controle do mês: entradas, saídas, parcelas e guardado" width="200" />

</div>

---

## Sumário

- [Visão geral](#visão-geral)
- [Como surgiu](#como-surgiu)
- [Funcionalidades](#funcionalidades)
- [Telas](#telas)
- [IA no aparelho (beta)](#ia-no-aparelho-beta)
- [Stack](#stack)
- [Arquitetura](#arquitetura)
  - [Estrutura de pastas](#estrutura-de-pastas)
  - [Camadas e dependências](#camadas-e-dependências)
  - [Modelo de dados](#modelo-de-dados)
  - [Serviços externos](#serviços-externos)
- [Primeiros passos](#primeiros-passos)
- [Licença](#licença)

---

## Visão geral

O MetaTrip responde a duas perguntas: **"como está o meu mês?"** e **"quanto falta para a minha meta?"**.

Cada meta (uma viagem, um carro, um imóvel ou uma meta livre) tem a sua **caixinha**. Guardar dinheiro tira o valor do saldo
do mês e coloca na caixinha; resgatar faz o caminho inverso. A partir do que já foi guardado e do ritmo dos últimos meses, o app
projeta quando cada meta será batida e quanto é preciso guardar por mês para chegar no prazo.

| Princípio           | Como é aplicado                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------- |
| **Local-first**     | Sem conta e sem servidor: os dados ficam no `localStorage` do aparelho, com backup em arquivo.          |
| **Offline-first**   | Service worker com cache do app e da última cotação; funciona sem internet depois de instalado.         |
| **Custo zero**      | Site estático no GitHub Pages; as cotações vêm de APIs públicas e gratuitas.                            |
| **Mobile-first**    | Pensado para o celular instalado na tela de início: safe areas, alvos de toque ≥ 44 pt, claro e escuro. |
| **Regras sem tela** | Todos os cálculos ficam num pacote TypeScript puro, testado sem navegador.                              |

## Como surgiu

O MetaTrip nasceu de uma necessidade real: me preparar financeiramente para o meu **intercâmbio em Bragança, Portugal**.
Eu precisava saber quanto já tinha, quanto faltava juntar e quanto conseguia guardar por mês, com a meta em euro e o dia a
dia em real.

Desde o início, quatro requisitos guiaram as decisões técnicas:

| Requisito                    | Decisão                                                     | Por quê                                                                                                                     |
| ---------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Usar no celular**          | PWA instalável no celular                                   | Abre como um app, pelo ícone da tela de início, em iPhone ou Android, sem passar por loja de apps.                          |
| **Rodar de graça**           | Site estático no GitHub Pages                               | O GitHub publica o site direto do repositório, sem custo de hospedagem.                                                     |
| **Não depender de servidor** | TypeScript compilado para JavaScript, que roda no navegador | Todo o processamento acontece no próprio aparelho: não existe back-end para manter nem pagar.                               |
| **Privacidade**              | Dados salvos só no aparelho                                 | Nada é enviado para fora: sem conta, sem login e sem banco de dados na nuvem. O backup é um arquivo que fica com o usuário. |

Com o tempo, amigos passaram a usar o app para outros objetivos (comprar um carro, juntar para um imóvel, montar uma reserva) e
o projeto cresceu de "a meta da viagem" para várias metas, cada uma com a sua caixinha. O próximo passo é testar o lançamento
por linguagem natural, com uma [IA que roda no próprio aparelho](#ia-no-aparelho-beta).

## Funcionalidades

<details open>
<summary><strong>Controle do mês</strong></summary>

- Entradas e saídas com categorias pré-definidas e descrição opcional.
- **Entradas previstas** que só entram no saldo depois de confirmadas, com aviso no Resumo quando a data chega.
- **Contas fixas** mensais com confirmação a cada mês e mudança de valor "a partir do mês X".
- **Compras parceladas** (`R$ 1.200 em 6x`): cada parcela entra sozinha no mês dela.
- **Lançar por frase**: "gastei 45 no mercado ontem" vira um lançamento com valor, tipo, data e categoria.

</details>

<details open>
<summary><strong>Metas e caixinhas</strong></summary>

- Várias metas ao mesmo tempo: até uma **viagem**, um **carro** e um **imóvel**, e quantas **metas livres** forem necessárias.
- Uma caixinha e um prazo por meta, e uma **meta principal** (estrela) destacada no Resumo.
- **Guardar** e **Resgatar** por meta, com o resgate voltando ao saldo do mês.
- Plano por tipo: na viagem, custo mensal × meses de estadia + gastos únicos + reserva de emergência; nos demais, valor do bem,
  forma de pagamento, custos extras, reserva e prazo.
- Excluir uma meta com dinheiro pergunta para onde ele vai: saldo do mês ou outra meta.

</details>

<details open>
<summary><strong>Planejamento</strong></summary>

- **Quanto guardar por mês** para bater a meta no prazo.
- **Projeção** do mês em que a meta é batida, pela média dos meses ou por um valor digitado.
- **Rendimento** da caixinha por meta (% do CDI ou taxa fixa ao ano), estimado desde a data de cada valor guardado, com ajuste
  pelo saldo que o banco mostra.
- **Simulação da viagem**: quantos meses da estadia um valor cobre, quanto falta e quanto sobra.
- **Começo da viagem**: no mês da ida, a caixinha volta para o saldo e os gastos do plano viram as contas fixas do mês, com
  revisão antes de confirmar.

</details>

<details open>
<summary><strong>Moedas</strong></summary>

- Real, euro, dólar americano, libra, dólar canadense, dólar australiano e franco suíço.
- Cada lançamento guarda a moeda em que foi digitado; a exibição troca no app inteiro pelo botão do topo.
- Cotação ao vivo com fonte reserva e cache da última, e percentual de taxa (IOF, corretora) aplicado na conversão.

</details>

<details open>
<summary><strong>Dados e app</strong></summary>

- Backup e restauração em arquivo JSON, com lembrete quando o último backup tem mais de 30 dias.
- **Excel**: exporta tudo em uma planilha com uma aba por assunto e importa de volta depois de editada, com cópia dos dados
  atuais para desfazer.
- **% da meta principal no ícone** do app instalado.
- Migração automática entre versões do formato dos dados, guardando uma cópia da versão anterior.
- Atualização automática do PWA e uma carta com as novidades de cada versão.

</details>

## Telas

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/tela-carta.webp" alt="Carta de novidades da versão 2.0" width="280" /><br />
      <sub><b>Carta de novidades</b>: aparece uma vez a quem já usava o app, a cada versão nova.</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/tela-meta-escura.webp" alt="Tela de uma meta de carro no modo escuro" width="280" /><br />
      <sub><b>Modo escuro e tema por meta</b>: cada tipo de meta tem a sua cor.</sub>
    </td>
  </tr>
</table>

> As telas usam dados de exemplo.

## IA no aparelho (beta)

Em fase beta, o app permite lançar escrevendo uma frase, como _"hoje gastei 35 no mercado e ontem recebi 200 de um freela"_.
No futuro, a mesma leitura deve valer para **áudio**.

A leitura é **híbrida**: código e IA trabalham juntos, cada um no que faz melhor, pensando em **velocidade** e **confiabilidade**
das informações.

| Quem lê                      | O que extrai                                     | Por quê                                                                                                                       |
| ---------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| **Código** (regras)          | Valor, tipo (entrada ou saída), data e categoria | Instantâneo e previsível. Um vocabulário fechado ("gastei", "recebi", "ontem", "mercado") acerta onde um modelo pequeno erra. |
| **IA** (modelo de linguagem) | O valor, para conferir a leitura do código       | Ajuda nos casos difíceis, como valores por extenso e mensagens com vários lançamentos.                                        |

- **Roda no próprio navegador**, com [WebLLM](https://webllm.mlc.ai/) e WebGPU, usando o modelo Llama 3.2 1B. A frase não sai do
  aparelho e nenhum servidor é necessário.
- **É opcional** e vem desligada. O modelo (cerca de 705 MB) só é baixado quando a opção é ligada em Ajustes e fica guardado
  para as próximas vezes.
- **Nada é lançado sozinho**: cada item lido aparece para revisão e só é salvo ao tocar em "Lançar".
- Os testes que levaram a esse desenho, com modelos comparados, acertos e tempos, estão em [docs/IA.md](docs/IA.md).

## Stack

| Área                                                                  | Tecnologia                                                                                      |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Linguagem                                                             | [TypeScript](https://www.typescriptlang.org/) 7, em modo estrito                                |
| Interface                                                             | [Preact](https://preactjs.com/) 11 + [@preact/signals](https://preactjs.com/guide/v10/signals/) |
| Build                                                                 | [Vite](https://vite.dev/) 8 + [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) (Workbox)    |
| Testes                                                                | [Vitest](https://vitest.dev/) 5, [Testing Library](https://testing-library.com/) e jsdom        |
| IA no aparelho                                                        | [Banco Central](https://dadosabertos.bcb.gov.br/)                                               | CDI (série 4389) | Pública, sem chave |
| [WebLLM](https://webllm.mlc.ai/) (opcional, experimental, via WebGPU) |
| Formatação                                                            | [Prettier](https://prettier.io/)                                                                |
| Monorepo                                                              | npm workspaces (`backend` e `frontend`)                                                         |
| Hospedagem                                                            | GitHub Pages, publicado pelo GitHub Actions                                                     |

## Arquitetura

O repositório é um monorepo com dois pacotes. Apesar do nome, o **`backend` não é um servidor**: é a camada de regras de negócio,
em TypeScript puro, que roda no navegador junto com a interface. A separação garante que nenhuma regra fique presa a uma tela e
que tudo possa ser testado sem DOM.

### Estrutura de pastas

```text
financ-trip/
├── backend/                         # @financ-trip/backend: regras de negócio, sem DOM
│   ├── src/
│   │   ├── index.ts                 # API pública do pacote
│   │   ├── features/                # um módulo por assunto
│   │   │   ├── data/                # formato AppData, versões, migração e backup
│   │   │   ├── dues/                # entradas previstas e contas fixas
│   │   │   ├── goal/                # metas, planos, projeção e quanto guardar por mês
│   │   │   ├── ledger/              # lançamentos, categorias, parcelas e resumo do mês
│   │   │   ├── phrase/              # leitura de frases: valores, datas e categorias
│   │   │   ├── rates/               # cotação, provedores e conversão de totais
│   │   │   ├── settings/            # preferências (moedas, taxa)
│   │   │   └── trip/                # plano e simulação da viagem
│   │   ├── infrastructure/          # implementações concretas
│   │   │   ├── rates/               # AwesomeAPI, Frankfurter e CDI do Banco Central
│   │   │   ├── spreadsheet/         # leitura e gravação de arquivos .xlsx
│   │   │   └── storage/             # repositório dos dados, cache de cotação e do CDI
│   │   └── shared/                  # dinheiro, datas ISO, relógio, erros e parsing
│   └── tests/                       # espelha a estrutura de src/
├── frontend/                        # PWA em Preact
│   ├── public/                      # ícones do app
│   ├── src/
│   │   ├── main.tsx                 # ponto de entrada
│   │   ├── App.tsx                  # casca do app: topo, abas e páginas
│   │   ├── router.ts                # rotas por hash (#/resumo, #/metas/<id>…)
│   │   ├── pages/                   # Resumo, Mês, Metas, Meta e Ajustes
│   │   ├── components/              # cartões, folhas inferiores, formulários e ícones
│   │   ├── state/
│   │   │   ├── services.ts          # composição: liga o backend ao navegador
│   │   │   └── store.ts             # estado global em signals e ações
│   │   ├── phrase/                  # lançar por frase e IA no aparelho
│   │   ├── hooks/                   # hooks de interface
│   │   └── styles/                  # tokens de design e estilos
│   ├── tests/                       # testes de componentes e fluxos
│   └── vite.config.ts               # Vite, PWA e manifesto
├── docs/                            # registros técnicos (ex.: testes da IA)
│   └── images/                      # telas e diagrama deste README
├── .github/
│   ├── workflows/                   # CI, deploy e conferência do nome da branch
│   ├── dependabot.yml
│   └── pull_request_template.md
└── package.json                     # workspaces e scripts da raiz
```

### Camadas e dependências

<p align="center">
  <img src="docs/images/arquitetura.svg" alt="Diagrama das camadas: frontend em Preact, backend em TypeScript puro e navegador" width="100%" />
</p>

- **`features`** só conhece `shared`. Não faz I/O: recebe dados e devolve resultados.
- **`infrastructure`** implementa as interfaces de `features` (`RateProvider`, `KeyValueStore`, `FetchJson`). `fetch` e
  `localStorage` entram por injeção, o que permite testar tudo com dublês em memória.
- **`frontend/state/services.ts`** é a raiz de composição: monta os provedores e o repositório com as peças do navegador.
- **`frontend/state/store.ts`** guarda o estado em signals e expõe as ações. As telas leem dali e não contêm regras.

### Modelo de dados

Os dados ficam num único documento JSON versionado (`AppData`, versão 12), guardado na chave `metatrip:data` do `localStorage`.

```text
AppData
├── version              # versão do formato; dados antigos são migrados ao abrir
├── settings             # moeda de exibição, moeda estrangeira e taxa
├── transactions[]       # entradas, saídas, guardados e resgates (com goalId)
├── installmentPurchases[]
├── plannedEntries[]     # entradas previstas
├── recurringItems[]     # contas fixas e gastos fixos da viagem
├── recurringOverrides   # mudanças de valor a partir de um mês
├── goals[]              # metas: trip | car | property | other (com plano próprio e rendimento)
├── mainGoalId?          # meta principal
└── trip                 # plano da viagem
```

- **Dinheiro** é sempre `{ cents, currency }`, com centavos inteiros, para evitar erros de ponto flutuante.
- **Datas** são strings ISO (`AAAA-MM-DD`), sem fuso horário.
- **Migrações** convertem qualquer versão anterior para a atual e guardam uma cópia (`metatrip:data:v9`, por exemplo) antes de
  gravar.

### Serviços externos

| Serviço                                                    | Uso                                     | Observação                         |
| ---------------------------------------------------------- | --------------------------------------- | ---------------------------------- |
| [AwesomeAPI](https://docs.awesomeapi.com.br/api-de-moedas) | Cotação principal (preço de venda)      | Pública, sem chave                 |
| [Frankfurter](https://frankfurter.dev/)                    | Cotação reserva (Banco Central Europeu) | Pública, sem chave                 |
| [WebLLM](https://webllm.mlc.ai/)                           | Modelo de linguagem no próprio aparelho | Opcional; baixado só quando ligado |

Cada requisição tem limite de 8 segundos. A última cotação e o CDI ficam em cache e são usados quando as APIs estão fora do ar.

## Primeiros passos

### Instalar no celular

O MetaTrip funciona em qualquer celular com um navegador atual. Instalado, ele abre pelo ícone, em tela cheia, como um app.

| Celular     | Navegador | Como instalar                                                                                    |
| ----------- | --------- | ------------------------------------------------------------------------------------------------ |
| **iPhone**  | Safari    | Abra o link, toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.               |
| **Android** | Chrome    | Abra o link, toque no menu **⋮** e depois em **Instalar app** (ou **Adicionar à tela inicial**). |

Link do app: <https://campanerd.github.io/financ-trip/>

> **Dica:** depois de instalar, use sempre pelo ícone. No iPhone, o app instalado guarda os dados separados do Safari.

### Rodar localmente

**Pré-requisitos:** [Node.js](https://nodejs.org/) 24 e npm 11.

```bash
git clone https://github.com/campanerd/financ-trip.git
cd financ-trip
npm ci
npm run dev
```

O app abre em <http://localhost:5173/financ-trip/>. Para os testes, use `npm test`; para gerar o site, `npm run build`.

## Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE).
