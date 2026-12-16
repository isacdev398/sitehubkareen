import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { batons } from '../dados';
import { movimentoReduzido, podeUsar3D, useVisivel } from './ambiente';

const BatomCena = lazy(() => import('./BatomCena'));

type Tom = (typeof batons)[number];

/** A cor nova se espalha pela página inteira, a partir do batom. */
function espalhar(tom: Tom, origem: HTMLElement) {
  const raiz = document.documentElement;
  const assentar = () => {
    raiz.style.setProperty('--blush', tom.fundo);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tom.fundo);
  };
  raiz.style.setProperty('--batom', tom.cor);
  if (movimentoReduzido()) return assentar();

  const r = origem.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height * 0.3;
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) * 1.05;
  // Primeiro a cor do batom, logo atrás o fundo novo
  const ondas = [tom.cor, tom.fundo].map((cor, i) => {
    const onda = document.createElement('div');
    onda.className = 'onda';
    onda.style.cssText = `left:${x - raio}px;top:${y - raio}px;width:${raio * 2}px;height:${raio * 2}px;background:${cor}`;
    document.body.append(onda);
    const fim = onda.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
      duration: 950,
      delay: i * 170,
      easing: 'cubic-bezier(.45,.05,.3,1)',
      fill: 'both',
    }).finished;
    return { onda, fim };
  });
  Promise.all(ondas.map((o) => o.fim)).then(() => {
    assentar();
    ondas.forEach((o) => o.onda.remove());
  });
}

function tomGuardado(): number {
  try {
    const i = Number(JSON.parse(sessionStorage.getItem('tom') ?? '[0]')[0]);
    return batons[i] ? i : 0;
  } catch {
    return 0;
  }
}

export default function Batom() {
  const [ligado, setLigado] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [indice, setIndice] = useState(0);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setIndice(tomGuardado());
    const tem3D = podeUsar3D();
    setLigado(tem3D);
    // Sem 3D a abertura não precisa esperar
    if (!tem3D) document.dispatchEvent(new Event('batom-pronto'));
  }, []);
  // Avisa a abertura, que espera o batom para começar
  useEffect(() => {
    if (pronto) document.dispatchEvent(new Event('batom-pronto'));
  }, [pronto]);

  function trocarCor() {
    const proximo = (indice + 1) % batons.length;
    const tom = batons[proximo];
    setIndice(proximo);
    try {
      // A página de cupons abre na mesma cor
      sessionStorage.setItem('tom', JSON.stringify([proximo, tom.cor, tom.fundo]));
    } catch {
      /* navegação privada: a cor vale só nesta página */
    }
  }

  if (!ligado) return null;
  return (
    <button ref={botao} type="button" className={pronto ? 'batom pronto' : 'batom'} onClick={trocarCor} aria-label="Trocar a cor do batom">
      <Suspense fallback={null}>
        <Conteudo
          alvo={botao}
          cor={batons[indice].cor}
          aoAprontar={() => setPronto(true)}
          aoTrocar={() => botao.current && espalhar(batons[indice], botao.current)}
        />
      </Suspense>
    </button>
  );
}

interface PropsConteudo {
  alvo: React.RefObject<HTMLButtonElement | null>;
  cor: string;
  aoAprontar: () => void;
  aoTrocar: () => void;
}

function Conteudo({ alvo, ...resto }: PropsConteudo) {
  const visivel = useVisivel(alvo);
  return <BatomCena ativo={visivel} {...resto} />;
}
