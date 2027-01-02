import { createPortal } from 'preact/compat';
import { useId, useState } from 'preact/hooks';
import { APP_VERSION } from '../appInfo';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { deviceStore, repository } from '../state/services';
import { markNoticeSeen, noticeOnOpen, type UpdateNotice as Notice } from '../updateNotice';

// Ao abrir o app, mostra a carta que a pessoa ainda não viu, se houver. Com mais de uma à espera, a
// próxima abre quando a anterior fecha.
// A carta conta como vista ao fechar, seja no Ciente, no fundo escuro ou no Esc.
export function UpdateNotice() {
  const waiting = () => noticeOnOpen(deviceStore, APP_VERSION, repository.hasSavedData());
  const [notice, setNotice] = useState(waiting);

  if (!notice) {
    return null;
  }

  const close = () => {
    markNoticeSeen(deviceStore, notice.version);
    setNotice(waiting());
  };
  return <NoticeLetter key={notice.version} notice={notice} onClose={close} />;
}

// Folha de baixo em forma de carta antiga: papel envelhecido, letra de livro, assinatura à mão e
// lacre de cera. Não usa a BottomSheet porque a carta não tem cabeçalho nem Cancelar: fecha no Ciente.
function NoticeLetter({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  const titleId = useId();
  useBodyScrollLock();
  useEscapeKey(onClose);

  return createPortal(
    <>
      <div class="sheet-backdrop" onClick={onClose} />
      <div class="sheet letter" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div class="sheet-grabber" aria-hidden="true" />
        <article class="letter-paper">
          <p class="letter-date">{notice.date}</p>
          <h2 id={titleId} class="letter-title">
            {notice.title}
          </h2>
          <p class="letter-ornament" aria-hidden="true">
            ❦
          </p>
          <p class="letter-greeting">{notice.greeting}</p>
          {notice.opening.map((paragraph) => (
            <p key={paragraph} class="letter-text">
              {paragraph}
            </p>
          ))}
          {notice.novelties && (
            <>
              <p class="letter-text">{notice.listIntro}</p>
              <ul class="letter-list">
                {notice.novelties.map((novelty) => (
                  <li key={novelty}>{novelty}</li>
                ))}
              </ul>
            </>
          )}
          <p class="letter-signature">
            {notice.farewell}
            <span class="letter-name">{notice.signature}</span>
            <span class="letter-role">{notice.role}</span>
          </p>
          <span class="letter-seal" aria-hidden="true">
            M
          </span>
        </article>
        <button type="button" class="button letter-button" onClick={onClose}>
          Ciente
        </button>
      </div>
    </>,
    document.body,
  );
}
