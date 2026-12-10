import { type AppData, emptyAppData, type GoalType } from '@financ-trip/backend';
import { createNewGoal, updateData } from '../src/state/store';

// Começa os dados do zero com uma meta do tipo pedido (a principal) e devolve o id dela.
// `data`: o que mais os dados já devem ter (lançamentos, plano da viagem...).
export function startWithGoal(type: GoalType, data: Partial<AppData> = {}): string {
  updateData(() => ({ ...emptyAppData(), ...data }));
  return createNewGoal({ type, name: type === 'other' ? 'Minha meta' : undefined });
}
