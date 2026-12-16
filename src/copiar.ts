// Copia o texto de qualquer botão com data-copiar.
// Fica fora do React de propósito: funciona antes de o 3D carregar, e mesmo sem ele.
const aviso = document.querySelector<HTMLElement>('.aviso')!;
let relogio: number | undefined;
let ultimo: HTMLElement | undefined;

// Plano B para navegadores internos (Instagram, TikTok) que negam a API moderna
function copiarAntigo(texto: string): boolean {
  const campo = document.createElement('textarea');
  campo.value = texto;
  campo.readOnly = true;
  campo.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.append(campo);
  campo.select();
  campo.setSelectionRange(0, texto.length);
  let copiou = false;
  try {
    copiou = document.execCommand('copy');
  } catch {
    /* segue para o aviso */
  }
  campo.remove();
  return copiou;
}

async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return copiarAntigo(texto);
  }
}

function limpar() {
  aviso.classList.remove('visivel');
  ultimo?.classList.remove('copiado');
}

document.addEventListener('click', async (evento) => {
  const botao = (evento.target as Element).closest<HTMLElement>('[data-copiar]');
  if (!botao) return;

  const { copiar: texto = '', marca, ok } = botao.dataset;
  const copiou = await copiar(texto);
  botao.focus({ preventScroll: true });

  clearTimeout(relogio);
  limpar();
  ultimo = botao;

  if (copiou) {
    botao.classList.add('copiado');
    // A cena 3D escuta este evento para balançar a bola certa
    botao.dispatchEvent(new CustomEvent('cupom-copiado', { bubbles: true }));
    aviso.textContent = ok || `${texto} copiado. Use na ${marca}.`;
    relogio = window.setTimeout(limpar, 2600);
  } else {
    // Sem permissão: mostra o texto já selecionado para copiar à mão
    const codigo = document.createElement('b');
    codigo.textContent = texto;
    aviso.replaceChildren('O navegador não deixou copiar. Segure para copiar: ', codigo);
    getSelection()?.selectAllChildren(codigo);
  }
  aviso.classList.add('visivel');
});

// Deixa o relevo da tinta pronto para a troca de página
addEventListener('load', () => setTimeout(() => (new Image().src = '/img/tinta.webp'), 1500));
