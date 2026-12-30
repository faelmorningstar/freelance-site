// =========================================================
// Transição das palavras: funciona como uma cortina subindo.
// Ao chegar, cada palavra sobe um pouco e aparece.
// Ao sair, o texto se apaga da última palavra para a primeira (de baixo para cima).
// Quem pediu menos animação no aparelho vê tudo pronto, sem nada disso.
// =========================================================
const raiz = document.documentElement;
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const entre = (v, i, f) => Math.min(1, Math.max(0, (v - i) / (f - i)));

// Embrulha cada palavra num <span>, sem mexer nos links e nos destaques
function separar(no, palavras) {
  for (const filho of [...no.childNodes]) {
    if (filho.nodeType === 1) {
      // a marca amarela e os links aparecem inteiros, para não perder fundo nem sublinhado
      if (filho.matches('mark, a')) { filho.classList.add('palavra'); if (filho.matches('a')) filho.classList.add('parada-no-lugar'); palavras.push(filho); }
      else separar(filho, palavras);
    } else if (filho.nodeType === 3 && filho.data.trim()) {
      const novo = document.createDocumentFragment();
      for (const parte of filho.data.split(/(\s+)/)) {
        if (!parte.trim()) { novo.append(parte); continue; }
        const s = document.createElement('span');
        s.className = 'palavra'; s.textContent = parte;
        palavras.push(s); novo.append(s);
      }
      filho.replaceWith(novo);
    }
  }
}

function prepararTextos() {
  const TEXTO = 'h1,h2,h3,p,li,th,td,summary', INTEIRO = '.numero,.botao,.secundario,article>a,.pontos,.logos img';
  const itens = [];
  for (const secao of document.querySelectorAll('.parada,.sobre,.bloco')) {
    for (const el of secao.querySelectorAll(`${TEXTO},${INTEIRO}`)) {
      // respostas das dúvidas ficam de fora: quem clicou quer ler na hora
      if (el.closest('details') && !el.matches('summary')) continue;
      if (el.closest('.legendas, .palco, .pilha, .trilho, .menu, .caixas')) continue; // trocam por clique: aparecem na hora
      const inteiro = el.matches(INTEIRO);
      if (!inteiro && el.querySelector(TEXTO)) continue; // só o texto da ponta, não a caixa que o contém
      const palavras = [];
      if (inteiro) { el.classList.add('palavra', 'parada-no-lugar'); palavras.push(el); } else separar(el, palavras);
      palavras.forEach((p, i) => p.style.setProperty('--i', i));
      el.style.setProperty('--n', palavras.length);
      const presa = el.closest('.etapas'); // título preso na tela: conta pelo bloco inteiro, não pela própria altura
      itens.push({ el, secao: presa ?? secao, cheia: presa !== null || !secao.matches('.bloco') || secao.querySelector('.baralho, .janela') !== null, ultimo: '' });
    }
  }
  // os cards pendurados usam a mesma conta: chegam tortos e balançam até o lugar com a rolagem
  for (const el of document.querySelectorAll('.alfinete')) itens.push({ el, secao: el.closest('.sobre'), cheia: true, ultimo: '' });
  return itens;
}

function animarTextos(itens) {
  let pedido = 0;
  function atualizar() {
    pedido = 0;
    const A = innerHeight, celular = innerWidth <= 760;
    const resta = raiz.scrollHeight - A - scrollY; // quanto falta para o fim da página
    // 1º mede tudo, 2º escreve tudo: misturar os dois trava a rolagem
    const contas = itens.map(({ el, secao, cheia }) => {
      let entra, sai;
      if (cheia) { // topo, paradas da igreja e "quem faz": a seção inteira manda
        const r = secao.getBoundingClientRect();
        entra = secao.id === 'topo' ? 1 : entre((A - r.top) / A, .45, .9);
        sai = entre((A - r.bottom) / A, .15, .55);
        if (secao.matches('.bloco')) entra = entre((A - r.top) / A, .3, .8);
      } else { // informações: cada texto conta a própria altura na tela
        const r = el.getBoundingClientRect();
        entra = Math.max(entre((A - r.top) / A, .02, celular ? .16 : .24), 1 - resta / (A * .2)); // no fim da página, tudo aparece
        sai = Math.min(1 - entre(r.bottom / A, .01, celular ? .1 : .16), resta / (A * .2)); // e nada fica apagado na última tela
      }
      return `${entra.toFixed(3)} ${sai.toFixed(3)}`;
    });
    contas.forEach((conta, k) => {
      const item = itens[k];
      if (conta === item.ultimo) return;
      item.ultimo = conta;
      const [entra, sai] = conta.split(' ');
      item.el.style.setProperty('--entra', entra);
      item.el.style.setProperty('--sai', sai);
    });
  }
  const pedir = () => { pedido ||= requestAnimationFrame(atualizar); };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  new ResizeObserver(pedir).observe(document.querySelector('main'));
  atualizar();
  raiz.classList.add('com-transicao'); // só esconde palavras depois que tudo deu certo
}

// ===== Gráficos: 100 pontos = 100 pessoas, enchendo de baixo para cima =====
function prepararGraficos() {
  for (const grafico of document.querySelectorAll('.grafico')) {
    const total = +grafico.dataset.valor, quase = 'quase' in grafico.dataset;
    const pontos = grafico.querySelector('.pontos'), numero = grafico.querySelector('.conta');
    for (let k = 0; k < 100; k++) {
      const p = document.createElement('i');
      const ordem = (9 - Math.floor(k / 10)) * 10 + k % 10; // a linha de baixo enche primeiro
      if (ordem < total) p.className = quase && ordem === total - 1 ? 'cheio metade' : 'cheio'; // "quase": o último fica pela metade
      p.style.setProperty('--o', ordem);
      pontos.append(p);
    }
    if (calmo || !('IntersectionObserver' in window)) continue;
    grafico.classList.add('esperando');
    numero.textContent = 0;
    const olho = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      olho.disconnect();
      grafico.classList.remove('esperando');
      const inicio = performance.now(), DURA = total * 32; // mesmo ritmo dos pontos no CSS
      (function contar(agora) {
        const f = entre(agora - inicio, 0, DURA);
        numero.textContent = Math.round(total * f);
        if (f < 1) requestAnimationFrame(contar);
      })(inicio);
    }, { threshold: .55 });
    olho.observe(pontos);
  }
}

prepararGraficos();
if (!calmo) animarTextos(prepararTextos());
