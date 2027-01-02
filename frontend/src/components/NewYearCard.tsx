import { newYearParty } from '../newYear';

// No Resumo, durante a festa: a contagem para o ano novo e, depois da virada, os parabéns
export function NewYearCard() {
  const party = newYearParty.value;
  if (!party) {
    return null;
  }
  return (
    <section class="card new-year-card rise" aria-label="Ano novo">
      {party.stage === 'countdown' ? (
        <>
          <p class="new-year-title">
            {party.days === 1 ? 'Falta 1 dia' : `Faltam ${party.days} dias`} para{' '}
            <strong class="num">{party.year}</strong>
          </p>
          <p class="new-year-note">Um ano novinho para as suas metas.</p>
        </>
      ) : (
        <>
          <p class="new-year-title">
            Feliz <strong class="num">{party.year}</strong>!
          </p>
          <p class="new-year-note">Que este ano leve você até as suas metas.</p>
        </>
      )}
    </section>
  );
}
