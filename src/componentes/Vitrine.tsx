import { lazy, Suspense, useEffect, useState } from 'react';
import { podeUsar3D } from './ambiente';

const VitrineCena = lazy(() => import('./VitrineCena'));

/** Fundo 3D dos cupons. Os botões continuam em HTML, por cima. */
export default function Vitrine({ cores }: { cores: string[] }) {
  const [ligado, setLigado] = useState(false);
  useEffect(() => setLigado(podeUsar3D()), []);
  if (!ligado) return null;
  return (
    <Suspense fallback={null}>
      <VitrineCena cores={cores} natal={document.documentElement.classList.contains('natal')} />
    </Suspense>
  );
}
