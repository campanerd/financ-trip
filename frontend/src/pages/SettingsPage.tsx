import { Icon } from '../components/Icon';

// Ajustes: taxa de câmbio e backup (entram nas próximas tasks)
export function SettingsPage() {
  return (
    <section class="card rise">
      <div class="empty-state">
        <div class="empty-state-icon">
          <Icon name="settings" size={28} />
        </div>
        <h2 class="empty-state-title">Ajustes</h2>
        <p class="empty-state-text">Taxa de câmbio e backup dos seus dados.</p>
      </div>
    </section>
  );
}
