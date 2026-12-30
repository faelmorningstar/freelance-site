# Faz as nuvens da seção 3D: enche um volume de "bolas de algodão", rói as bordas com ruído
# e calcula quanta luz atravessa, como numa nuvem de verdade. Uso: python fazer-nuvens.py [1 2 3]
import sys, pathlib
import numpy as np
from scipy import ndimage as nd
from PIL import Image
L, A, P = 480, 240, 120  # largura, altura e profundidade do volume
SAIDA = pathlib.Path(__file__).parent.parent / 'img' / 'nuvens'
LUZ, SOMBRA = np.array([252, 249, 240.]), np.array([128, 146, 222.])  # creme claro no sol, azul da paleta na sombra

def ruido(sorte):
    soma = np.zeros((A, L, P), 'f4'); peso = 1.
    for n in (5, 10, 20, 40):  # do grumo grande ao fiapo
        g = sorte.random((n + 3, 2 * n + 3, n // 2 + 3), 'f4')
        z = nd.zoom(g, (A / (n + 1), L / (2 * n + 1), P / (n // 2 + 1)), order=1)[:A, :L, :P]
        soma += peso * (z - .5); peso *= .56
    return soma

def nuvem(k):
    # semente e formato: (quantas bolas, altura do topo, comprimento)
    semente, bolas, alto, longo = {1: (11, 26, .62, .36), 2: (24, 22, .34, .40), 3: (37, 16, .5, .27)}[k]
    sorte = np.random.default_rng(semente)
    y, x, z = np.ogrid[0:A, 0:L, 0:P]
    corpo = np.full((A, L, P), -1., 'f4')
    for _ in range(bolas):
        u = sorte.normal(0, .5); u = float(np.clip(u, -1, 1))
        r = A * (.10 + .13 * (1 - abs(u)) * sorte.uniform(.6, 1.2))
        cx, cz = L * (.5 + u * longo), P * sorte.uniform(.38, .62)
        cy = A * .72 - r * .5 - A * alto * .6 * (1 - u * u) * sorte.random()
        d = 1 - np.sqrt(((x - cx) / 1.25) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / r
        corpo = np.maximum(corpo, d.astype('f4'))
    dens = np.clip((corpo + ruido(sorte) * .95) * 2.2, 0, 1)
    dens *= np.clip((A * .80 - y) / (A * .16), 0, 1)  # base mais reta e desmanchada
    # some antes de chegar na borda da imagem
    dens *= np.clip(np.minimum(x, L - 1 - x) / 40, 0, 1) * np.clip(y / 16, 0, 1)
    luz = np.exp(-np.cumsum(dens, 0) * .035)  # a luz vem de cima
    luz = nd.gaussian_filter(luz, 1.5)
    passa = np.exp(-np.cumsum(dens, 2) * .075); frente = np.concatenate([np.ones((A, L, 1), 'f4'), passa[:, :, :-1]], 2)
    peso = frente - passa
    alfa = peso.sum(2); brilho = (peso * luz).sum(2) / np.maximum(alfa, 1e-3)
    brilho = np.clip(brilho * 1.25 + .12, 0, 1)[..., None]
    img = np.dstack([SOMBRA + (LUZ - SOMBRA) * brilho, np.clip(alfa * 1.05, 0, 1) * 255]).clip(0, 255).astype('uint8')
    im = Image.fromarray(img, 'RGBA').resize((960, 480), Image.BICUBIC)
    im = im.crop(im.getchannel('A').point(lambda v: 255 * (v > 3)).getbbox())
    im.save(SAIDA / f'{k}.webp', quality=78, method=6); print(k, im.size, (SAIDA / f'{k}.webp').stat().st_size)

for k in map(int, sys.argv[1:] or '123'): nuvem(k)
