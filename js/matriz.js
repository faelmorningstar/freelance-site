// A igreja, montada peça por peça, como um brinquedo de blocos.
// Por que assim: não existe arquivo pesado para baixar, a igreja inteira é só este texto.
// Medida: 1 = largura de uma torre. Proporções tiradas das fotos (aérea do IBGE e atuais).
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

import esculturas from './esculturas.js';

// Tudo aqui é ligado por fora: as cores vêm do css/estilo.css e a força muda com a rolagem
export const ajustes = {
  cor: { fundo: { value: new THREE.Color() }, igreja: { value: new THREE.Color() }, destaque: { value: new THREE.Color() } },
  forca: { value: 1 },   // quanto a igreja aparece (1 = no ponto de papel de parede)
  porta: { value: 0 },   // 0 = porta discreta, 1 = porta acesa
  malha: { value: 4 },   // tamanho da trama de pontinhos, em pixels
};

// Igreja esmaecida: a sombra é quase o fundo e a luz é a cor da igreja, impressa em trama fina.
// Por que limitar a luz: o texto passa por cima, então nada pode ficar claro a ponto de atrapalhar a leitura.
export function pedra(clareza = 1, solta = false) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFundo: ajustes.cor.fundo, uIgreja: ajustes.cor.igreja, uDestaque: ajustes.cor.destaque,
      uForca: solta ? { value: 1.5 } : ajustes.forca, uMalha: ajustes.malha, uClareza: { value: clareza }, uSolta: { value: solta ? 1 : 0 } });
    s.vertexShader = 'varying vec3 vMundo;\n' + s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n vMundo = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'uniform vec3 uFundo,uIgreja,uDestaque; uniform float uForca,uMalha,uClareza,uSolta; varying vec3 vMundo;\n' +
      s.fragmentShader.replace('#include <dithering_fragment>', `
        float luz = smoothstep(.1, 1.05, dot(gl_FragColor.rgb, vec3(.3,.59,.11)));
        vec2 g = mat2(.7071,-.7071,.7071,.7071) * gl_FragCoord.xy / uMalha;
        float ponto = 1. - smoothstep(sqrt(luz) * .95 - .16, sqrt(luz) * .95 + .16, length(fract(g) - .5) * 1.414);
        float tom = (.10 + .50 * mix(luz, ponto * (.35 + .65 * luz), .5)) * uClareza * uForca;
        vec3 c = mix(uFundo, mix(uIgreja, uDestaque, luz * .35), min(tom, 1.));
        float longe = smoothstep(3.2, 8.5, length(vMundo.xz - vec2(0., -.6)));
        float baixo = 1. - smoothstep(-.45, 1.1, vMundo.y);
        gl_FragColor.rgb = mix(c, uFundo, (1. - uSolta) * max(longe, baixo * .75 * (2. - min(uForca, 2.))));`);
  };
  return m;
}
// A porta: apagada de longe, acesa quando a câmera chega perto
const luzDaPorta = () => {
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uIgreja: ajustes.cor.igreja, uDestaque: ajustes.cor.destaque, uPorta: ajustes.porta });
    s.fragmentShader = 'uniform vec3 uIgreja,uDestaque; uniform float uPorta;\n' +
      s.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.rgb = mix(uIgreja, uDestaque, smoothstep(0., .6, uPorta));');
  };
  return m;
};

