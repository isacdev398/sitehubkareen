import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { movimentoReduzido } from './ambiente';
import Estudio from './Estudio';

interface Celula {
  x: number;
  y: number;
  lado: number;
  botao: HTMLElement;
  codigo: HTMLElement;
}

const FOV = 20;
const FIO = 24;

/** Câmera em que 1 unidade vale 1 pixel da página, para o 3D casar com os botões. */
function CameraEmPixels() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  useLayoutEffect(() => {
    const z = height / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    camera.position.set(0, 0, z);
    camera.near = z * 0.5;
    camera.far = z * 1.5;
    camera.updateProjectionMatrix();
  }, [camera, width, height]);
  return null;
}

/** Lê do HTML onde fica cada cupom. */
function useCelulas(caixa: HTMLElement): Celula[] {
  const { width, height } = useThree((s) => s.size);
  const [celulas, setCelulas] = useState<Celula[]>([]);
  useLayoutEffect(() => {
    const medir = () => {
      const c = caixa.getBoundingClientRect();
      setCelulas(
        [...caixa.querySelectorAll<HTMLElement>('[data-copiar]')].map((botao) => {
          const r = botao.querySelector('.tom')!.getBoundingClientRect();
          return {
            x: r.left + r.width / 2 - c.left - c.width / 2,
            y: c.height / 2 - (r.top + r.height / 2 - c.top),
            lado: r.width,
            botao,
            codigo: botao.querySelector<HTMLElement>('.codigo')!,
          };
        }),
      );
    };
    medir();
    document.fonts.ready.then(medir);
  }, [caixa, width, height]);
  return celulas;
}

