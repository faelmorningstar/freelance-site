// O vidro da logo da OulDesign, igual ao do site do estúdio (faelmorningstar.github.io/ouldesigne-site).
// Vidro não tem cor própria: ele mostra o que está em volta. Por isso existe um "estúdio" invisível,
// preto com placas de luz branca, e é ele que cria os reflexos e o arco-íris nas bordas.
import * as THREE from 'three';

const PLACAS = [ // [força da luz, largura, altura, posição]
  [7, 1.1, 6, [-3.8, 1, 3]], [5, .65, 5, [3.5, -.4, 2]], [8, 5, .65, [0, 3.8, 1]],
  [4, 4, .35, [-.5, -3.5, 1]], [2.6, .55, 5, [-.75, .3, -4]], [1.8, .25, 4, [.85, -.5, -4]],
  [2.4, 4, .22, [.2, .9, -4]], [1.2, .035, 5, [-1.65, -.1, -4]], [3, .8, 4, [1.2, .5, 4]],
];

export function criarEstudio(pintor) {
  const estudio = new THREE.Scene(), fabrica = new THREE.PMREMGenerator(pintor), forma = new THREE.PlaneGeometry(1, 1);
  estudio.background = new THREE.Color(0);
  for (const [forca, l, a, pos] of PLACAS) {
    const placa = new THREE.Mesh(forma, new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(forca), side: THREE.DoubleSide }));
    placa.scale.set(l, a, 1); placa.position.fromArray(pos); placa.lookAt(0, 0, 0);
    estudio.add(placa);
  }
  const reflexo = fabrica.fromScene(estudio, .004, .1, 20).texture;
  fabrica.dispose();
  return reflexo;
}

export function virarVidro(corpo) {
  corpo.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [o.material].flat()) {
      m.color.set('#fff'); m.attenuationColor?.set('#fff'); m.envMapIntensity = 1.3;
      refratarEstudio(m);
    }
  });
}

// O three.js r172 olha o fundo da página através do vidro, e fundo vazio vira cinza.
// Aqui trocamos esse trecho para o vidro enxergar o estúdio. Se a versão do three.js mudar, o trecho não é achado
// e o vidro usa o comportamento normal, sem quebrar.
function refratarEstudio(material) {
  const original = THREE.ShaderChunk.transmission_pars_fragment;
  const comCores = 'vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );';
  const semCores = 'transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );';
  const inicio = 'vec4 getIBLVolumeRefraction(';
  if (![comCores, semCores, inicio].every((p) => original.includes(p))) return;
  const olharEstudio = `
    vec4 olharEstudio( vec2 tela, float roughness, float ior, vec3 n, vec3 v, vec3 origem, float iorCor ) {
      #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
        vec3 raio = refract( -v, normalize( n ), 1.0 / iorCor );
        float b = dot( origem, raio );
        float dist = -b + sqrt( max( b * b - dot( origem, origem ) + 12.25, 0.0 ) );
        return vec4( textureCubeUV( envMap, envMapRotation * normalize( origem + raio * dist ), roughness ).rgb, 1.0 );
      #else
        return getTransmissionSample( tela, roughness, ior );
      #endif
    }`;
  const novo = original
    .replace('vec4 transmittedLight;', 'vec4 transmittedLight = vec4( 0.0 );')
    .replace(inicio, `${olharEstudio}\n${inicio}`)
    .replace(comCores, 'vec4 transmissionSample = olharEstudio( refractionCoords, roughness, iors[ i ], n, v, refractedRayExit, ior + ( iors[ i ] - ior ) * 4.0 );')
    .replace(semCores, 'transmittedLight = olharEstudio( refractionCoords, roughness, ior, n, v, refractedRayExit, ior );');
  material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <transmission_pars_fragment>', novo); };
  material.customProgramCacheKey = () => 'vidro-ouldesign';
  material.needsUpdate = true;
}
