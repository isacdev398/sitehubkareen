// Abertura da página inicial: o batom 3D entra, pinta a tela e a tinta se junta até virar o botão do curso.
// Roda sempre que a página é aberta ou recarregada, menos na volta dos cupons. Toque, tecla ou rolagem aceleram.
import { criarTinta } from './tinta';

const raiz = document.documentElement;
const cortina = document.querySelector<HTMLElement>('.cortina');

const ESPERA_MAXIMA = 2600; // sem 3D até aqui, a tinta passa sozinha
const ENTRADA = 0.85;
const PREPARO = 0.34;
const PASSADA = 0.29;
const JUNTA = 1.25; // a tinta se recolhe para o botão
const POUSO = 1;
const PONTA = { x: 0.53, y: 0.12 }; // onde fica a ponta do batom dentro do quadro 3D

interface Pose {
  x: number;
  y: number;
  escala: number;
  giro: number;
}

const limitar = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (t: number) => t * t * (3 - 2 * t);
const chegada = (t: number) => 1 - Math.pow(1 - t, 3);
const vaiVem = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const misturar = (a: Pose, b: Pose, t: number): Pose => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  escala: a.escala + (b.escala - a.escala) * t,
  giro: a.giro + (b.giro - a.giro) * t,
});

/** Desenha o nome da cortina em um canvas, no mesmo lugar, para a tinta poder borrar as letras. */
function copiarNome(nome: HTMLElement, L: number, A: number): HTMLCanvasElement {
  const tela = document.createElement('canvas');
  const dpr = Math.min(devicePixelRatio, 2);
  tela.width = L * dpr;
  tela.height = A * dpr;
  const ctx = tela.getContext('2d')!;
  const estilo = getComputedStyle(nome);
  const r = nome.getBoundingClientRect();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = estilo.color;
  ctx.font = `${estilo.fontSize} ${estilo.fontFamily}`;
  ctx.letterSpacing = estilo.letterSpacing;
  ctx.fillText(nome.textContent!, r.left, r.top + ctx.measureText('K').fontBoundingBoxAscent);
  return tela;
}

