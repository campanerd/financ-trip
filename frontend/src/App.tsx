// Tela provisória com a identidade do MetaTrip; a navegação entre telas entra na próxima task
export function App() {
  return (
    <>
      <header class="app-header">
        <div class="header-row">
          <div class="brand">
            <img class="brand-mark" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
            <div>
              <h1 class="brand-name">MetaTrip</h1>
              <p class="brand-tagline">Rumo a Bragança</p>
            </div>
          </div>
        </div>
      </header>
      <main class="app-main">
        <section class="card rise">
          <div class="empty-state">
            <h2 class="empty-state-title">Em construção</h2>
            <p class="empty-state-text">
              Em breve: seu saldo, a meta da viagem e a cotação do euro aqui.
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