// Abre a estátua guardada em esculturas.js; espelhar = vira o anjo para o outro lado
function abrirEscultura({ min, tam, p, t }, espelhar) {
  const ler = (b64) => new Uint16Array(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
  const pos = Float32Array.from(ler(p), (v, i) => (min[i % 3] + v / 65535 * tam[i % 3]) * (espelhar && i % 3 === 0 ? -1 : 1));
  const tri = ler(t);
  if (espelhar) for (let i = 0; i < tri.length; i += 3) [tri[i], tri[i + 1]] = [tri[i + 1], tri[i]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(tri, 1));
  g.computeVertexNormals();
  return g;
}

export function criarMatriz() {
  const caixas = {}; // peças separadas por tinta; no fim cada tinta vira uma peça só (mais leve)
  let base = new THREE.Matrix4(); // onde estamos montando agora

  const por = (tinta, geo, x = 0, y = 0, z = 0) => {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.translate(x, y, z).applyMatrix4(base);
    if (g.attributes.uv) g.deleteAttribute('uv');
    (caixas[tinta] ??= []).push(g);
  };
  const bloco = (t, x, y, z, l, a, p) => por(t, new THREE.BoxGeometry(l, a, p), x, y + a / 2, z);

  // Arco ogival (a "ponta" das janelas e portas da matriz)
  const contorno = (C, l, a) => {
    const c = new C(), m = l / 2, ombro = a - l * .85;
    c.moveTo(-m, 0); c.lineTo(-m, ombro);
    c.quadraticCurveTo(-m, a - l * .25, 0, a);
    c.quadraticCurveTo(m, a - l * .25, m, ombro);
    c.lineTo(m, 0); c.closePath();
    return c;
  };
  const extrudar = (forma, p) => new THREE.ExtrudeGeometry(forma, { depth: p, bevelEnabled: false, curveSegments: 6 });
  const moldura = (x, y, z, l, a, esp = .04, p = .06) => {
    const f = contorno(THREE.Shape, l + esp * 2, a + esp * 1.6);
    f.holes.push(contorno(THREE.Path, l, a));
    por('pedra', extrudar(f, p), x, y, z);
  };
  const janela = (x, y, z, l, a, vidro = 'escuro') => {
    por(vidro, extrudar(contorno(THREE.Shape, l, a), .012), x, y, z);
    moldura(x, y, z, l, a);
  };
  const janelaReta = (x, y, z, l, a) => {
    bloco('escuro', x, y, z, l, a, .02);
    bloco('pedra', x, y - .04, z + .01, l + .07, .035, .07);
    bloco('pedra', x, y + a, z + .01, l + .07, .035, .07);
  };
  const aro = (x, y, z, r, tubo = .018, volta = Math.PI * 2) => por('pedra', new THREE.TorusGeometry(r, tubo, 5, 18, volta), x, y, z);
  // Arcada: a fila de arcos altos que corre como um parapeito
  const arcada = (x0, x1, y, z, a = .2, larg = .13) => {
    const n = Math.round((x1 - x0) / larg), passo = (x1 - x0) / n;
    for (let i = 0; i < n; i++) moldura(x0 + passo * (i + .5), y, z, passo * .62, a, passo * .16, .035);
  };
  // Dentículos: as gotinhas penduradas embaixo da faixa
  const gotas = (x0, x1, y, z, larg = .085) => {
    const n = Math.round((x1 - x0) / larg), passo = (x1 - x0) / n;
    bloco('pedra', (x0 + x1) / 2, y, z, x1 - x0, .035, .09);
    for (let i = 0; i < n; i++) {
      const g = new THREE.ConeGeometry(passo * .36, .07, 4); g.rotateX(Math.PI);
      por('pedra', g, x0 + passo * (i + .5), y - .03, z + .015);
    }
  };
  // Triângulo em relevo dos cantos acima dos arcos
  const canto = (x, y, z, l, a, lado) => {
    const f = new THREE.Shape(); f.moveTo(0, 0); f.lineTo(-lado * l, 0); f.quadraticCurveTo(-lado * l * .3, -a * .25, 0, -a); f.closePath();
    por('pedra', extrudar(f, .03), x, y, z);
  };
  // Contorno aberto embaixo: só o arco, como sobrancelha da janela
  const sobrancelha = (x, y, z, l, a, esp = .03, p = .05) => {
    const m = l / 2, f = new THREE.Shape();
    f.moveTo(-m - esp, 0); f.quadraticCurveTo(-m - esp, a * .72, 0, a + esp * 1.5); f.quadraticCurveTo(m + esp, a * .72, m + esp, 0);
    f.lineTo(m, 0); f.quadraticCurveTo(m, a * .68, 0, a); f.quadraticCurveTo(-m, a * .68, -m, 0); f.closePath();
    por('pedra', extrudar(f, p), x, y, z);
  };
  // Duas janelas estreitas sob um arco só, com a rosácea no meio
  const janelaGemea = (y, z, comMoldura = true) => {
    for (const x of [-.115, .115]) { bloco('escuro', x, y, z, .125, .46, .015); sobrancelha(x, y + .46, z, .125, .1, .012, .03); }
    bloco('pedra', 0, y, z, .07, .46, .05);
    sobrancelha(0, y + .42, z, .4, .36, .045, .07);
    aro(0, y + .635, z + .01, .055, .013); aro(0, y + .635, z + .01, .02, .012);
    bloco('pedra', 0, y - .06, z, .46, .05, .1);
    if (!comMoldura) return;
    sobrancelha(0, y + .38, z, .6, .54, .02, .035);
    for (const s of [-1, 1]) {
      bloco('pedra', s * .36, y + .5, z, .018, .5, .03);
      canto(s * .32, y + .95, z, .24, .28, s);
    }
    bloco('pedra', 0, y + .985, z, .74, .018, .03);
  };

  // --- Uma face da torre, de baixo para cima, conferida com a foto de frente ---
  function faceDaTorre() {
    const z = .5;
    janelaGemea(.2, z);
    arcada(-.42, .42, 1.27, z, .2, .1);
    janelaGemea(1.62, z);
    gotas(-.42, .42, 2.72, z);
    arcada(-.42, .42, 2.79, z, .2, .1);
    // Terceiro andar: janela dupla entre dois arcos cegos
    for (const x of [-.09, .09]) bloco('escuro', x, 3.1, z, .1, .3, .015);
    sobrancelha(0, 3.36, z, .34, .28, .03, .06); aro(0, 3.47, z + .01, .035, .012);
    for (const s of [-1, 1]) { bloco('pedra', s * .19, 3.1, z, .03, .28, .05); moldura(s * .315, 3.1, z, .19, .42, .022, .04); }
    // Dois medalhões sob meio arco
    for (const x of [-.21, .21]) { aro(x, 3.84, z + .01, .07, .02); aro(x, 3.82, z + .01, .145, .018, Math.PI); }
    // Sineira
    for (const x of [-.145, .145]) { janela(x, 4.18, z, .19, .5); sobrancelha(x, 4.46, z, .24, .27, .025, .07); }
    for (const s of [-1, 1]) canto(s * .39, 4.86, z, .17, .3, s);
    // Empena com o relógio dentro de um arco redondo
    const f = new THREE.Shape();
    f.moveTo(-.55, 0); f.lineTo(-.55, .12); f.lineTo(0, .47); f.lineTo(.55, .12); f.lineTo(.55, 0); f.closePath();
    por('pedra', extrudar(f, .06), 0, 5.02, z - .02);
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(.67, .045, .12); g.rotateZ(-s * Math.atan2(.35, .55));
      por('pedra', g, s * .275, 5.33, z + .02);
      for (let i = 0; i < 6; i++) bloco('pedra', s * (.09 + i * .08), 5.40 - i * .051 - .055, z + .04, .03, .03, .03);
    }
    aro(0, 5.12, z + .05, .265, .028, Math.PI);
    por('claro', new THREE.CircleGeometry(.2, 32), 0, 5.12, z + .06);
    por('relogio', new THREE.TorusGeometry(.21, .018, 6, 32), 0, 5.12, z + .05);
    for (let i = 0; i < 12; i++) {
      const g = new THREE.BoxGeometry(.016, i % 3 ? .05 : .065, .01);
      g.translate(0, .15, 0).rotateZ(i * Math.PI / 6);
      por('relogio', g, 0, 5.12, z + .065);
    }
  }

  function torre(cx) {
    const centro = new THREE.Matrix4().makeTranslation(cx, 0, -.45);
    base = centro.clone();
    bloco('pedra', 0, 0, 0, 1.08, .12, 1.08);
    bloco('pedra', 0, 0, 0, 1, 5.08, 1);
    for (const y of [1.21, 1.49, 3.02, 4.08]) bloco('pedra', 0, y, 0, 1.1, .045, 1.1);
    bloco('pedra', 0, 4.97, 0, 1.13, .06, 1.13);
    // Quinas: mais grossas embaixo, com a mísula na altura da segunda faixa
    for (const x of [-.48, .48]) for (const zz of [-.48, .48]) {
      bloco('pedra', x, 0, zz, .15, 2.7, .15);
      bloco('pedra', x, 2.6, zz, .18, .12, .18);
      bloco('pedra', x, 2.7, zz, .12, 2.4, .12);
      bloco('pedra', x, 5.05, zz, .16, .14, .16);
      const perfil = [[.05, 0], [.075, .05], [.085, .12], [.06, .2], [.03, .27], [.001, .36]].map(([r, h]) => new THREE.Vector2(r, h));
      por('pedra', new THREE.LatheGeometry(perfil, 8), x, 5.19, zz);
    }
    // Agulha: pirâmide mais estreita que a torre
    bloco('pedra', 0, 5.05, 0, .8, .2, .8);
    const ag = new THREE.ConeGeometry(.5, 1.55, 4); ag.rotateY(Math.PI / 4);
    por('claro', ag, 0, 5.98, 0);
    por('claro', new THREE.CylinderGeometry(.006, .01, .35, 5), 0, 6.9, 0);
    // A face de trás nunca aparece, então fica lisa e economiza peso
    for (const k of [0, 1, 3]) {
      base = centro.clone().multiply(new THREE.Matrix4().makeRotationY(k * Math.PI / 2));
      faceDaTorre();
    }
    base = new THREE.Matrix4();
  }

  // --- Fachada central, conferida com a foto de frente ---
  function fachada() {
    bloco('pedra', 0, 0, -.45, 2.7, 3.55, .9);
    bloco('pedra', 0, 0, 0, 2.7, .1, .07);
    for (const s of [-1, 1]) { bloco('pedra', s * 1.24, 0, 0, .1, 1.22, .08); }
    // Frisos horizontais da parede
    for (const y of [.2, .34, .48, .62, .76, .9, 1.04, 1.16]) for (const [x0, x1] of [[-1.18, -1.02], [-.54, -.33], [.33, .54], [1.02, 1.18]]) bloco('pedra', (x0 + x1) / 2, y, 0, x1 - x0, .014, .03);
    for (const y of [1.72, 1.86, 2.0, 2.14, 2.28, 2.42, 2.56]) for (const [x0, x1] of [[-1.3, -1.1], [-.2, .2], [1.1, 1.3]]) if (Math.abs(x0) > 1 || y < 2.2) bloco('pedra', (x0 + x1) / 2, y, 0, Math.abs(x1 - x0), .014, .03);
    bloco('pedra', 0, 1.24, 0, 2.7, .045, .1);
    arcada(-1.28, 1.28, 1.3, 0, .24, .125);
    bloco('pedra', 0, 1.58, 0, 2.7, .045, .1);

    // Portas: a do meio fica acesa, é por ela que a página entra
    const porta = (x, l, a, tinta) => {
      janela(x, 0, 0, l, a, tinta);
      moldura(x, 0, 0, l + .11, a + .08, .035, .085);
      for (const s of [-1, 1]) bloco('pedra', x + s * (l / 2 + .055), a - l * .85, .02, .13, .035, .13); // imposta
      if (tinta === 'ouro') return;
      bloco('pedra', x, a - l * .9, .02, l, .03, .03);
      bloco('escuro', x, 0, .02, .014, a - l * .9, .02);
      for (const s of [-1, 1]) for (const [y, h] of [[.08, .2], [.34, .3]]) bloco('telha', x + s * l * .25, y, .02, l * .3, h, .025);
      for (const g of [-.5, 0, .5]) { const r = new THREE.BoxGeometry(.01, l * .72, .02); r.translate(0, l * .36, 0).rotateZ(g); por('pedra', r, x, a - l * .87, .02); }
    };
    porta(0, .46, 1.1, 'ouro');
    for (const s of [-1, 1]) porta(s * .78, .35, .94, 'telha');

    // Vitrais: três janelas sob um arco abatido grande
    for (const s of [-1, 1]) {
      const cx = s * .655;
      for (const i of [-1, 0, 1]) {
        const x = cx + i * .275;
        bloco('escuro', x, 1.64, 0, .165, .66, .015);
        for (let k = 1; k < 6; k++) bloco('telha', x, 1.64 + k * .11, .01, .165, .008, .012);
        bloco('telha', x, 1.64, .01, .008, .66, .012);
        sobrancelha(x, 2.3, 0, .19, .19, .03, .07);
        aro(x, 2.37, .01, .03, .01);
        bloco('pedra', x + .1375, 1.64, 0, .05, .66, .04); bloco('pedra', x - .1375, 1.64, 0, .05, .66, .04);
      }
      const arco = new THREE.Shape();
      arco.absellipse(0, 0, .45, .34, 0, Math.PI, false); arco.absellipse(0, 0, .41, .30, Math.PI, 0, true); arco.closePath();
      por('pedra', extrudar(arco, .07), cx, 2.3, 0);
      for (const d of [-1, 1]) canto(cx + d * .05, 2.555, .005, -.17, .12, d);
    }

    // Medalhão IHS
    por('pedra', new THREE.CylinderGeometry(.135, .135, .05, 28).rotateX(Math.PI / 2), 0, 2.42, .03);
    aro(0, 2.42, .06, .14, .02);
    for (const [x, y] of [[-.12, .13], [.12, .13], [-.12, -.13], [.12, -.13]]) por('pedra', new THREE.SphereGeometry(.032, 8, 6), x, 2.42 + y, .04);
    const letra = (x, y, l, a) => bloco('escuro', x, 2.42 + y, .058, l, a, .014);
    letra(-.075, -.05, .014, .1); // I
    letra(-.03, -.05, .014, .1); letra(.03, -.05, .014, .1); letra(0, -.005, .06, .014); letra(0, -.005, .012, .1); letra(0, .06, .04, .012); // H com a cruz
    for (const [y, ini] of [[.026, .2], [-.026, Math.PI + .2]]) { const g = new THREE.TorusGeometry(.024, .007, 5, 12, Math.PI * 1.35); g.rotateZ(ini); por('escuro', g, .082, 2.42 + y, .066); } // S

    // Gotas e a faixa de círculos entrelaçados
    gotas(-1.3, 1.3, 2.76, 0, .1);
    bloco('pedra', 0, 2.8, 0, 2.7, .02, .07);
    for (let i = 0; i < 17; i++) aro(-1.2 + i * .15, 2.915, .005, .092, .013);
    bloco('pedra', 0, 3.02, 0, 2.7, .035, .1);
    for (const s of [-1, 1]) { arcada(s < 0 ? -1.3 : .78, s < 0 ? -.78 : 1.3, 3.07, 0, .36, .165); }
    bloco('pedra', 0, 3.5, 0, 2.7, .07, .16);

    // Painel em relevo sob o frontão
    bloco('pedra', 0, 3.06, 0, 1.4, .04, .12);
    for (const s of [-1, 1]) bloco('pedra', s * .665, 3.06, 0, .11, .48, .1);
    const relevo = (x, y, l, a, p = .035) => { const g = new THREE.SphereGeometry(1, 14, 8); g.scale(l, a, p); por('pedra', g, x, y, .005); };
    // Paisagem com figura ao centro: uma chapa só, empurrada de trás para a frente, como cobre repuxado
    const chapa = new THREE.PlaneGeometry(1.2, .37, 90, 30), pt = chapa.attributes.position;
    const morros = [[0, -.13, .2, .1, .05], [-.02, -.02, .07, .09, .06], [-.01, .1, .035, .04, .055], [.13, -.07, .11, .045, .045], [-.14, -.1, .1, .05, .04],
      [.36, -.12, .16, .06, .04], [.27, -.07, .06, .04, .035], [-.4, -.15, .14, .04, .03], [.38, .11, .1, .02, .02], [-.36, .1, .11, .02, .02], [-.3, .125, .05, .02, .02]];
    for (let i = 0; i < pt.count; i++) {
      const x = pt.getX(i), y = pt.getY(i);
      let h = 0; for (const [cx, cy, l, a, f] of morros) h = Math.max(h, f * Math.exp(-(((x - cx) / l) ** 2 + ((y - cy) / a) ** 2)));
      pt.setZ(i, h * (1 + .12 * Math.sin(x * 60 + y * 40)));
    }
    chapa.computeVertexNormals();
    por('pedra', chapa, 0, 3.29, .006);

    // Frontão com brasão e volutas
    const t = new THREE.Shape();
    t.moveTo(-.64, 0); t.lineTo(0, .46); t.lineTo(.64, 0); t.closePath();
    por('pedra', extrudar(t, .2), 0, 3.57, -.16);
    relevo(0, 3.74, .085, .1, .05); aro(0, 3.75, .06, .07, .012);
    for (const s of [-1, 1]) {
      for (const [x, y, r] of [[.15, 3.7, .045], [.25, 3.66, .036], [.34, 3.63, .028]]) { aro(s * x, y, .045, r, .011, Math.PI * 1.6); }
      relevo(s * .09, 3.84, .045, .03, .04);
      const g = new THREE.BoxGeometry(.82, .055, .28);
      g.rotateZ(-s * Math.atan2(.46, .64));
      por('pedra', g, s * .33, 3.82, 0);
      // Volutas nos ombros do pedestal
      aro(s * .16, 4.0, .02, .045, .024); aro(s * .3, 3.89, .02, .032, .018);
      bloco('pedra', s * .74, 3.57, 0, .17, .36, .2);
      bloco('pedra', s * .74, 3.9, 0, .22, .05, .25);
      estatua(esculturas.anjo, s * .74, 3.95, .56, s > 0); // trombetas voltadas para o centro, como na foto
    }
    bloco('pedra', 0, 4.0, 0, .24, .14, .22);
    bloco('pedra', 0, 4.1, 0, .32, .08, .28);
    estatua(esculturas.bomJesus, 0, 4.17, .86);
  }

  // Estátuas do alto: esculpidas à parte, porque blocos simples não dão rosto nem pena
  function estatua(dados, x, y, escala, espelhar) {
    const g = abrirEscultura(dados, espelhar);
    g.scale(escala, escala, escala);
    por('estatua', g, x, y, .02);
  }

  // --- Corpo comprido e telhado ---
  function nave() {
    const fim = -8, meio = (fim - .9) / 2, comp = -.9 - fim;
    bloco('pedra', 0, 0, meio, 4.1, 2.95, comp);
    for (const s of [-1, 1]) {
      const x = s * 2.05;
      bloco('pedra', x, 2.95, meio, .16, .1, comp);
      base = new THREE.Matrix4().makeTranslation(x, 0, 0).multiply(new THREE.Matrix4().makeRotationY(s * Math.PI / 2));
      for (let i = 0; i < 9; i++) {
        const z = -1.4 - i * .76, lx = -s * z; // posição ao longo da parede
        for (const d of [-.11, .11]) janela(lx + d, 1.75, 0, .13, .62);
        if (i % 3 === 1) janela(lx, 0, 0, .34, .95, 'telha'); else moldura(lx, .3, 0, .36, .9, .03, .035);
        bloco('pedra', lx + .38, 0, 0, .09, 2.95, .12);
        por('pedra', new THREE.ConeGeometry(.07, .26, 6), lx + .38, 3.18, 0);
      }
      bloco('pedra', -s * meio, 1.3, 0, comp, .06, .1);
      base = new THREE.Matrix4();
    }
    const t = new THREE.Shape();
    t.moveTo(-2, 0); t.lineTo(0, 1.05); t.lineTo(2, 0); t.closePath();
    por('telha', extrudar(t, comp), 0, 3.02, fim);
    // Fileiras de telha
    for (const s of [-1, 1]) for (let i = 0; i < 24; i++) {
      const g = new THREE.BoxGeometry(2.22, .05, .07);
      g.rotateZ(-s * Math.atan2(1.05, 2));
      por('telha', g, s * 1, 3.57, -1.05 - i * .295);
    }
  }

  // --- Adro: sacada central com balaústres e uma escada de cada lado ---
  function adro() {
    const balaustrada = (x0, x1, y, z) => {
      const n = Math.round((x1 - x0) / .115), passo = (x1 - x0) / n;
      bloco('pedra', (x0 + x1) / 2, y, z, x1 - x0, .05, .13);
      bloco('pedra', (x0 + x1) / 2, y + .27, z, x1 - x0 + .04, .055, .15);
      const perfil = [[.03, 0], [.022, .03], [.038, .08], [.02, .16], [.03, .22]].map(([r, h]) => new THREE.Vector2(r, h));
      for (let i = 0; i < n; i++) por('pedra', new THREE.LatheGeometry(perfil, 6), x0 + passo * (i + .5), y + .05, z);
      for (const x of [x0, (x0 + x1) / 2, x1]) bloco('pedra', x, y, z, .12, .35, .16);
    };
    bloco('chao', 0, -.5, -3, 8.6, .1, 13);
    bloco('pedra', 0, -.4, .55, 4.9, .4, 1.1);
    bloco('pedra', 0, -.4, 1.3, 2.3, .4, .6);
    balaustrada(-1.1, 1.1, 0, 1.55);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) bloco('pedra', s * 1.78, -.4, 1.16 + i * .13, 1.25, .32 - i * .08, .14);
      balaustrada(s < 0 ? -3.2 : 1.35, s < 0 ? -1.35 : 3.2, -.4, 2.1);
    }
  }

  torre(-1.8); torre(1.8); fachada(); nave(); adro();

  const tintas = {
    pedra: pedra(1), claro: pedra(1.1), telha: pedra(.5), estatua: pedra(1.18), chao: pedra(.45),
    escuro: pedra(.16), relogio: pedra(.12), ouro: luzDaPorta(),
  };
  const igreja = new THREE.Group();
  for (const [nome, pecas] of Object.entries(caixas)) {
    const m = new THREE.Mesh(mergeGeometries(pecas), tintas[nome]);
    m.castShadow = m.receiveShadow = nome !== 'ouro' && nome !== 'relogio';
    igreja.add(m);
  }

  // Ponteiros separados, para marcar a hora de verdade
  const ponteiros = [];
  for (const cx of [-1.8, 1.8]) for (const [tipo, comp] of [['h', .1], ['m', .15]]) {
    const g = new THREE.BoxGeometry(tipo === 'h' ? .026 : .017, comp, .012); g.translate(0, comp / 2 - .015, 0);
    const p = new THREE.Mesh(g, tintas.relogio);
    p.position.set(cx, 5.12, .125); p.userData.tipo = tipo;
    ponteiros.push(p); igreja.add(p);
  }
  igreja.userData.acertarRelogio = () => {
    // Sempre no horário de Passos, mesmo se a pessoa estiver viajando
    const [h, m] = new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour12: false }).split(':').map(Number);
    for (const p of ponteiros) p.rotation.z = -Math.PI * 2 * (p.userData.tipo === 'h' ? (h % 12 + m / 60) / 12 : m / 60);
  };
  igreja.userData.acertarRelogio();
  return igreja;
}
