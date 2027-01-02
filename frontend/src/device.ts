// Recursos do aparelho usados pelos Ajustes: salvar arquivo, abrir arquivo e saber se o app está instalado

export type SaveResult = 'shared' | 'downloaded' | 'cancelled';

// No iPhone abre a folha de compartilhar ("Salvar em Arquivos", AirDrop, WhatsApp...).
// Onde não houver, baixa o arquivo.
export async function saveFile(
  fileName: string,
  content: string | Uint8Array<ArrayBuffer>,
  type = 'application/json',
): Promise<SaveResult> {
  const file = new File([content], fileName, { type });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Dados do MetaTrip' });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return 'cancelled';
      }
      // Compartilhar falhou por outro motivo: tenta baixar
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

// Aberto pelo ícone da tela inicial (e não pelo Safari)
export function isInstalled(): boolean {
  const standaloneIos = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standaloneIos || (window.matchMedia?.('(display-mode: standalone)').matches ?? false);
}

// "Reduzir movimento" ligado no aparelho: o CSS já corta as animações dele; as feitas em código
// perguntam aqui
export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
