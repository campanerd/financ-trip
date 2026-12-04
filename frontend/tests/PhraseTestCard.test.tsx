import { emptyAppData } from '@financ-trip/backend';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PhraseTestCard } from '../src/components/PhraseTestCard';
import { type PhraseModel, usePhraseModel } from '../src/phrase/phraseModel';
import { SAMPLES } from '../src/phrase/samples';
import { appData, updateData } from '../src/state/store';

// A resposta perfeita da IA para uma lista de valores
const perfect = (amounts: readonly number[]) =>
  JSON.stringify({ lancamentos: amounts.map((valor) => ({ trecho: 'trecho', valor })) });

type Fake = PhraseModel & { loads: number; removed: number; asked: string[] };

function fakeModel(answer: (phrase: string) => string): Fake {
  const fake: Fake = {
    loads: 0,
    removed: 0,
    asked: [],
    isDownloaded: async () => false,
    load: async (onProgress) => {
      fake.loads += 1;
      onProgress({ fraction: 0.5, text: 'Baixando' });
    },
    read: async (request) => {
      const phrase = request.messages.at(-1)!.content;
      fake.asked.push(phrase);
      return answer(phrase);
    },
    remove: async () => {
      fake.removed += 1;
    },
  };
  return fake;
}

// Responde a bateria com os valores certos de cada frase
const answerBattery = (phrase: string) =>
  perfect(SAMPLES.find((sample) => sample.text === phrase)?.amounts ?? []);

const turnOn = () => fireEvent.click(screen.getByRole('button', { name: 'Ligado' }));

async function loaded(model: Fake) {
  usePhraseModel(model);
  render(<PhraseTestCard />);
  turnOn();
  fireEvent.click(screen.getByRole('button', { name: 'Carregar a IA' }));
  await screen.findByText(/IA pronta/);
}

