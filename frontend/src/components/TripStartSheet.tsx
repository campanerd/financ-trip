import { addMonths, isZeroTotals, type Money } from '@financ-trip/backend';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { formatShortMonth } from '../format';
import { messageOf } from '../id';
import { appData, beginTrip, formatDisplay, formatTotals, tripStartReview } from '../state/store';
import { BottomSheet } from './BottomSheet';

// Revisão antes de levar a viagem para o mês: mostra tudo que muda e deixa escolher as entradas que
// continuam e os gastos únicos que ainda não foram lançados
export function TripStartSheet({ onClose }: { onClose: () => void }) {
  // A lista fica como estava ao abrir: ao confirmar, a revisão some antes de a folha fechar
  const [review] = useState(() => tripStartReview.value);
  const departure = appData.value.trip.departureMonth;
  const [kept, setKept] = useState(() => review?.incomes.map((item) => item.id) ?? []);
  const [oneOffs, setOneOffs] = useState(() => review?.oneOffCosts.map((cost) => cost.id) ?? []);
  const [error, setError] = useState<string>();
  if (!review || !departure) {
    return null;
  }

  const confirm = () => {
    try {
      beginTrip({ keptIncomeIds: kept, oneOffIds: oneOffs });
      onClose();
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  return (
    <BottomSheet title="Começar a viagem" onClose={onClose}>
      <div class="form">
        {!isZeroTotals(review.fund) && (
          <Group title="Volta para o saldo do mês">
            <Line name="Caixinha da viagem" value={formatTotals(review.fund)} />
          </Group>
        )}

        {review.newBills.length > 0 && (
          <Group title="Viram contas fixas" hint="No dia 1º de cada mês, com confirmação.">
            {review.newBills.map((bill) => (
              <Line
                key={`${bill.name}-${bill.startMonth}`}
                name={bill.name}
                detail={
                  bill.startMonth === bill.endMonth
                    ? formatShortMonth(bill.startMonth)
                    : `${formatShortMonth(bill.startMonth)} a ${formatShortMonth(bill.endMonth)}`
                }
                value={formatDisplay(bill.amount)}
              />
            ))}
          </Group>
        )}

        {review.oneOffCosts.length > 0 && (
          <Group title="Gastos únicos" hint="Entram hoje como saída. Desmarque o que já lançou.">
            {review.oneOffCosts.map((cost) => (
              <Option
                key={cost.id}
                name={cost.name}
                amount={cost.amount}
                checked={oneOffs.includes(cost.id)}
                onToggle={() => setOneOffs(toggled(oneOffs, cost.id))}
              />
            ))}
          </Group>
        )}

        {review.endingBills.length > 0 && (
          <Group title={`Terminam em ${formatShortMonth(addMonths(departure, -1))}`}>
            {review.endingBills.map((item) => (
              <Line key={item.id} name={item.description} value={formatDisplay(item.amount)} />
            ))}
          </Group>
        )}

        {review.incomes.length > 0 && (
          <Group title="Entradas fixas" hint="Marcadas continuam durante a viagem.">
            {review.incomes.map((item) => (
              <Option
                key={item.id}
                name={item.description}
                amount={item.amount}
                checked={kept.includes(item.id)}
                onToggle={() => setKept(toggled(kept, item.id))}
              />
            ))}
          </Group>
        )}

        <p class="field-hint">
          As compras parceladas continuam. Não dá para desfazer: se quiser, faça antes um backup em
          Ajustes.
        </p>
        {error && (
          <p class="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="button" class="button button-primary" onClick={confirm}>
          Começar a viagem
        </button>
      </div>
    </BottomSheet>
  );
}

const toggled = (ids: readonly string[], id: string) =>
  ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];

function Group({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ComponentChildren;
}) {
  return (
    <section class="review-group" aria-label={title}>
      <h3 class="field-label">{title}</h3>
      {hint && <p class="field-hint">{hint}</p>}
      {children}
    </section>
  );
}

function Line({ name, detail, value }: { name: string; detail?: string; value: string }) {
  return (
    <p class="review-line">
      <span>
        {name}
        {detail && <small>{detail}</small>}
      </span>
      <span class="num">{value}</span>
    </p>
  );
}

function Option({
  name,
  amount,
  checked,
  onToggle,
}: {
  name: string;
  amount: Money;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <label class="check review-option">
      <input type="checkbox" checked={checked} onChange={onToggle} />
      <span>{name}</span>
      <span class="num">{formatDisplay(amount)}</span>
    </label>
  );
}
