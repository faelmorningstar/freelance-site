# freelance-site

Site para divulgar minhas habilidades como freelancer: criação de sites para restaurantes e pequenos negócios de Passos (MG).

**Em construção.** Tudo que aparece marcado em amarelo na página, preços inclusive, ainda não foi confirmado.

## Como abrir

O 3D não funciona abrindo o arquivo com dois cliques, porque o navegador bloqueia módulos fora de um servidor. Na pasta do projeto, rode:

```
python3 -m http.server 8000
```

Depois abra <http://localhost:8000>. A letra dos títulos vem do Fontshare: veja [fontes/LEIA-ME.md](fontes/LEIA-ME.md).

## O que tem em cada pasta

| Pasta | Para que serve |
|---|---|
| `index.html` | Os textos e a ordem das sessões |
| `css/` | Aparência. As cores do site inteiro ficam no começo de `estilo.css` |
| `js/` | Igreja 3D, ícone do WhatsApp, cards, carrossel e transições |
| `img/`, `videos/`, `modelos/` | Fotos, vídeos dos projetos e a logo 3D |
| `vendor/` | three.js, a biblioteca de 3D (licença MIT) |
| `ferramentas/` | Scripts que geram as estátuas e deixam os modelos 3D mais leves |

É HTML, CSS e JavaScript puros: não precisa instalar nem compilar nada.

## Evolução

O histórico de commits começa em 30/12/2026. As versões anteriores não foram guardadas no Git, então ficam resumidas aqui.

**28/12/2026**
- Primeiro teste do topo, com a igreja matriz de Passos em 3D descendo com a rolagem.
- Versão Art Déco, deixada de lado depois.

**29/12/2026**
- Visual mais sóbrio: igreja apagada ao centro, como cenário.

**30/12/2026**
- Igreja refeita a partir de uma foto de frente e ícone do WhatsApp em 3D.
- Sessões de informação: projetos, preços, como funciona, números em gráfico, dúvidas e contato.
- Paleta atual: creme, azul ultramar e gerânio. Títulos em Tanker.
- Palavras que surgem e somem com a rolagem, projetos e dúvidas em cards empilhados e carrossel da identidade.
- Apresentação em cards presos por alfinetes, com as ferramentas usadas.
- Imagens nos cards de dúvidas e regra da mensalidade.
- Seção 3D só com a logo em vidro; o jogo SEDE saiu do portfólio.
- Retirada da sombra escura atrás das frases da igreja.
- Frase do topo em um post-it.
- Formas de pagamento e contrato definidos nas dúvidas.
- Fechamento em creme, com formulário que abre o WhatsApp já com a mensagem escrita.
- Fechamento ajustado para caber inteiro em uma tela no computador.
- Convite do contato em um bilhete de papel preso por dois pins.
- "Como funciona" com a tela presa: a rolagem troca a etapa, como na vitrine do portfólio.
- Nuvens nos cantos livres das telas azuis.

**31/12/2026**
- Rolagem no celular: as sessões não mudam mais de altura quando a barra do navegador some, e o 3D ficou mais leve.
