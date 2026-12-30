// Ícone do WhatsApp em 3D, no botão do canto. Tem tela própria e pequena para ficar sempre nítido e clicável.
import * as THREE from 'three';

export function criarIcone(tela, cores) { // cores: { moeda, fundo, desenho }, lidas do css/estilo.css
  const pintor = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true });
  pintor.setPixelRatio(Math.min(devicePixelRatio, 2));
  pintor.setSize(200, 200, false);
  const cena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, .1, 20);
  camera.position.z = 5.5;
  const sol = new THREE.DirectionalLight('#fff', 2.6); sol.position.set(-2, 3, 4);
  cena.add(sol, new THREE.HemisphereLight('#ffffff', '#8a7a80', 1.9));

  const tinta = new THREE.MeshStandardMaterial({ color: cores.moeda, roughness: .38 });
  const naturais = new THREE.Color(cores.moeda), trocada = new THREE.Color(cores.fundo);
  const branco = new THREE.MeshStandardMaterial({ color: cores.desenho, roughness: .45 });
  const relevo = (forma, fundo, chanfro) => new THREE.ExtrudeGeometry(forma, { depth: fundo, bevelEnabled: true, bevelSize: chanfro, bevelThickness: chanfro, bevelSegments: 5, curveSegments: 40 });
  const icone = new THREE.Group();

  // Moeda
  const perfil = [[.001, -.17], [1.08, -.17], [1.13, -.15], [1.15, -.1], [1.15, .1], [1.13, .15], [1.08, .17], [.001, .17]].map(([r, h]) => new THREE.Vector2(r, h));
  const moeda = new THREE.Mesh(new THREE.LatheGeometry(perfil, 72).rotateX(Math.PI / 2), tinta); moeda.position.z = -.16;

  // Balão: círculo com o rabicho embaixo à esquerda e furo no meio
  const balao = new THREE.Shape(), r = .69, a1 = Math.PI * 1.13, a2 = Math.PI * 1.36;
  balao.absarc(0, .03, r, a2, a1 + Math.PI * 2, false);
  balao.lineTo(-.72, -.70); balao.closePath();
  const furo = new THREE.Path(), b1 = Math.PI * 1.17, b2 = Math.PI * 1.32, s = .555;
  furo.absarc(0, .03, s, b2, b1 + Math.PI * 2, false); furo.lineTo(-.545, -.525); furo.closePath();
  balao.holes.push(furo);

  // Fone: cabo curvo com as duas pontas mais grossas
  const fone = new THREE.Shape();
  fone.moveTo(-.30, .33); fone.bezierCurveTo(-.25, .38, -.17, .37, -.15, .32); fone.lineTo(-.08, .16);
  fone.bezierCurveTo(-.07, .12, -.10, .09, -.15, .04); fone.bezierCurveTo(-.09, -.09, .01, -.18, .13, -.22);
  fone.bezierCurveTo(.17, -.18, .19, -.13, .24, -.14); fone.lineTo(.38, -.21); fone.bezierCurveTo(.43, -.24, .40, -.35, .34, -.39);
  fone.bezierCurveTo(.24, -.46, .10, -.44, -.04, -.36); fone.bezierCurveTo(-.20, -.27, -.33, -.11, -.38, .05); fone.bezierCurveTo(-.41, .17, -.38, .27, -.30, .33);
  icone.add(moeda, ...[balao, fone].map((f) => { const m = new THREE.Mesh(relevo(f, .09, .025), branco); m.position.z = .02; return m; }));
  cena.add(icone);

  // sino: 0 a 1, o quanto ele balança como sino; mouse: posição do cursor de -1 a 1
  // noVermelho: em cima da seção gerânio a moeda fica azul, senão ela sumiria no fundo
  return (t, mouse, sino, noVermelho) => {
    tinta.color.lerp(noVermelho ? trocada : naturais, .15);
    icone.rotation.set(mouse.y * .35, -.35 + mouse.x * .55 + Math.sin(t * .9) * .18, Math.sin(t * 5) * .22 * sino);
    pintor.render(cena, camera);
  };
}