describe('phrase test card', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('isSecureContext', true);
    Object.defineProperty(navigator, 'gpu', { value: {}, configurable: true });
  });

  afterEach(() => {
    act(() => cleanup());
    usePhraseModel(undefined);
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'gpu');
    localStorage.clear();
  });

  it('starts off and downloads nothing', () => {
    const model = fakeModel(answerBattery);
    usePhraseModel(model);

    render(<PhraseTestCard />);

    expect(screen.getByRole('button', { name: 'Desligado' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(screen.getByText(/nada é baixado/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Carregar a IA' })).toBeNull();
    expect(model.loads).toBe(0);
  });

  it('remembers on the device that it was turned on, and still does not load by itself', () => {
    const model = fakeModel(answerBattery);
    usePhraseModel(model);
    const first = render(<PhraseTestCard />);

    turnOn();

    expect(localStorage.getItem('metatrip:phrase-test')).toBe('1');
    expect(screen.getByText(/705 MB/)).toBeTruthy();
    expect(model.loads).toBe(0);
    act(() => first.unmount());

    render(<PhraseTestCard />);
    expect(screen.getByRole('button', { name: 'Carregar a IA' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Desligado' }));
    expect(localStorage.getItem('metatrip:phrase-test')).toBeNull();
  });

  it('loads the AI only when asked, and then shows it is ready', async () => {
    const model = fakeModel(answerBattery);

    await loaded(model);

    expect(model.loads).toBe(1);
  });

  it('shows what went wrong when the AI cannot be loaded, and lets it try again', async () => {
    const model = fakeModel(answerBattery);
    model.load = async () => {
      throw new Error('Sem espaço no aparelho');
    };
    usePhraseModel(model);
    render(<PhraseTestCard />);
    turnOn();

    fireEvent.click(screen.getByRole('button', { name: 'Carregar a IA' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Sem espaço no aparelho');
    expect(screen.getByRole('button', { name: 'Carregar a IA' })).toBeTruthy();
  });

  it('reads a phrase with the code alone, without loading the AI', () => {
    const model = fakeModel(answerBattery);
    usePhraseModel(model);
    render(<PhraseTestCard />);
    turnOn();

    const button = screen.getByRole('button', { name: 'Ler frase' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.input(screen.getByLabelText('Frase'), {
      target: { value: 'paguei 120 na conta de luz' },
    });
    fireEvent.click(button);

    const [item] = within(screen.getByRole('list', { name: 'Código leu' })).getAllByRole(
      'listitem',
    );
    expect(item!.textContent).toContain('120,00');
    expect(item!.textContent).toContain('Saída');
    expect(item!.textContent).toContain('Hoje');
    expect(item!.textContent).toContain('Contas');
    expect(item!.textContent).toContain('paguei 120 na conta de luz');
    expect(screen.queryByText('IA leu')).toBeNull();
    expect(model.loads).toBe(0);
    expect(model.asked).toEqual([]);
  });

  it('shows a future item as a forecast and warns about an amount with a typo', () => {
    usePhraseModel(fakeModel(answerBattery));
    render(<PhraseTestCard />);
    turnOn();

    fireEvent.input(screen.getByLabelText('Frase'), {
      target: { value: 'sexta que vem vou pagar sinco reais de aluguel' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ler frase' }));

    const text = screen.getByRole('list', { name: 'Código leu' }).textContent!;
    expect(text).toContain('5,00');
    expect(text).toContain('previsão para sexta');
    expect(text).toContain('conferir');
  });

  it('launches what the code read from the card, and starts over on the next phrase', () => {
    usePhraseModel(fakeModel(answerBattery));
    render(<PhraseTestCard />);
    turnOn();
    updateData(() => emptyAppData());

    fireEvent.input(screen.getByLabelText('Frase'), {
      target: { value: 'gastei R$45 no mercado' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ler frase' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lançar' }));

    expect(appData.value.transactions).toMatchObject([{ amount: { cents: 4500 } }]);
    expect(screen.getByText('Lançado ✓')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ler frase' }));
    expect(screen.getByRole('button', { name: 'Lançar' })).toBeTruthy();
  });

  it('says so when the code finds no amount in the phrase', () => {
    usePhraseModel(fakeModel(answerBattery));
    render(<PhraseTestCard />);
    turnOn();
    fireEvent.input(screen.getByLabelText('Frase'), { target: { value: 'bom dia' } });

    fireEvent.click(screen.getByRole('button', { name: 'Ler frase' }));

    expect(screen.getByText(/O código não achou nenhum valor/)).toBeTruthy();
  });

  it('reads a phrase with both, shows each one and says they agree', async () => {
    const model = fakeModel(() => perfect([45]));
    await loaded(model);
    fireEvent.input(screen.getByLabelText('Frase'), { target: { value: 'gastei 45 no mercado' } });

    fireEvent.click(screen.getByRole('button', { name: 'Ler frase' }));

    const result = await screen.findByText(/Levou/);
    expect(model.asked).toEqual(['gastei 45 no mercado']);
    expect(result.textContent).toContain('mesmos valores');
    const code = within(screen.getByRole('list', { name: 'Código leu' })).getAllByRole('listitem');
    const ai = within(screen.getByRole('list', { name: 'IA leu' })).getAllByRole('listitem');
    expect(code[0]!.textContent).toContain('45,00');
    expect(ai).toHaveLength(1);
    expect(ai[0]!.textContent).toContain('45,00');
  });

  it('warns when the code and the AI found different amounts', async () => {
    await loaded(fakeModel(() => perfect([54])));
    fireEvent.input(screen.getByLabelText('Frase'), { target: { value: 'gastei 45 no mercado' } });

    fireEvent.click(screen.getByRole('button', { name: 'Ler frase' }));

    expect((await screen.findByText(/Levou/)).textContent).toContain('divergem');
  });

  it('says so when the AI finds no amount in the phrase', async () => {
    await loaded(fakeModel(() => perfect([])));
    fireEvent.input(screen.getByLabelText('Frase'), { target: { value: 'bom dia' } });

    fireEvent.click(screen.getByRole('button', { name: 'Ler frase' }));

    expect(await screen.findByText(/A IA não achou nenhum valor/)).toBeTruthy();
  });

  it('tells when the AI answered something that cannot be read', async () => {
    await loaded(fakeModel(() => 'não sei'));
    fireEvent.input(screen.getByLabelText('Frase'), { target: { value: 'gastei 45' } });

    fireEvent.click(screen.getByRole('button', { name: 'Ler frase' }));

    expect((await screen.findByText(/não é JSON/)).textContent).toContain('A IA respondeu');
  });

  it('runs the battery with the code alone, right away and without the AI', () => {
    const model = fakeModel(answerBattery);
    usePhraseModel(model);
    render(<PhraseTestCard />);
    turnOn();

    fireEvent.click(screen.getByRole('button', { name: /Rodar a bateria/ }));

    const summary = screen.getByText(/Código: valores certos/);
    expect(summary.textContent).toContain(`${SAMPLES.length} de ${SAMPLES.length} frases`);
    expect(summary.textContent).toContain(`${SAMPLES.length} de ${SAMPLES.length}.`);
    expect(document.querySelectorAll('.phrase-battery li')).toHaveLength(SAMPLES.length);
    expect(screen.getByText(/Mensagem longa, com erros/)).toBeTruthy();
    expect(screen.queryByText(/Tempo médio por frase/)).toBeNull();
    expect(model.loads).toBe(0);
    expect(model.asked).toEqual([]);
  });

  it('runs the whole battery with both and sums up how many phrases came out right', async () => {
    const model = fakeModel(answerBattery);
    await loaded(model);

    fireEvent.click(screen.getByRole('button', { name: /Rodar a bateria/ }));

    const summary = await screen.findByText(/Tempo médio por frase/);
    expect(model.asked).toEqual(SAMPLES.map((sample) => sample.text));
    expect(summary.textContent).toContain(`${SAMPLES.length} de ${SAMPLES.length}`);
    expect(document.querySelectorAll('.phrase-battery li')).toHaveLength(SAMPLES.length);
    expect(screen.getAllByText(/Código ✓ · IA ✓/)).toHaveLength(SAMPLES.length);
  });

  it('points at what the AI got wrong in the battery', async () => {
    // Lê tudo certo, menos o 35 (que está em duas frases), que troca por 53
    await loaded(
      fakeModel((phrase) =>
        perfect(
          (SAMPLES.find((sample) => sample.text === phrase)?.amounts ?? []).map((amount) =>
            amount === 35 ? 53 : amount,
          ),
        ),
      ),
    );

    fireEvent.click(screen.getByRole('button', { name: /Rodar a bateria/ }));

    const summary = await screen.findByText(/Tempo médio por frase/);
    expect(screen.getAllByText('R$ 35: a IA não achou esse valor')).toHaveLength(2);
    expect(screen.getAllByText('A IA inventou um valor de R$ 53')).toHaveLength(2);
    expect(summary.textContent).toContain(`${SAMPLES.length - 2} de ${SAMPLES.length}`);
  });

  it('deletes the AI from the device and goes back to asking to load it', async () => {
    const model = fakeModel(answerBattery);
    await loaded(model);

    fireEvent.click(screen.getByRole('button', { name: 'Apagar a IA do aparelho' }));

    await screen.findByText('IA apagada do aparelho.');
    expect(model.removed).toBe(1);
    expect(screen.getByRole('button', { name: 'Carregar a IA' })).toBeTruthy();
  });

  it('drops the AI column from the results when the AI is deleted, keeping the code', async () => {
    await loaded(fakeModel(answerBattery));
    fireEvent.click(screen.getByRole('button', { name: /Rodar a bateria/ }));
    await screen.findByText(/Tempo médio por frase/);

    fireEvent.click(screen.getByRole('button', { name: 'Apagar a IA do aparelho' }));

    await screen.findByText('IA apagada do aparelho.');
    expect(screen.queryByText(/Tempo médio por frase/)).toBeNull();
    expect(screen.getByText(/Código: valores certos/)).toBeTruthy();
  });

  it('explains when the browser does not allow the AI, without offering to load it', () => {
    usePhraseModel(fakeModel(answerBattery));
    vi.stubGlobal('isSecureContext', false);
    const insecure = render(<PhraseTestCard />);
    turnOn();

    expect(screen.getByRole('alert').textContent).toContain('conexão segura');
    expect(screen.queryByRole('button', { name: 'Carregar a IA' })).toBeNull();
    // O código continua lendo, só a IA fica de fora
    expect(screen.getByRole('button', { name: 'Ler frase' })).toBeTruthy();
    act(() => insecure.unmount());

    vi.stubGlobal('isSecureContext', true);
    Reflect.deleteProperty(navigator, 'gpu');
    render(<PhraseTestCard />);

    expect(screen.getByRole('alert').textContent).toContain('WebGPU');
    expect(screen.queryByRole('button', { name: 'Carregar a IA' })).toBeNull();
  });
});