function abrir(cortina: HTMLElement, batom: HTMLElement | null) {
  const L = innerWidth;
  const A = innerHeight;
  const tela = cortina.querySelector('canvas')!;
  const nome = cortina.querySelector('span')!;
  const alvo = document.querySelector<HTMLElement>('.curso a')!;

  // Tamanho fixo: no celular, a tela pode crescer enquanto o batom passa pela borda
  tela.style.width = `${L}px`;
  tela.style.height = `${A}px`;

  const passadas = limitar(Math.round(A / 175), 4, 6);
  const faixa = A / passadas;
  const arco = Math.min(faixa * 0.55, L * 0.12);

  /** Posição da ponta do batom. u = 0 no começo da primeira passada, 1 no começo da segunda... */
  function ponto(u: number): { x: number; y: number } {
    const i = Math.min(passadas - 1, Math.floor(Math.max(u, 0)));
    const f = limitar(u - i);
    const avanco = (1 - Math.cos(Math.PI * f)) / 2;
    const lado = i % 2 ? 1 - avanco : avanco;
    // Desce para a próxima faixa na curva, quase toda fora da tela
    const descida = (i < passadas - 1 ? suave(limitar((f - 0.72) / 0.28)) / 2 : 0) - (i > 0 ? (1 - suave(limitar(f / 0.28))) / 2 : 0);
    // Cada traço é um arco de braço, com amplitude um pouco diferente do anterior
    const curva = (1 - Math.pow(lado * 2 - 1, 2)) * arco * (1 + 0.35 * Math.sin(i * 2.3 + 1));
    const tremor = Math.sin(u * 5.3 + 0.7) * faixa * 0.05;
    return { x: (lado * 1.36 - 0.18) * L, y: (i + 0.62 + descida) * faixa - curva + tremor + (0.5 - lado) * faixa * 0.3 };
  }

  const cores = {
    tinta: getComputedStyle(raiz).getPropertyValue('--batom').trim(),
    fundo: getComputedStyle(cortina).backgroundColor,
    letra: getComputedStyle(nome).color,
  };
  let tinta: ReturnType<typeof criarTinta> = null;
  try {
    tinta = criarTinta({ tela, L, A, passadas, meiaLargura: faixa * 0.74, ponto, nome: copiarNome(nome, L, A), cores });
  } catch (erro) {
    console.warn(erro);
  }
  // Sem placa de vídeo para a tinta: a cortina só se abre
  if (!tinta) return dissolver();

  const casa = batom?.getBoundingClientRect();
  const escala = casa ? Math.max(1.1, Math.min((A * 0.62) / casa.height, (L * 1.05) / casa.width)) : 1;
  const repouso: Pose = casa ? { x: casa.left + casa.width * PONTA.x, y: casa.top + casa.height * PONTA.y, escala: 1, giro: 0 } : { x: 0, y: 0, escala: 1, giro: 0 };
  const embaixo: Pose = { x: L / 2, y: A * 1.08, escala, giro: 14 };
  const centro: Pose = { x: L / 2, y: A * 0.2, escala, giro: 0 };

  function posar(p: Pose) {
    batom!.style.transform = `translate3d(${p.x - repouso.x}px,${p.y - repouso.y}px,0) rotate(${p.giro}deg) scale(${p.escala})`;
  }
  /** De perto da tela, com o corpo do batom deitando para trás do movimento. */
  function pintando(u: number): Pose {
    const p = ponto(u);
    const a = ponto(u - 0.05);
    const b = ponto(u + 0.05);
    return { ...p, escala: escala * 1.35, giro: 10 + limitar(((b.x - a.x) / L) * 110, -20, 20) };
  }

  if (batom) {
    batom.style.transformOrigin = `${PONTA.x * 100}% ${PONTA.y * 100}%`;
    batom.style.transition = 'none';
    posar(embaixo);
    raiz.classList.add('com-batom');
  }

  const inicioTinta = ENTRADA + PREPARO;
  const fimTinta = inicioTinta + passadas * PASSADA;
  const inicioJunta = fimTinta - 0.12;
  let tempo = batom ? 0 : inicioTinta;
  let ritmo = 1;
  let antes: number | undefined;
  const acelerar = () => (ritmo = 3.5);
  const gestos = ['pointerdown', 'wheel', 'keydown', 'touchmove'] as const;
  gestos.forEach((g) => addEventListener(g, acelerar, { passive: true }));

  function quadro(agora: number) {
    // Um engasgo do aparelho atrasa a cena, mas não corta um pedaço dela
    tempo += Math.min((agora - (antes ?? agora)) / 1000, 1 / 24) * ritmo;
    antes = agora;

    const u = (tempo - inicioTinta) / PASSADA;
    const pouso = limitar((tempo - fimTinta) / POUSO);
    let pose = repouso;
    if (batom) {
      if (tempo < ENTRADA) pose = misturar(embaixo, centro, chegada(tempo / ENTRADA));
      else if (u < 0) pose = misturar(centro, pintando(0), suave((tempo - ENTRADA) / PREPARO));
      else if (!pouso) pose = pintando(u);
      else pose = misturar(pintando(passadas), repouso, vaiVem(pouso));
      posar(pose);
    }

    const junta = limitar((tempo - inicioJunta) / JUNTA);
    if (tinta) {
      const r = alvo.getBoundingClientRect();
      tinta.desenhar({
        ate: limitar(u, 0, passadas),
        junta: vaiVem(junta),
        botao: { x: r.left, y: r.top, w: r.width, h: r.height },
        batom: {
          x: pose.x,
          y: pose.y,
          giro: ((pose.giro + 11) * Math.PI) / 180,
          corpo: (casa?.height ?? 0) * 0.6 * pose.escala,
          raio: (casa ? Math.min(casa.width, casa.height * 0.62) : 0) * 0.2 * pose.escala,
          sombra: batom ? 0.5 * (1 - pouso) : 0,
        },
      });
      // A tinta já tem a forma e a cor do botão: troca um pelo outro
      if (junta === 1) {
        const t = tinta;
        tinta = null;
        cortina.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).finished.then(() => {
          t.soltar();
          cortina.remove();
        });
      }
    }
    // As animações da foto e do nome começam quando eles aparecem
    if (junta > 0.3) raiz.classList.remove('espera');
    if (junta < 1 || (batom && pouso < 1)) return void requestAnimationFrame(quadro);

    gestos.forEach((g) => removeEventListener(g, acelerar));
    batom?.removeAttribute('style');
    raiz.classList.remove('espera', 'com-batom');
    setTimeout(encerrar, 260);
  }
  cortina.classList.add('pintando');
  requestAnimationFrame(quadro);
}

function dissolver() {
  raiz.classList.remove('espera');
  cortina!.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, easing: 'ease-out', fill: 'forwards' }).finished.then(encerrar);
}

function encerrar() {
  raiz.classList.remove('abrindo', 'espera', 'com-batom');
  cortina?.remove();
}

if (cortina && raiz.classList.contains('abrindo')) {
  let comecou = false;
  const comecar = async () => {
    if (comecou) return;
    comecou = true;
    cortina.classList.add('no-ar');
    await document.fonts.load('100px Yeseva').catch(() => {});
    abrir(cortina, document.querySelector<HTMLElement>('.batom.pronto'));
  };
  if (document.querySelector('.batom.pronto')) comecar();
  else {
    document.addEventListener('batom-pronto', comecar, { once: true });
    // Aba aberta em segundo plano: só conta o tempo quando a pessoa olhar para ela
    const contar = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', contar);
      setTimeout(comecar, ESPERA_MAXIMA);
    };
    document.addEventListener('visibilitychange', contar);
    contar();
    // Quem toca enquanto carrega não quer esperar
    addEventListener('pointerdown', comecar, { once: true });
  }
} else cortina?.remove();
