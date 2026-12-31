// Liga a rolagem da página à câmera. Pense num elevador: cada seção é um andar.
import * as THREE from 'three';
import { criarMatriz, pedra, ajustes } from './matriz.js';
import { criarIcone } from './whatsapp.js';

const raiz = document.documentElement;
const tela = document.querySelector('#cena');
const calmo = matchMedia('(prefers-reduced-motion: reduce)'); // pessoa pediu menos movimento

try { iniciar(); } catch (erro) {
  // Sem 3D no aparelho: o CSS troca pela imagem pronta
  console.warn('3D indisponível, usando imagem.', erro);
  raiz.classList.add('sem3d');
}

function iniciar() {
  const pintor = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true });
  pintor.shadowMap.enabled = true;

  // As cores moram num lugar só: o começo do css/estilo.css. Aqui a gente apenas lê.
  const cores = getComputedStyle(raiz);
  const cor = (nome) => cores.getPropertyValue(nome).trim();
  for (const nome of ['fundo', 'igreja', 'destaque']) ajustes.cor[nome].value.set(cor('--' + nome)).convertLinearToSRGB();

  // ---------- Cena 1: a matriz ----------
  const praca = new THREE.Scene();
  const igreja = criarMatriz();
  praca.add(igreja);
  const luzes = () => {
    const sol = new THREE.DirectionalLight('#fff', Math.PI * .8);
    sol.position.set(-9, 6.5, 3.6); // luz bem de lado: é ela que desenha o volume
    return [sol, new THREE.AmbientLight('#fff', Math.PI * .1)];
  };
  const [sol, ceu] = luzes();
  sol.castShadow = true;
  sol.shadow.mapSize.setScalar(innerWidth <= 760 ? 2048 : 4096); // sombra menor no celular, para pesar menos
  Object.assign(sol.shadow.camera, { left: -8, right: 8, top: 9, bottom: -8, near: 1, far: 30 });
  sol.shadow.normalBias = .018;
  // Lanterna: segue o cursor e muda o sombreamento
  const lanterna = new THREE.DirectionalLight('#fff', Math.PI * .28);
  praca.add(sol, ceu, lanterna);

  // ---------- Cena 2: a foto quadrada em 3D ----------
  const estudio = new THREE.Scene();
  const placa = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, .42), new THREE.MeshLambertMaterial({ color: cor('--fundo') }));
  corpo.position.z = -.21;
  const frente = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), new THREE.MeshBasicMaterial({ map: espacoDaFoto() }));
  frente.position.z = .004;
  placa.add(corpo, frente);
  estudio.add(placa, ...luzes(), new THREE.AmbientLight('#fff', 2));

  // A foto entra assim que carregar; até lá (ou se falhar) fica a silhueta
  new THREE.TextureLoader().load('img/rafael.jpg', (foto) => {
    foto.colorSpace = THREE.SRGBColorSpace; foto.anisotropy = 8;
    frente.material.map = foto;
  });
  function espacoDaFoto() {
    const c = document.createElement('canvas'); c.width = c.height = 768;
    const x = c.getContext('2d');
    x.fillStyle = cor('--igreja'); x.fillRect(0, 0, 768, 768);
    x.fillStyle = cor('--fundo');
    x.beginPath(); x.arc(384, 310, 122, 0, 7); x.fill();
    x.beginPath(); x.ellipse(384, 768, 270, 280, 0, Math.PI, 0); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  // ---------- Os "andares" da câmera ----------
  // pos = onde a câmera está; alvo = para onde olha (sempre o meio da tela, com a igreja ao centro)
  const andares = {
    largo: [
      { pos: [-1.6, 1.5, 14.6], alvo: [0, 3.15, -.6] },
      { pos: [-.7, 4.3, 5.2], alvo: [0, 4.6, 0] },
      { pos: [-3.3, 4.9, 5.4], alvo: [-1.8, 5.25, 0] },
      { pos: [-.5, 3.5, 5.6], alvo: [-1.8, 4.2, 0] },
      { pos: [.9, 1.0, 6.4], alvo: [0, 1.15, 0] },
    ],
    alto: [ // celular em pé: a igreja sobe para o texto ficar embaixo
      { pos: [-2.6, 1.6, 23], alvo: [0, 2.1, -.6] },
      { pos: [-1, 4.1, 9.6], alvo: [0, 3.9, 0] },
      { pos: [-3.3, 4.9, 7], alvo: [-1.8, 4.5, 0] },
      { pos: [-.5, 3.7, 7.4], alvo: [-1.8, 3.5, 0] },
      { pos: [1.1, 1.0, 8], alvo: [0, .15, 0] },
    ],
  };
  const naPorta = { pos: [0, .55, .2], alvo: [0, .55, 0] }; // tão perto que a luz da porta enche a tela

  const botaoZap = document.querySelector('.zap');
  const desenharIcone = criarIcone(botaoZap.querySelector('canvas'), { moeda: cor('--botao'), desenho: cor('--texto') });
  const SINO = 3; // parada do sino: ali o ícone cresce e balança

  const camera = new THREE.PerspectiveCamera(30, 1, .03, 80);
  const camEstudio = new THREE.PerspectiveCamera(30, 1, .1, 50);
  const alvo = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), braco = new THREE.Vector3(), eixoY = new THREE.Vector3(0, 1, 0);
  const paradas = [...document.querySelectorAll('[data-parada]')];
  let L, A, emPe, tops, atual = 0;
  const cursor = { x: 0, y: 0 }, mouse = { x: 0, y: 0 }; // onde o cursor está / onde a igreja já chegou

  const toque = matchMedia('(pointer: coarse)').matches;
  let mudou = true; // só redesenha a igreja quando algo mudou
  function medir() {
    tops = paradas.map((s) => s.offsetTop);
    if (L === innerWidth && A === tela.clientHeight) return; // a tela é a mesma: refazer o quadro custa uma travada
    L = innerWidth; A = tela.clientHeight; emPe = L <= 760 || L <= A; mudou = true;
    const d = Math.min(devicePixelRatio, toque ? 1.5 : 2); // acima disso pesa sem ganho visível
    pintor.setPixelRatio(d); pintor.setSize(L, A, false);
    ajustes.malha.value = (emPe ? 3 : 3.6) * d;
  }
  // Escreve no próprio elemento, e só se o valor mudou. Escrever no <html> fazia o navegador
  // recalcular o estilo da página inteira, palavra por palavra, a cada quadro.
  const letreiro = document.querySelector('.letreiro'), veu = document.querySelector('.veu'), escritos = new Map();
  function escrever(el, nome, valor) {
    const chave = el.className + nome, v = valor.toFixed(3);
    if (escritos.get(chave) === v) return;
    escritos.set(chave, v); el.style.setProperty(nome, v);
  }
  const suave = (t) => t * t * (3 - 2 * t);
  const entre = (v, i, f) => Math.min(1, Math.max(0, (v - i) / (f - i)));

  // Transforma a rolagem em "andar": 0 = topo, 1 = anjos, 2 = relógio... o último = sobre
  function andarAgora() {
    const y = scrollY; let i = 0;
    while (i < tops.length - 2 && y >= tops[i + 1]) i++;
    return i + entre(y, tops[i], tops[i + 1]);
  }

  // O cursor muda a proporção da igreja:
  //   para os lados = dá a volta nela; para cima e para baixo = estica ou achata a perspectiva.
  // O truque da perspectiva é o do cinema: chegar perto e abrir a lente ao mesmo tempo.
  // O tamanho no centro não muda, mas as torres crescem ou recuam em relação ao corpo.
  function reagirAoCursor(solto) {
    braco.copy(camera.position).sub(alvo).applyAxisAngle(eixoY, mouse.x * .42 * solto);
    const perto = 1 - (mouse.y * .5 + .1) * .75 * solto;
    braco.multiplyScalar(perto);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.PI / 12) / perto));
    camera.position.copy(alvo).add(braco);
    lanterna.position.set(mouse.x * 9, 4 - mouse.y * 6, 6);
  }

  function desenhar(tempo) {
    const meta = andarAgora();
    const antes = atual;
    atual += (meta - atual) * (calmo.matches ? 1 : .14); // chega macio, sem tranco
    if (Math.abs(meta - atual) < .0005) atual = meta;
    for (const e of ['x', 'y']) {
      const falta = cursor[e] - mouse[e];
      if (Math.abs(falta) > .0005) { mouse[e] += falta * .07; mudou = true; }
    }
    if (atual !== antes) mudou = true;
    const t = calmo.matches ? 0 : tempo / 1000;

    const U = tops.length - 2, TROCA = U + .62; // momento em que a porta já encheu a tela
    const dentro = atual >= TROCA;
    raiz.classList.toggle('dentro', dentro);
    for (const el of [letreiro, veu]) escrever(el, '--letreiro', Math.max(0, 1 - atual * 1.6)); // o nome gigante some na descida
    const sino = suave(Math.max(0, 1 - Math.abs(atual - SINO) * 1.6));
    escrever(botaoZap, '--cresce', 1 + sino * 1.1);
    if (!botaoZap.classList.contains('guardado')) desenharIcone(t, mouse, calmo.matches ? 0 : sino);

    if (!dentro) {
      tela.style.visibility = '';
      if (!mudou) return; // rolagem e cursor parados: a imagem que está na tela continua valendo
      mudou = false;
      const lista = [...andares[emPe ? 'alto' : 'largo'], naPorta];
      const i = Math.min(U, Math.floor(atual));
      const f = i === U ? suave(entre(atual, U + .08, TROCA)) : suave(atual - i);
      const de = lista[i], para = lista[i + 1];
      camera.position.lerpVectors(a.fromArray(de.pos), b.fromArray(para.pos), f);
      alvo.lerpVectors(a.fromArray(de.alvo), b.fromArray(para.alvo), f);
      ajustes.porta.value = entre(atual, U - .6, U + .3);
      escrever(veu, '--veu', i === U ? 1 - f : 1); // o véu se abre para a luz da porta tomar a tela
      reagirAoCursor(i === U ? 1 - f : 1);
      camera.lookAt(alvo);
      camera.aspect = L / A; camera.updateProjectionMatrix();
      pintor.render(praca, camera);
      pintor.shadowMap.autoUpdate = false; // a sombra não muda: calcula uma vez só
    } else {
      // A foto dá uma volta e para quase de frente para a pessoa
      const f = 1 - (1 - entre(atual, TROCA, U + 1)) ** 3;
      const passou = Math.max(0, scrollY - tops[U + 1]) / A; // sobe junto quando a página continua
      placa.rotation.set(.1 + mouse.y * .25, -Math.PI * 1.15 * (1 - f) - .38 + mouse.x * .5 + Math.sin(t * .6) * .05, -.1 * f);
      camEstudio.aspect = L / A;
      camEstudio.position.set(0, 0, emPe ? 12 : 7.4);
      const visivel = 2 * Math.tan(Math.PI / 12) * camEstudio.position.z;
      placa.position.y = -(1 - f) * visivel + visivel * (emPe ? .095 : -.085) /* abre espaço para o título no alto */ + passou * visivel;
      camEstudio.updateProjectionMatrix();
      const cenaFora = passou > 1.3; // as informações já cobriram o 3D: não gasta bateria à toa
      tela.style.visibility = cenaFora ? 'hidden' : '';
      mudou = true;
      if (!cenaFora) pintor.render(estudio, camEstudio);
    }
  }

  if (matchMedia('(hover: hover)').matches && !calmo.matches)
    addEventListener('pointermove', (e) => { cursor.x = e.clientX / L * 2 - 1; cursor.y = e.clientY / A * 2 - 1; });
  addEventListener('resize', medir);
  new ResizeObserver(medir).observe(document.querySelector('main')); // fontes carregadas mudam as alturas
  setInterval(() => { igreja.userData.acertarRelogio(); mudou = true; }, 20000);
  medir(); atual = andarAgora();
  globalThis.contagem = () => ({ triangulos: pintor.info.render.triangles, desenhos: pintor.info.render.calls }); // para medir o peso
  pintor.setAnimationLoop(desenhar); // o navegador pausa sozinho com a aba escondida
}
