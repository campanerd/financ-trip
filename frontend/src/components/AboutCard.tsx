import { APP_VERSION, NEW_ISSUE_URL, REPOSITORY_URL } from '../appInfo';
import { Icon } from './Icon';

// Último cartão de Ajustes: a versão instalada e os links do projeto no GitHub, que abrem no navegador
export function AboutCard() {
  return (
    <section class="card rise" aria-label="Sobre o MetaTrip">
      <h2 class="card-title">Sobre o MetaTrip</h2>
      <p class="setting-row about-version">
        <span>Versão instalada</span>
        <strong class="num">{APP_VERSION}</strong>
      </p>
      <a class="about-link" href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer">
        Ver o código no GitHub
        <Icon name="chevron-right" size={18} />
      </a>
      <a class="about-link" href={NEW_ISSUE_URL} target="_blank" rel="noopener noreferrer">
        Relatar um problema
        <Icon name="chevron-right" size={18} />
      </a>
      <p class="card-note">Para relatar um problema, é preciso ter uma conta no GitHub.</p>
    </section>
  );
}
