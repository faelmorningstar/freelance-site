// "Como funciona": como um álbum preso na parede. A moldura não sai do lugar
// e a rolagem vira as páginas: a etapa muda na lista e na caixa ao lado.
// É a mesma técnica da vitrine de projetos do portfólio do Rafael.
import { alturaDaTela } from './altura.js';
const bloco = document.querySelector('.etapas');
const botoes = [...bloco.querySelectorAll('.menu button')], caixas = [...bloco.querySelectorAll('.etapa')];
const cabe = matchMedia('(min-width: 761px) and (min-height: 480px)'); // em tela menor, as caixas ficam empilhadas
const N = caixas.length;
let atual = -1;

const passo = () => (bloco.offsetHeight - alturaDaTela()) / N; // quanto rolar para trocar de etapa

function atualizar() {
  bloco.classList.toggle('presa', cabe.matches);
  if (!cabe.matches) return;
  const andou = -bloco.getBoundingClientRect().top;
  const i = Math.max(0, Math.min(N - 1, Math.floor(andou / passo())));
  if (i === atual) return;
  atual = i;
  botoes.forEach((b, k) => b.setAttribute('aria-current', k === i ? 'step' : 'false'));
  caixas.forEach((c, k) => { c.classList.toggle('ativa', k === i); c.classList.toggle('passou', k < i); });
}

// clicar no nome leva a rolagem até o meio daquela etapa
botoes.forEach((b, i) => b.addEventListener('click', () => {
  scrollTo({ top: bloco.getBoundingClientRect().top + scrollY + passo() * (i + .5) });
}));
addEventListener('scroll', atualizar, { passive: true });
addEventListener('resize', atualizar);
atualizar();
