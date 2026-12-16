export interface Cupom {
  marca: string;
  codigo: string;
  /** Cor da bola ou do tom na paleta */
  cor: string;
  /** Marque em cores escuras, para o código ficar claro */
  textoClaro?: boolean;
}

// Para adicionar um cupom, copie uma linha e troque os dados.
export const cupons: Cupom[] = [
  { marca: 'Ollie', codigo: 'KAREEN', cor: '#f4d3c4' },
  { marca: 'Vizzela', codigo: 'KAREEN10', cor: '#ea9580' },
  { marca: 'BellaPhytus', codigo: 'KAREEN15', cor: '#cf9a6b' },
  { marca: 'Guava', codigo: 'KAREEN', cor: '#e87b8c' },
  { marca: 'Sallve', codigo: '10#KAREEN', cor: '#f5dfae' },
  { marca: 'BisYou', codigo: 'KAREEN10', cor: '#b0284b', textoClaro: true },
  { marca: 'Belas Garden', codigo: 'KAREEN10', cor: '#dba3b8' },
  { marca: 'Braé', codigo: 'KAREEN', cor: '#85492f', textoClaro: true },
  { marca: 'Dride', codigo: 'KAREEN15', cor: '#f0b394' },
];

/** Cores do batom 3D e o fundo da página que combina com cada uma. A primeira é a padrão. */
export const batons = [
  { cor: '#a81e42', fundo: '#f3bcb8' },
  { cor: '#7a1638', fundo: '#e3afbd' },
  { cor: '#b02f5f', fundo: '#f7c6d8' },
  { cor: '#9c3526', fundo: '#f6c5ae' },
];

export const links = {
  curso: 'https://pay.kiwify.com.br/nKdAXgQ?utm_source=ig&utm_medium=social&utm_content=link_in_bio',
  whatsapp:
    'https://api.whatsapp.com/send/?phone=5521966165151&text=Ol%C3%A1%21+Desejo+solicitar+um+or%C3%A7amento+de+publicidade+com+Kareen+Guimar%C3%A3es&type=phone_number&app_absent=0',
  email: 'assessoria@donnagency.com',
  instagram: 'https://instagram.com/kareenguimaraess',
  tiktok: 'https://www.tiktok.com/@kareenguimaraess',
  dev: 'https://isacsampa.github.io/Portiflio-isac.dev/',
};
