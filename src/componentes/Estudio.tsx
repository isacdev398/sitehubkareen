import { useThree } from '@react-three/fiber';
import { useLayoutEffect } from 'react';
import * as THREE from 'three';

type Painel = [cor: string, forca: number, largura: number, altura: number, x: number, y: number, z: number];

// Cada cena tem a sua luz, como em um estúdio.
const luzes: Record<'batom' | 'vitrine', { fundo: string; paineis: Painel[] }> = {
  // Fios de luz verticais, que desenham o brilho do cilindro
  batom: {
    fundo: '#b8958e',
    paineis: [
      ['#fff8f2', 20, 1.1, 9, -5, 1.5, 4.5],
      ['#ffe9dd', 5, 3, 8, -7, 2, -1],
      ['#ffe3d6', 13, 0.8, 9, 6.5, 1, 1.5],
      ['#ffd9d2', 5, 7, 3, 0, 8, 2],
    ],
  },
  // Reflexos no alto e nas bordas: o meio da bola fica livre para o código
  vitrine: {
    fundo: '#efd8d2',
    paineis: [
      ['#fffaf6', 11, 3.2, 2.2, -4.6, 6.4, 4],
      ['#ffe3d6', 7, 1.2, 7, 6, 1, -4.5],
      ['#ffd9d2', 5, 7, 3, 0, 7, -2.5],
      ['#ffe9e4', 3, 8, 3, 0, -6, -4],
    ],
  },
};

export default function Estudio({ luz }: { luz: keyof typeof luzes }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);

  useLayoutEffect(() => {
    const sala = new THREE.Scene();
    const { fundo, paineis } = luzes[luz];
    sala.background = new THREE.Color(fundo);
    const descartar: { dispose(): void }[] = [];
    for (const [cor, forca, w, h, x, y, z] of paineis) {
      const geometria = new THREE.PlaneGeometry(w, h);
      const material = new THREE.MeshBasicMaterial({
        color: new THREE.Color(cor).multiplyScalar(forca),
        side: THREE.DoubleSide,
      });
      const malha = new THREE.Mesh(geometria, material);
      malha.position.set(x, y, z);
      malha.lookAt(0, 0, 0);
      sala.add(malha);
      descartar.push(geometria, material);
    }
    const pmrem = new THREE.PMREMGenerator(gl);
    const alvo = pmrem.fromScene(sala, 0.03);
    scene.environment = alvo.texture;
    pmrem.dispose();
    descartar.forEach((d) => d.dispose());
    invalidate();
    return () => {
      scene.environment = null;
      alvo.dispose();
    };
  }, [gl, scene, invalidate, luz]);

  return null;
}
