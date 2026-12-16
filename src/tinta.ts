// Tinta de batom em WebGL: uma pincelada curva com relevo, brilho e falhas.
// Passo 1 desenha a espessura da tinta ao longo do caminho. Passo 2 ilumina essa espessura.

export interface Caixa {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Quadro {
  /** Até onde a tinta já foi, em passadas */
  ate: number;
  /** 0 = tela coberta, 1 = a tinta toda juntou no botão */
  junta: number;
  botao: Caixa;
  /** Ponta do batom, inclinação em radianos, tamanho do corpo e força da sombra */
  batom: { x: number; y: number; giro: number; corpo: number; raio: number; sombra: number };
}

const RUIDO = `
float hash(vec2 p){uvec2 q=uvec2(ivec2(p)+32768)*uvec2(1597334677u,3812015801u);uint n=(q.x^q.y)*1597334677u;return float(n>>8)/16777215.;}
float ruido(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}`;

const V_FAIXA = `#version 300 es
layout(location=0) in vec2 a_pos;layout(location=1) in vec4 a_fita;layout(location=2) in vec2 a_dir;
uniform vec2 u_tela;out vec4 fita;out vec2 dir;out vec2 pos;
void main(){fita=a_fita;dir=a_dir;pos=a_pos;gl_Position=vec4(a_pos.x/u_tela.x*2.-1.,1.-a_pos.y/u_tela.y*2.,0,1);}`;

// fita = (distância percorrida, lado de -1 a 1, meia largura, número da passada)
const F_FAIXA = `#version 300 es
precision highp float;
in vec4 fita;in vec2 dir;in vec2 pos;out vec4 cor;
uniform vec2 u_tela;uniform float u_cabeca;uniform sampler2D u_nome;
${RUIDO}
void main(){
  float u=fita.x,v=fita.y,m=fita.z;
  // As estrias ondulam de leve: a mão não anda em linha reta
  float w=v+(ruido(vec2(u/210.,v*1.3))-.5)*.16;
  float atras=u_cabeca-u-m*(1.-sqrt(max(0.,1.-v*v)))*.75-(ruido(vec2(w*7.,u/160.))-.5)*m*.3;
  float lado=v>0.?41.:7.;
  float borda=1.-abs(v)-.03-.13*ruido(vec2(u/120.,lado))-.05*ruido(vec2(u/23.,lado+3.));
  float cobre=smoothstep(0.,5.,atras)*smoothstep(0.,2.5/m,borda);
  // Perto da borda o batom falha, como na pele
  float fio=ruido(vec2(w*19.,u/260.))*.65+ruido(vec2(w*47.,u/120.))*.35;
  float seco=smoothstep(.34,.02,borda)*smoothstep(.35,.75,ruido(vec2(u/300.,lado+9.)));
  cobre*=1.-smoothstep(.5,.62,fio)*seco;
  float h=.5
    +.55*(ruido(vec2(w*2.6,u/520.))-.5)
    +.42*(ruido(vec2(w*7.5,u/340.))-.5)
    +.2*(ruido(vec2(w*21.,u/230.))-.5)
    +.05*(ruido(vec2(w*52.,u/90.))-.5)
    +.16*(ruido(pos/46.)-.5);
  h+=.34*exp(-pow((borda-.06)/.055,2.));      // a tinta empurrada se acumula na borda
  h+=.5*exp(-max(atras,0.)/(m*.16));          // e na frente do batom
  // As letras do nome borram no sentido do traço
  float nome=0.;
  for(int i=0;i<16;i++){float k=(float(i)+hash(pos*3.))/16.;nome+=texture(u_nome,(pos-dir*k*m*2.6*(.25+fio))/u_tela).a*(1.-k*.75);}
  nome=nome/6.5*smoothstep(.3,.62,fio+.1);
  cor=vec4(max(h,.06),nome,1.,1.)*cobre;
}`;

const V_TELA = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const F_TELA = `#version 300 es
precision highp float;
out vec4 saida;
uniform sampler2D u_faixa,u_nome;uniform vec2 u_tela;uniform float u_dpr,u_junta,u_alcance;
uniform vec3 u_tinta,u_fundo,u_letra;uniform vec4 u_botao,u_batom;uniform vec2 u_sombra;
${RUIDO}
// Distância até o botão, com cada canto no seu raio
float caixa(vec2 p){p-=u_botao.xy;vec2 b=u_botao.zw;
  float r=p.x>0.?(p.y>0.?32.:min(90.,b.y)):10.;r=min(r,min(b.x,b.y));
  vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
float contorno(vec2 p){float resta=1.-u_junta;
  float onda=(ruido(p/115.+3.)-.5)*150.+(ruido(p/44.)-.5)*46.+(ruido(p/15.)-.5)*9.;
  // Escorre: as pontas ficam mais compridas na vertical
  onda+=(ruido(vec2(p.x/27.,p.y/240.))-.5)*80.;
  return caixa(p)+onda*smoothstep(0.,.2,resta)*min(1.,.35+resta)-u_alcance*resta;}
// Espessura final: a pincelada, arredondada no contorno
float altura(vec2 p){
  vec4 f=texture(u_faixa,vec2(p.x,u_tela.y-p.y)/u_tela);
  float h=f.r+(1.-f.a)*.5*smoothstep(0.,.25,u_junta);
  if(u_junta>0.){float d=-contorno(p);h=h*smoothstep(0.,16.,d)+.3*smoothstep(0.,9.,d)*exp(-d/13.);}
  return h*(1.-smoothstep(.9,1.,u_junta));}
void main(){
  vec2 p=vec2(gl_FragCoord.x,u_tela.y*u_dpr-gl_FragCoord.y)/u_dpr;
  vec4 f=texture(u_faixa,vec2(p.x,u_tela.y-p.y)/u_tela);
  float cheio=max(f.a,smoothstep(.0,.2,u_junta));
  float h=altura(p);
  vec2 g=vec2(altura(p+vec2(1.5,0))-altura(p-vec2(1.5,0)),altura(p+vec2(0,1.5))-altura(p-vec2(0,1.5)))/3.;
  vec3 n=normalize(vec3(-g*15.,1.));
  // Mesma luz do batom 3D: alta, à esquerda, com um fio mais frio à direita
  vec3 l1=normalize(vec3(-.5,-.62,.62)),l2=normalize(vec3(.75,-.1,.5));
  float dif=max(dot(n,l1),0.);
  float b1=max(dot(n,normalize(l1+vec3(0,0,1))),0.),b2=max(dot(n,normalize(l2+vec3(0,0,1))),0.);
  float plano=smoothstep(.9,1.,u_junta);
  vec3 t=u_tinta*u_tinta;                       // conta de luz em espaço quase linear
  vec3 tinta=t*(.1+1.32*dif);
  tinta=mix(tinta,t*.3,smoothstep(.5,.08,h)*.7*(1.-plano));   // sulcos mais fundos
  tinta=mix(tinta,u_letra*u_letra*(.5+dif),clamp(f.g,0.,1.)*.9*(1.-smoothstep(0.,.5,u_junta)));
  tinta+=vec3(1.,.86,.84)*(pow(b1,110.)*.5+pow(b1,24.)*.035)*(1.-plano);
  tinta+=vec3(1.,.72,.76)*pow(b2,50.)*.1*(1.-plano);
  tinta=mix(tinta,t,plano);
  // Papel de fundo com o nome e a sombra que a tinta faz nele
  float nome=texture(u_nome,p/u_tela).a;
  vec3 fundo=mix(u_fundo,u_letra,nome);fundo*=fundo;
  float s=0.;for(int i=1;i<=4;i++)s+=texture(u_faixa,vec2(p.x-2.*float(i),u_tela.y-p.y+2.6*float(i))/u_tela).a;
  fundo*=1.-s*.25*.34*(1.-f.a);
  vec3 c=mix(fundo,tinta,cheio);
  float a=1.;
  // Sombra do batom sobre o que estiver embaixo
  vec2 q=p-u_batom.xy-vec2(20.,26.),e=vec2(-sin(u_batom.z),cos(u_batom.z));
  float k=clamp(dot(q,e),u_batom.w*.2,u_batom.w);
  float sb=smoothstep(u_sombra.x*1.75,u_sombra.x*.35,length(q-e*k))*u_sombra.y;
  if(u_junta>0.){
    float d=contorno(p);
    a=1.-smoothstep(-.7,.7,d);
    float sd=contorno(p-vec2(5.,9.));
    float sombra=.38*(1.-smoothstep(-6.,20.,sd))*(1.-plano);
    sombra=1.-(1.-sombra)*(1.-sb);
    c=mix(c,c*.42,sb);
    c=sqrt(c);
    saida=vec4(c*a+vec3(.2,.03,.08)*sombra*(1.-a),a+sombra*(1.-a));
    return;
  }
  c=mix(c,c*.42,sb);
  saida=vec4(sqrt(c),1.);
}`;

function programa(gl: WebGL2RenderingContext, v: string, f: string): WebGLProgram {
  const p = gl.createProgram()!;
  for (const [tipo, fonte] of [
    [gl.VERTEX_SHADER, v],
    [gl.FRAGMENT_SHADER, f],
  ] as const) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const motivo = gl.getAttachedShaders(p)!.map((s) => gl.getShaderInfoLog(s)).join('\n');
    throw new Error(`Tinta: ${gl.getProgramInfoLog(p)} ${motivo}`);
  }
  return p;
}

