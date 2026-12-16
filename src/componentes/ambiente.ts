import { useEffect, useState, type RefObject } from 'react';

const consulta = (q: string) => matchMedia(q).matches;

/** Sem WebGL ou com economia de dados ligada, o site fica na versão em CSS. */
export function podeUsar3D(): boolean {
  const rede = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (rede?.saveData) return false;
  try {
    const tela = document.createElement('canvas');
    const gl = tela.getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

export const movimentoReduzido = () => consulta('(prefers-reduced-motion: reduce)');

/** Verdadeiro enquanto o elemento está na tela e a aba está aberta. */
export function useVisivel(ref: RefObject<Element | null>): boolean {
  const [visivel, setVisivel] = useState(true);
  useEffect(() => {
    if (!ref.current) return;
    let naTela = true;
    const atualizar = () => setVisivel(naTela && !document.hidden);
    const observador = new IntersectionObserver(([e]) => {
      naTela = e.isIntersecting;
      atualizar();
    });
    observador.observe(ref.current);
    document.addEventListener('visibilitychange', atualizar);
    return () => {
      observador.disconnect();
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, [ref]);
  return visivel;
}
