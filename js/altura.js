// Altura da tela que não muda durante a rolagem.
// No celular, a barra de endereço some e volta, e o innerHeight muda junto. Quem mede por ele
// é como quem mede a parede com uma régua de elástico: a página se refaz no meio da leitura.
// Aqui a régua é o "svh": a altura da tela com a barra à mostra, que fica sempre igual.
const regua = document.createElement('div');
regua.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
document.body.append(regua);
export const alturaDaTela = () => regua.offsetHeight || innerHeight;