/** "rgb(…)" do navegador para 0 a 1. */
function lerCor(css: string): [number, number, number] {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r / 255, g / 255, b / 255];
}

interface Opcoes {
  tela: HTMLCanvasElement;
  L: number;
  A: number;
  passadas: number;
  meiaLargura: number;
  ponto: (u: number) => { x: number; y: number };
  /** Canvas com o nome desenhado, transparente em volta */
  nome: HTMLCanvasElement;
  cores: { tinta: string; fundo: string; letra: string };
}

/** Devolve a função que desenha um quadro, ou null se o aparelho não der conta. */
export function criarTinta({ tela, L, A, passadas, meiaLargura, ponto, nome, cores }: Opcoes): { desenhar(q: Quadro): void; soltar(): void } | null {
  const gl = tela.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;

  const dpr = Math.min(devicePixelRatio, 1.5);
  tela.width = Math.round(L * dpr);
  tela.height = Math.round(A * dpr);

  const pFaixa = programa(gl, V_FAIXA, F_FAIXA);
  const pTela = programa(gl, V_TELA, F_TELA);

  // Fita ao longo do caminho
  const POR_PASSADA = 72;
  const total = passadas * POR_PASSADA;
  const dados: number[] = [];
  const distancias: number[] = [];
  let distancia = 0;
  let antes = ponto(0);
  for (let i = 0; i <= total; i++) {
    const u = i / POR_PASSADA;
    const p = ponto(u);
    const a = ponto(Math.max(0, u - 0.01));
    const b = ponto(Math.min(passadas, u + 0.01));
    const t = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const dx = (b.x - a.x) / t;
    const dy = (b.y - a.y) / t;
    distancia += Math.hypot(p.x - antes.x, p.y - antes.y);
    distancias.push(distancia);
    antes = p;
    for (const lado of [-1, 1]) {
      dados.push(p.x - dy * meiaLargura * lado, p.y + dx * meiaLargura * lado, distancia, lado, meiaLargura, u, dx, dy);
    }
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dados), gl.STATIC_DRAW);
  [
    [0, 2, 0],
    [1, 4, 8],
    [2, 2, 24],
  ].forEach(([i, n, o]) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o);
  });

  const textura = (unidade: number) => {
    gl.activeTexture(gl.TEXTURE0 + unidade);
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  textura(0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, nome);
  const espessura = textura(1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, tela.width, tela.height, 0, gl.RGBA, gl.HALF_FLOAT, null);
  const quadro = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, quadro);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, espessura, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;

  const u = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  gl.viewport(0, 0, tela.width, tela.height);
  gl.useProgram(pFaixa);
  gl.uniform2f(u(pFaixa, 'u_tela'), L, A);
  gl.uniform1i(u(pFaixa, 'u_nome'), 0);
  const cabeca = u(pFaixa, 'u_cabeca');
  gl.useProgram(pTela);
  gl.uniform1i(u(pTela, 'u_nome'), 0);
  gl.uniform1i(u(pTela, 'u_faixa'), 1);
  gl.uniform2f(u(pTela, 'u_tela'), L, A);
  gl.uniform1f(u(pTela, 'u_dpr'), dpr);
  gl.uniform3fv(u(pTela, 'u_tinta'), lerCor(cores.tinta));
  gl.uniform3fv(u(pTela, 'u_fundo'), lerCor(cores.fundo));
  gl.uniform3fv(u(pTela, 'u_letra'), lerCor(cores.letra));
  const [junta, alcance, botao, batom, sombra] = ['u_junta', 'u_alcance', 'u_botao', 'u_batom', 'u_sombra'].map((n) => u(pTela, n));

  return {
    desenhar(q) {
      const i = Math.min(total, Math.max(0, q.ate * POR_PASSADA));
      const i0 = Math.floor(i);
      const ponta = distancias[i0] + ((distancias[i0 + 1] ?? distancias[i0] + meiaLargura * 2) - distancias[i0]) * (i - i0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, quadro);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // A textura não pode ser lida e escrita ao mesmo tempo
      if (q.ate > 0) {
        gl.useProgram(pFaixa);
        gl.uniform1f(cabeca, q.ate >= passadas ? ponta + meiaLargura * 2 : ponta);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, Math.min(total + 1, i0 + 2) * 2);
        gl.disable(gl.BLEND);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(pTela);
      const { x, y, w, h } = q.botao;
      const longe = Math.max(...[0, L].flatMap((cx) => [0, A].map((cy) => Math.hypot(cx - x - w / 2, cy - y - h / 2))));
      gl.uniform1f(junta, q.junta);
      gl.uniform1f(alcance, longe + 60);
      gl.uniform4f(botao, x + w / 2, y + h / 2, w / 2, h / 2);
      gl.uniform4f(batom, q.batom.x, q.batom.y, q.batom.giro, q.batom.corpo);
      gl.uniform2f(sombra, q.batom.raio, q.batom.sombra);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    soltar() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
