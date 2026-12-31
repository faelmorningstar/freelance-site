// Vitrine de modelos 3D: como uma peça num pedestal que a pessoa gira com a mão.
// Só carrega quando a pessoa chega perto da seção.
const vitrine = document.querySelector('#modelos-3d');
const palco = vitrine.querySelector('.palco'), tela = palco.querySelector('canvas'), aviso = palco.querySelector('.aviso');
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Para mostrar outro modelo: uma linha aqui e um botão com data-modelo="nome" no HTML
const MODELOS = {
  logo: { arquivo: 'modelos/logo.glb', deitado: true, vidro: true },
};

const chegando = new IntersectionObserver(([e]) => {
  if (!e.isIntersecting) return;
  chegando.disconnect();
  iniciar().catch((erro) => {
    console.warn('Vitrine 3D indisponível.', erro);
    vitrine.classList.add('sem-vitrine'); // o texto da seção continua valendo sozinho
  });
}, { rootMargin: '600px' });
chegando.observe(palco);

async function iniciar() {
  const THREE = await import('three');
  const { GLTFLoader } = await import('../vendor/GLTFLoader.js');
  const { criarEstudio, virarVidro } = await import('./vidro-ouldesign.js');
  const pintor = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true });
  pintor.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
  pintor.toneMapping = THREE.ACESFilmicToneMapping;

  const cena = new THREE.Scene(), pedestal = new THREE.Group(), camera = new THREE.PerspectiveCamera(30, 1, .01, 200);
  const sol = new THREE.DirectionalLight('#fff', 3.4); sol.position.set(3, 4, 6);
  const contra = new THREE.DirectionalLight('#aab8ec', 3); contra.position.set(-5, 2, -4);
  const ceu = new THREE.HemisphereLight('#fff', '#344', 1.6);
  cena.add(pedestal, sol, contra, ceu);

  // A logo de vidro tem estúdio próprio; os personagens usam só as luzes
  let estudio = null;
  function iluminar(vidro) {
    if (vidro) estudio ??= criarEstudio(pintor);
    cena.environment = vidro ? estudio : null; cena.environmentIntensity = 1.3;
    ceu.visible = !vidro; contra.intensity = vidro ? 1.5 : 3;
    sol.intensity = vidro ? 2 : 3.4;
  }

  const guardados = {}; // modelo já baixado não baixa de novo
  let atual = null, pedido = '', malha = false, visivel = true, antes = 0;
  let giro = -.45, inclina = .06, alvoGiro = giro, alvoInclina = inclina, parado = 0;

  async function carregar(nome) {
    const { arquivo, deitado, vidro } = MODELOS[nome];
    const { scene: corpo, animations } = await new GLTFLoader().loadAsync(arquivo);
    if (vidro) virarVidro(corpo);
    if (deitado) corpo.rotation.x = Math.PI / 2;
    let animador = null;
    if (animations[0]) { animador = new THREE.AnimationMixer(corpo); animador.clipAction(animations[0]).play(); animador.update(.3); }
    corpo.updateMatrixWorld(true);
    const caixa = new THREE.Box3().setFromObject(corpo, true);
    corpo.position.sub(caixa.getCenter(new THREE.Vector3()));
    corpo.traverse((o) => { o.frustumCulled = false; }); // a animação mexe o corpo para fora da caixa original
    return { corpo, animador, tamanho: caixa.getSize(new THREE.Vector3()) };
  }

  async function mostrar(nome) {
    pedido = nome;
    for (const b of vitrine.querySelectorAll('[data-modelo]')) b.setAttribute('aria-pressed', b.dataset.modelo === nome);
    for (const l of vitrine.querySelectorAll('[data-legenda]')) l.hidden = l.dataset.legenda !== nome;
    aviso.textContent = guardados[nome] ? '' : 'Carregando o modelo…';
    try {
      const novo = guardados[nome] ??= await carregar(nome);
      if (pedido !== nome) return; // a pessoa já escolheu outro
      iluminar(MODELOS[nome].vidro);
      await pintor.compileAsync(novo.corpo, camera, cena); // prepara o vidro antes de mostrar, para não travar a rolagem
      if (pedido !== nome) return;
      pedestal.clear(); pedestal.add(novo.corpo); atual = novo;
      giro = alvoGiro - 2.2; // entra girando
      if (calmo) giro = alvoGiro;
      aviso.textContent = ''; pintarMalha();
    } catch (erro) {
      console.warn(erro);
      if (pedido === nome) aviso.textContent = 'O modelo não abriu. Recarregue a página para tentar de novo.';
    }
  }
  function pintarMalha() {
    atual?.corpo.traverse((o) => { for (const m of [o.material].flat()) if (m) m.wireframe = malha; });
  }

  // Mouse: a peça acompanha o cursor pela seção inteira. De uma borda à outra, ela dá uma volta completa.
  const VOLTA = Math.PI * 2;
  vitrine.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = vitrine.getBoundingClientRect();
    const pedido = ((e.clientX - r.left) / r.width - .5) * VOLTA;
    alvoGiro = pedido + Math.round((alvoGiro - pedido) / VOLTA) * VOLTA; // vai pelo caminho mais curto
    alvoInclina = ((e.clientY - r.top) / r.height - .5) * .5;
    parado = 4; // sem cursor por 4 segundos, volta a girar sozinha
  });
  // Dedo: arrastar para os lados gira; arrastar para cima continua rolando a página
  let dedo = null;
  tela.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') dedo = e.clientX; });
  tela.addEventListener('pointermove', (e) => {
    if (dedo === null) return;
    alvoGiro += (e.clientX - dedo) / tela.clientWidth * VOLTA;
    dedo = e.clientX; parado = 2.5;
  });
  for (const fim of ['pointerup', 'pointercancel']) tela.addEventListener(fim, () => { dedo = null; });
  tela.addEventListener('keydown', (e) => {
    const passo = { ArrowLeft: -.35, ArrowRight: .35 }[e.key];
    if (passo) { alvoGiro += passo; parado = 2.5; e.preventDefault(); }
  });
  for (const b of vitrine.querySelectorAll('[data-modelo]')) b.addEventListener('click', () => mostrar(b.dataset.modelo));
  const botaoMalha = vitrine.querySelector('.malha');
  botaoMalha.addEventListener('click', () => { malha = !malha; botaoMalha.setAttribute('aria-pressed', malha); pintarMalha(); });

  const olho = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; });
  olho.observe(palco);
  const medir = () => {
    const l = palco.clientWidth, a = palco.clientHeight;
    pintor.setSize(l, a, false); camera.aspect = l / a;
  };
  new ResizeObserver(medir).observe(palco); medir();

  pintor.setAnimationLoop((agora) => {
    const dt = Math.min(.05, (agora - antes) / 1000); antes = agora;
    if (!visivel || !atual) return; // fora da tela não gasta bateria
    parado = Math.max(0, parado - dt);
    if (!calmo && dedo === null && !parado) alvoGiro += dt * .35;
    giro += (alvoGiro - giro) * .1; inclina += (alvoInclina - inclina) * .1;
    pedestal.rotation.set(inclina, giro, 0);
    if (!calmo) atual.animador?.update(dt);
    // recua a câmera até a peça caber em qualquer ângulo
    const { x: lx, y, z } = atual.tamanho, largo = Math.hypot(lx, z);
    camera.position.z = Math.max(y, largo / camera.aspect) / (2 * Math.tan(Math.PI / 12)) * 1.06 + largo / 2;
    camera.updateProjectionMatrix();
    pintor.render(cena, camera);
  });
  await mostrar('logo');
}
