// Carrossel da identidade: a página rola para baixo e as placas passam de lado,
// como quadros pendurados em um varal que alguém puxa.
// Com menos animação ligada no aparelho, a fila fica parada e se arrasta com o dedo.
import { alturaDaTela } from './altura.js';
const secao = document.querySelector('.carrossel');
const trilho = secao.querySelector('.trilho'), placas = [...trilho.children];
const abertura = secao.querySelector('.abertura');
const SENTIDO = 1;   // 1 = da esquerda para a direita; -1 = da direita para a esquerda
const PASSO = .55;   // quanto da altura da tela se rola para trocar de placa
let pedido = 0, rolando = false;

function atualizar() {
  pedido = 0;
  const A = alturaDaTela(), L = secao.clientWidth, lado = placas[0].offsetWidth;
  // só prende a seção se o título e uma placa couberem juntos na tela
  rolando = A >= abertura.offsetHeight + lado * 1.06;
  secao.classList.toggle('rolando', rolando);
  if (!rolando) { placas.forEach((p) => { p.style.transform = p.style.visibility = p.style.zIndex = ''; }); return; }
  secao.style.setProperty('--extra', `${(placas.length - 1) * PASSO * A}px`);
  const andou = Math.min(placas.length - 1, Math.max(0, -secao.getBoundingClientRect().top / (A * PASSO)));
  placas.forEach((placa, i) => {
    const d = (andou - i) * SENTIDO; // 0 = no centro; negativo = à esquerda; positivo = à direita
    const x = L / 2 + d * lado * 1.12 - lado / 2;
    placa.style.visibility = x < -lado * 1.4 || x > L + lado * .4 ? 'hidden' : '';
    placa.style.zIndex = 10 - Math.round(Math.abs(d) * 2); // a do centro fica por cima
    // quanto mais longe do centro, mais inclinada e mais baixa: parece que rola em um arco
    placa.style.transform = `translate(${x}px, calc(-50% + ${Math.min(d * d, 4) * lado * .045}px)) rotate(${d * 11}deg)`;
  });
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const pedir = () => { pedido ||= requestAnimationFrame(atualizar); };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  new ResizeObserver(pedir).observe(abertura); // a letra carregada muda a altura do título
  atualizar();
}
