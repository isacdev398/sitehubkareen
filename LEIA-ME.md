# Site Kareen Guimarães

Astro, React, TypeScript e Three.js (React Three Fiber).

- Ver no computador: `npm install` (uma vez) e `npm run dev`, depois abrir http://localhost:4321
- Gerar a versão para publicar: `npm run build` (o site pronto fica em `dist`)
- Cupons, cores do batom e do fundo, e links: `src/dados.ts`
- Batom 3D: `src/componentes/BatomCena.tsx`
- Abertura com o batom pintando: `src/abertura.ts` (os tempos ficam no começo). Aparece sempre que a página inicial é aberta ou recarregada, menos na volta dos cupons
- Tinta da abertura (relevo, brilho, borrão): `src/tinta.ts`
- Troca de página: começo de `src/estilos/base.css`, `inicio.css` e `cupons.css`
- Cupons 3D: `src/componentes/VitrineCena.tsx`
- Luz das cenas: `src/componentes/Estudio.tsx`
- Natal: automático de 1º de dezembro a 6 de janeiro. Para desligar antes, tire `class="natal"` em `src/layouts/Base.astro`
