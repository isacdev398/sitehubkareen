import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { movimentoReduzido } from './ambiente';
import Estudio from './Estudio';

interface Props {
  cor: string;
  ativo: boolean;
  aoAprontar: () => void;
  /** A cor nova acabou de entrar na bala */
  aoTrocar: () => void;
}

const RECOLHIDO = -1.75;

/** Bala do batom: cilindro com a ponta arredondada e cortada na diagonal. */
function criarBala(raio: number, altura: number): THREE.BufferGeometry {
  const perfil: THREE.Vector2[] = [new THREE.Vector2(raio, 0)];
  const inicioPonta = altura - 0.5;
  perfil.push(new THREE.Vector2(raio, inicioPonta * 0.5));
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * (Math.PI / 2);
    // superelipse: topo mais chato que uma meia esfera
    const x = Math.pow(Math.cos(a), 0.62) * raio;
    const y = inicioPonta + Math.pow(Math.sin(a), 0.62) * 0.3;
    perfil.push(new THREE.Vector2(i === 18 ? 0.0001 : x, y));
  }
  const geometria = new THREE.LatheGeometry(perfil, 64);
  const pos = geometria.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < inicioPonta * 0.9) continue;
    const x = pos.getX(i);
    pos.setY(i, y - ((x / raio + 1) / 2) * 0.85 + 0.22);
  }
  geometria.computeVertexNormals();
  return geometria;
}

/** Tubo com as quinas levemente arredondadas. */
function criarTubo(raio: number, altura: number, quina: number): THREE.BufferGeometry {
  const p: THREE.Vector2[] = [new THREE.Vector2(0.0001, 0)];
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
    p.push(new THREE.Vector2(raio - quina + Math.cos(a) * quina, quina + Math.sin(a) * quina));
  }
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    p.push(new THREE.Vector2(raio - quina + Math.cos(a) * quina, altura - quina + Math.sin(a) * quina));
  }
  p.push(new THREE.Vector2(0.0001, altura));
  return new THREE.LatheGeometry(p, 64);
}

/** "Kareen" gravado em dourado na base, com a mesma fonte do título. */
function useGravacao(): THREE.CanvasTexture {
  const invalidate = useThree((s) => s.invalidate);
  const textura = useMemo(() => {
    const tela = document.createElement('canvas');
    tela.width = 1024;
    tela.height = 512;
    return new THREE.CanvasTexture(tela);
  }, []);
  useEffect(() => {
    let vivo = true;
    document.fonts.load('100px Yeseva').finally(() => {
      if (!vivo) return;
      const tela = textura.image as HTMLCanvasElement;
      const ctx = tela.getContext('2d')!;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 1024, 512);
      ctx.fillStyle = '#fff';
      ctx.font = '118px Yeseva, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const x of [256, 768]) {
        ctx.save();
        ctx.translate(x, 256);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText('Kareen', 0, 0);
        ctx.restore();
      }
      textura.anisotropy = 8;
      textura.needsUpdate = true;
      invalidate();
    });
    return () => {
      vivo = false;
      textura.dispose();
    };
  }, [textura, invalidate]);
  return textura;
}

