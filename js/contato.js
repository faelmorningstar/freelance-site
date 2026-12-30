// Formulário do fim da página: junta nome, email e mensagem em um texto só e abre o WhatsApp.
// Nada passa por servidor: quem envia de fato é a pessoa, no WhatsApp dela.
const formulario = document.querySelector('.recado');

formulario.addEventListener('submit', (e) => {
  e.preventDefault(); // o navegador já conferiu os campos obrigatórios antes de chegar aqui
  const valor = (id) => formulario.querySelector('#' + id).value.trim();
  const linhas = [`Oi, Rafael! Sou ${valor('nome')}.`, valor('mensagem')];
  if (valor('email')) linhas.push(`Meu email: ${valor('email')}`);

  // um link de verdade funciona também onde o navegador bloqueia janelas abertas por código
  const link = document.createElement('a');
  link.href = `${formulario.action}?text=${encodeURIComponent(linhas.join('\n\n'))}`;
  link.target = '_blank'; link.rel = 'noopener';
  link.click();
});

// O ícone 3D do canto cobriria os campos: ele sai quando esta tela chega ao alto e volta se a pessoa subir
const icone = document.querySelector('.zap');
new IntersectionObserver(([e]) => icone.classList.toggle('guardado', e.isIntersecting), { rootMargin: '0px 0px -82% 0px' }).observe(document.querySelector('#contato'));