/** Granulado fino de pó compacto. */
function criarGranulado(): THREE.DataTexture {
  const n = 128;
  const dados = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) dados.fill(150 + Math.random() * 105, i * 4, i * 4 + 3).fill(255, i * 4 + 3, i * 4 + 4);
  const t = new THREE.DataTexture(dados, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

/** Tom da paleta: quadrado de quinas redondas com a borda macia. */
function criarPlaca(lado: number): THREE.BufferGeometry {
  const borda = 3;
  const m = lado / 2 - borda;
  const r = Math.min(14, lado * 0.14) - borda;
  const f = new THREE.Shape();
  f.moveTo(-m + r, -m);
  f.lineTo(m - r, -m).absarc(m - r, -m + r, r, -Math.PI / 2, 0, false);
  f.lineTo(m, m - r).absarc(m - r, m - r, r, 0, Math.PI / 2, false);
  f.lineTo(-m + r, m).absarc(-m + r, m - r, r, Math.PI / 2, Math.PI, false);
  f.lineTo(-m, -m + r).absarc(-m + r, -m + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(f, { depth: 12, bevelEnabled: true, bevelThickness: borda, bevelSize: borda, bevelSegments: 5, curveSegments: 10 });
  g.translate(0, 0, -6);
  // Textura em pixels: o granulado fica do mesmo tamanho em qualquer tela
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 100, uv.getY(i) / 100);
  return g;
}

interface Movimento {
  z: number;
  vz: number;
  x: number;
  vx: number;
  fundo: number;
  vfundo: number;
}

function Pecas({ cores, natal, caixa }: { cores: string[]; natal: boolean; caixa: HTMLElement }) {
  const calmo = useMemo(movimentoReduzido, []);
  const invalidate = useThree((s) => s.invalidate);
  const celulas = useCelulas(caixa);
  const pivos = useRef<(THREE.Group | null)[]>([]);
  const mov = useRef<Movimento[]>(
    // Começa no lugar e ganha um empurrão: assim a troca do CSS pelo 3D não dá pulo
    cores.map((_, i) => ({ z: 0, vz: calmo ? 0 : (i % 2 ? -1 : 1) * (1.3 + (i % 3) * 0.4), x: 0, vx: calmo ? 0 : -1.6, fundo: 0, vfundo: 0 })),
  );
  const quadros = useRef(0);
  const lado = celulas[0]?.lado ?? 0;
  const granulado = useMemo(() => (natal ? null : criarGranulado()), [natal]);
  const placa = useMemo(() => (natal || !lado ? null : criarPlaca(lado)), [natal, lado]);
  useEffect(() => () => placa?.dispose(), [placa]);
  useEffect(() => () => granulado?.dispose(), [granulado]);

  useEffect(() => {
    if (!celulas.length) return;

    const tocar = (e: Event) => {
      const i = celulas.findIndex((c) => c.botao === e.target);
      if (i < 0 || calmo) return;
      mov.current[i].vz += natal ? 3.4 : 0;
      mov.current[i].vfundo -= natal ? 0 : 260;
      invalidate();
    };
    // O dedo ou o mouse empurra o que estiver por perto
    let antes: { x: number; y: number; t: number } | null = null;
    const empurrar = (e: PointerEvent) => {
      const r = caixa.getBoundingClientRect();
      const p = { x: e.clientX - r.left - r.width / 2, y: r.height / 2 - (e.clientY - r.top), t: e.timeStamp };
      if (antes && p.t > antes.t) {
        const vx = THREE.MathUtils.clamp((p.x - antes.x) / (p.t - antes.t), -2, 2);
        const vy = THREE.MathUtils.clamp((p.y - antes.y) / (p.t - antes.t), -2, 2);
        celulas.forEach((c, i) => {
          const perto = Math.max(0, 1 - Math.hypot(p.x - c.x, p.y - c.y) / (c.lado * 0.8));
          mov.current[i].vz += vx * perto * (natal ? 0.55 : 0.25);
          mov.current[i].vx -= vy * perto * (natal ? 0.35 : 0.25);
        });
        invalidate();
      }
      antes = p;
    };
    let rolagem = scrollY;
    const rolar = () => {
      const d = THREE.MathUtils.clamp(scrollY - rolagem, -40, 40);
      rolagem = scrollY;
      mov.current.forEach((m, i) => {
        m.vx += d * 0.018;
        m.vz += d * 0.006 * (i % 2 ? -1 : 1);
      });
      invalidate();
    };
    caixa.addEventListener('cupom-copiado', tocar);
    if (!calmo) {
      caixa.addEventListener('pointermove', empurrar, { passive: true });
      addEventListener('scroll', rolar, { passive: true });
    }
    invalidate();
    return () => {
      caixa.removeEventListener('cupom-copiado', tocar);
      caixa.removeEventListener('pointermove', empurrar);
      removeEventListener('scroll', rolar);
    };
  }, [celulas, caixa, calmo, natal, invalidate]);

  useFrame((_, delta) => {
    if (!celulas.length) return;
    quadros.current++;
    if (quadros.current === 3) caixa.classList.add('com-3d');
    const solto = !calmo && quadros.current > 3;
    let energia = quadros.current < 5 ? 1e3 : 0;

    // Passos curtos: o balanço fica igual em telas de 60 e 120 Hz
    const total = Math.min(delta, 1 / 20);
    const passos = Math.ceil(total / (1 / 120));
    const dt = total / passos;
    celulas.forEach((c, i) => {
      const m = mov.current[i];
      const g = pivos.current[i];
      if (!g) return;
      if (solto) {
        for (let p = 0; p < passos; p++) {
          m.vz += (-m.z * 46 - m.vz * 1.9) * dt;
          m.z += m.vz * dt;
          m.vx += (-m.x * 46 - m.vx * 2.1) * dt;
          m.x += m.vx * dt;
          m.vfundo += (-m.fundo * 320 - m.vfundo * 18) * dt;
          m.fundo += m.vfundo * dt;
        }
        m.z = THREE.MathUtils.clamp(m.z, -0.45, 0.45);
        m.x = THREE.MathUtils.clamp(m.x, -0.45, 0.45);
        energia += Math.abs(m.z) + Math.abs(m.x) + (Math.abs(m.vz) + Math.abs(m.vx)) * 0.1 + Math.abs(m.fundo) * 0.02;
      }
      g.rotation.set(m.x, natal ? 0 : m.z, natal ? m.z : 0);
      g.position.z = natal ? 0 : m.fundo - 9;
      // O código acompanha a peça
      if (natal) {
        const haste = c.lado / 2 + FIO;
        c.codigo.style.transform = `translate(${(haste * Math.sin(m.z)).toFixed(2)}px,${(-haste * (1 - Math.cos(m.z))).toFixed(2)}px) rotate(${(-m.z).toFixed(4)}rad)`;
      } else {
        c.codigo.style.transform = `perspective(600px) rotateX(${(-m.x).toFixed(4)}rad) rotateY(${m.z.toFixed(4)}rad)`;
      }
    });
    // Parado, não desenha mais nada: poupa bateria
    if (energia > 0.004 * celulas.length) invalidate();
  });

  return celulas.map((c, i) => {
    const r = c.lado / 2;
    const cor = cores[i];
    return natal ? (
      <group key={i} ref={(g) => void (pivos.current[i] = g)} position={[c.x, c.y + r + FIO, 0]}>
        <mesh position={[0, -FIO / 2, 0]}>
          <cylinderGeometry args={[0.8, 0.8, FIO, 6]} />
          <meshStandardMaterial color="#e6bd74" metalness={1} roughness={0.3} />
        </mesh>
        <mesh position={[0, -FIO + r * 0.15, 0]}>
          <torusGeometry args={[r * 0.07, r * 0.018, 10, 24]} />
          <meshStandardMaterial color="#e6bd74" metalness={1} roughness={0.2} />
        </mesh>
        <mesh position={[0, -FIO + r * 0.01, 0]}>
          <cylinderGeometry args={[r * 0.17, r * 0.19, r * 0.17, 32]} />
          <meshStandardMaterial color="#e0b468" metalness={1} roughness={0.22} />
        </mesh>
        <mesh position={[0, -FIO - r, 0]}>
          <sphereGeometry args={[r, 48, 32]} />
          <meshPhysicalMaterial color={cor} roughness={0.34} clearcoat={1} clearcoatRoughness={0.04} />
        </mesh>
      </group>
    ) : (
      <group key={i} ref={(g) => void (pivos.current[i] = g)} position={[c.x, c.y, 0]}>
        {placa && (
          <mesh geometry={placa}>
            <meshStandardMaterial color={cor} roughness={0.85} bumpMap={granulado} bumpScale={1.5} />
          </mesh>
        )}
      </group>
    );
  });
}

export default function VitrineCena({ cores, natal }: { cores: string[]; natal: boolean }) {
  const [caixa, setCaixa] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('.caixa');
    setCaixa(el);
    return () => el?.classList.remove('com-3d');
  }, []);
  if (!caixa) return null;
  return (
    <Canvas
      aria-hidden="true"
      dpr={[1, 2]}
      frameloop="demand"
      camera={{ fov: FOV }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping }}
      style={{ pointerEvents: 'none' }}
      resize={{ scroll: false }}
    >
      <CameraEmPixels />
      <Estudio luz="vitrine" />
      <Pecas cores={cores} natal={natal} caixa={caixa} />
    </Canvas>
  );
}