function Modelo({ cor, aoAprontar, aoTrocar }: Omit<Props, 'ativo'>) {
  const calmo = useMemo(movimentoReduzido, []);
  const grupo = useRef<THREE.Group>(null!);
  const bala = useRef<THREE.Group>(null!);
  const material = useRef<THREE.MeshPhysicalMaterial>(null!);
  const gravacao = useGravacao();
  const invalidate = useThree((s) => s.invalidate);

  const pecas = useMemo(
    () => ({
      base: criarTubo(1, 2.25, 0.07),
      anel: criarTubo(1.03, 0.2, 0.05),
      gola: criarTubo(0.84, 1.15, 0.05),
      copo: criarTubo(0.7, 0.62, 0.04),
      bala: criarBala(0.6, 2.1),
    }),
    [],
  );
  useEffect(() => () => Object.values(pecas).forEach((g) => g.dispose()), [pecas]);

  const estado = useRef({ altura: calmo ? 0 : RECOLHIDO, vel: 0, descendo: false, giro: calmo ? 0.5 : -2.6, velGiro: 0, px: 0, py: 0, tempo: 0, quadros: 0 });
  const corAlvo = useRef(cor);

  // Cor nova: recolhe, troca dentro do estojo e sobe de novo
  useEffect(() => {
    if (corAlvo.current === cor) return;
    corAlvo.current = cor;
    if (calmo) {
      material.current.color.set(cor);
      aoTrocar();
      invalidate();
    } else {
      estado.current.descendo = true;
    }
  }, [cor, calmo, invalidate, aoTrocar]);

  useEffect(() => {
    if (calmo) return;
    const mover = (e: PointerEvent) => {
      estado.current.px = (e.clientX / innerWidth) * 2 - 1;
      estado.current.py = (e.clientY / innerHeight) * 2 - 1;
    };
    addEventListener('pointermove', mover, { passive: true });
    return () => removeEventListener('pointermove', mover);
  }, [calmo]);

  useFrame((_, delta) => {
    const e = estado.current;
    const dt = Math.min(delta, 1 / 30);
    e.quadros++;
    if (e.quadros === 2) aoAprontar();
    if (e.quadros < 2) invalidate();

    if (!calmo) {
      e.tempo += dt;
      const alvo = e.descendo ? RECOLHIDO : 0;
      if (e.tempo > 0.25) {
        e.vel += ((alvo - e.altura) * (e.descendo ? 90 : 34) - e.vel * (e.descendo ? 16 : 8.5)) * dt;
        e.altura += e.vel * dt;
      }
      if (e.descendo && e.altura < RECOLHIDO + 0.12) {
        material.current.color.set(corAlvo.current);
        aoTrocar();
        e.descendo = false;
        e.vel = 0;
      }
      const giroAlvo = 0.5 + scrollY * 0.007 + e.px * 0.55 + Math.sin(e.tempo * 0.6) * 0.22;
      e.velGiro += ((giroAlvo - e.giro) * 22 - e.velGiro * 8) * dt;
      e.giro += e.velGiro * dt;
    }
    bala.current.position.y = e.altura;
    // A bala gira dentro da base, como ao torcer um batom de verdade
    bala.current.rotation.y = e.altura * 1.5;
    grupo.current.rotation.set(0.16 + e.py * 0.1, e.giro, 0);
    grupo.current.position.y = -2.55 + (calmo ? 0 : Math.sin(e.tempo * 0.9) * 0.06);
  });

  return (
    <group rotation={[0, 0, -0.2]}>
      <group ref={grupo}>
        <mesh geometry={pecas.base}>
          <meshPhysicalMaterial color="#4a0c22" roughness={0.22} clearcoat={1} clearcoatRoughness={0.06} />
        </mesh>
        <mesh position={[0, 1.1, 0]} rotation={[0, 0.95, 0]}>
          <cylinderGeometry args={[1.004, 1.004, 2, 64, 1, true]} />
          <meshStandardMaterial color="#e6bd74" metalness={1} roughness={0.25} alphaMap={gravacao} transparent />
        </mesh>
        <mesh geometry={pecas.anel} position={[0, 2.18, 0]}>
          <meshStandardMaterial color="#e0b468" metalness={1} roughness={0.2} />
        </mesh>
        <mesh geometry={pecas.gola} position={[0, 2.3, 0]}>
          <meshStandardMaterial color="#e6bd74" metalness={1} roughness={0.16} />
        </mesh>
        <group ref={bala}>
          <mesh geometry={pecas.copo} position={[0, 3.05, 0]}>
            <meshStandardMaterial color="#e0b468" metalness={1} roughness={0.24} />
          </mesh>
          <mesh geometry={pecas.bala} position={[0, 3.3, 0]}>
            <meshPhysicalMaterial ref={material} color={corAlvo.current} roughness={0.36} clearcoat={0.55} clearcoatRoughness={0.3} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Afasta a câmera em colunas estreitas, para o batom nunca ser cortado. */
function Enquadrar() {
  const camera = useThree((s) => s.camera);
  const { width, height } = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    camera.position.z = 17.2 * Math.max(1, 0.6 / (width / height));
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, width, height, invalidate]);
  return null;
}

export default function BatomCena({ cor, ativo, aoAprontar, aoTrocar }: Props) {
  const calmo = useMemo(movimentoReduzido, []);
  // No celular o quadro é pequeno, mas cresce na abertura: precisa de mais pontos
  const nitidez = useMemo(() => (innerWidth < 1240 ? 4.5 : Math.min(2.5, Math.max(1.75, devicePixelRatio))), []);
  return (
    <Canvas
      aria-hidden="true"
      dpr={nitidez}
      frameloop={calmo ? 'demand' : ativo ? 'always' : 'never'}
      camera={{ fov: 22, position: [0, 0.1, 17.2], near: 5, far: 80 }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping }}
      style={{ pointerEvents: 'none' }}
    >
      <Enquadrar />
      <Estudio luz="batom" />
      <Modelo cor={cor} aoAprontar={aoAprontar} aoTrocar={aoTrocar} />
    </Canvas>
  );
}
