// Cards empilhados como um baralho: rolar a página sobe a carta da frente e mostra a de trás.
// Serve para os projetos e para as dúvidas.
// Sem este arquivo, ou com menos animação ligada no aparelho, os cards aparecem um embaixo do outro.
import { alturaDaTela } from './altura.js';

if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
  for (const baralho of document.querySelectorAll('.baralho')) montar(baralho);

function montar(baralho) {
  const cards = [...baralho.querySelector('.pilha').children];
  const titulo = baralho.querySelector('h2');
  const PASSO = +(baralho.dataset.passo ?? .8); // quanto da altura da tela se rola para passar cada carta
  let pedido = 0, ativo = -1, empilhado = false;

  function atualizar() {
    pedido = 0;
    const A = alturaDaTela(); // não muda quando a barra do navegador some: senão a pilha vira lista no meio da rolagem
    // só empilha se a carta mais alta couber inteira na tela; em celular pequeno ou deitado, fica em lista
    empilhado = A >= Math.max(...cards.map((c) => c.offsetHeight)) + titulo.offsetHeight + 90;
    baralho.classList.toggle('empilhado', empilhado);
    if (!empilhado) {
      cards.forEach((c) => { c.style.transform = c.style.zIndex = c.style.visibility = ''; c.querySelector('video')?.pause(); });
      ativo = -1; return;
    }
    baralho.style.setProperty('--extra', `${(cards.length - 1) * PASSO * A}px`);
    const r = baralho.getBoundingClientRect();
    const andou = Math.min(cards.length - 1, Math.max(0, -r.top / (A * PASSO)));
    cards.forEach((card, i) => {
      const d = i - andou, atras = Math.min(d, 2.5); // negativo = já saiu; 0 = na frente; no máximo duas pontas aparecem atrás
      card.style.zIndex = cards.length - i;
      card.style.visibility = d <= -.97 || d > 3 ? 'hidden' : ''; // quem já saiu ou está muito atrás não deixa sombra
      card.style.transform = d < 0 ? `translateY(${d * 112}%)` : `translateY(${atras * 28}px) scale(${1 - atras * .04})`;
    });
    // o vídeo toca só na carta da frente, e só com a seção na tela
    const naTela = r.top < A * .6 && r.bottom > A * .4;
    const novo = naTela ? Math.round(andou) : -1;
    if (novo === ativo) return;
    ativo = novo;
    cards.forEach((card, i) => {
      const v = card.querySelector('video');
      if (!v) return;
      if (i === ativo) v.play().catch(() => {}); else v.pause();
    });
  }
  const irPara = (i) => scrollTo({ top: baralho.getBoundingClientRect().top + scrollY + i * PASSO * alturaDaTela() });
  const pedir = () => { pedido ||= requestAnimationFrame(atualizar); };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  // Quem navega pelo teclado: a página rola até a carta do link escolhido
  cards.forEach((card, i) => card.addEventListener('focusin', (e) => {
    if (empilhado && e.target.matches(':focus-visible')) irPara(i);
  }));
  atualizar();
}
