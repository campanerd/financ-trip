import { useState } from 'preact/hooks';
import { allowIconBadge, iphoneBadgePermission } from '../iconBadge';

const notes = {
  default:
    'O ícone do app pode mostrar o % da meta principal. O iPhone chama isso de notificação e pede a sua permissão; o app não manda avisos.',
  granted: 'O ícone do app mostra o % da meta principal, atualizado sempre que você abre o app.',
  denied:
    'O iPhone está bloqueando o número no ícone. Para liberar: Ajustes do iPhone, Notificações, MetaTrip.',
};

// Só no iPhone com o app instalado: nos outros aparelhos o número não precisa de permissão
export function IconBadgeCard() {
  const [permission, setPermission] = useState(iphoneBadgePermission);
  if (!permission) {
    return null;
  }
  return (
    <section class="card rise" aria-label="Número no ícone">
      <h2 class="card-title">Número no ícone</h2>
      <p class="card-note">{notes[permission]}</p>
      {permission === 'default' && (
        <div class="button-stack">
          <button
            type="button"
            class="button button-secondary"
            onClick={async () => setPermission(await allowIconBadge())}
          >
            Mostrar o % no ícone
          </button>
        </div>
      )}
    </section>
  );
}
