"""Esculpe o anjo e a imagem central da igreja e grava em js/esculturas.js.

Por que assim: cada estátua é uma "massa de modelar" matemática. Somamos formas simples
(corpo, braços, penas) derretendo as emendas, e no fim tiramos um molde em triângulos.
As peças são desenho próprio: nenhum modelo de terceiros entra aqui.
Uso: python3 esculpir.py    (precisa de numpy, scikit-image e fast-simplification)
"""
import base64, json, os
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification

PASSO = .0042  # tamanho do grão da massa: menor = mais detalhe e mais demora


class Massa:
    def __init__(s, x, y, z):
        eixos = [np.arange(a, b, PASSO, dtype=np.float32) for a, b in (x, y, z)]
        s.o = np.array([x[0], y[0], z[0]])
        s.X, s.Y, s.Z = np.meshgrid(*eixos, indexing='ij')
        s.d = np.full(s.X.shape, 9, np.float32)

    def recorte(s, centro, raio):
        """Só mexe perto da peça, para não calcular a estátua inteira à toa."""
        f = []
        for i in range(3):
            a = int((centro[i] - raio - s.o[i]) / PASSO); b = int((centro[i] + raio - s.o[i]) / PASSO) + 2
            f.append(slice(max(a, 0), max(b, 1)))
        return tuple(f)

    def juntar(s, f, d, k=.02):
        """União macia: k é o quanto a emenda derrete."""
        v = s.d[f]
        if k <= 0: s.d[f] = np.minimum(v, d); return
        h = np.clip(.5 + .5 * (v - d) / k, 0, 1)
        s.d[f] = v * (1 - h) + d * h - k * h * (1 - h)

    def cavar(s, f, d, k=.008):
        v = s.d[f]; h = np.clip(.5 - .5 * (v + d) / k, 0, 1)
        s.d[f] = v * (1 - h) - d * h + k * h * (1 - h)

    def capsula(s, a, b, r1, r2, k=.02, cavar=False):
        a, b = np.array(a, float), np.array(b, float)
        f = s.recorte((a + b) / 2, np.linalg.norm(b - a) / 2 + max(r1, r2) + k + .02)
        P = [s.X[f] - a[0], s.Y[f] - a[1], s.Z[f] - a[2]]; e = b - a
        h = np.clip(sum(P[i] * e[i] for i in range(3)) / (e @ e), 0, 1)
        d = np.sqrt(sum((P[i] - e[i] * h) ** 2 for i in range(3))) - (r1 + (r2 - r1) * h)
        (s.cavar if cavar else s.juntar)(f, d, k)

    def elipse(s, c, r, k=.02, cavar=False):
        f = s.recorte(c, max(r) + k + .02)
        q = np.sqrt(sum(((A[f] - c[i]) / r[i]) ** 2 for i, A in enumerate((s.X, s.Y, s.Z))))
        (s.cavar if cavar else s.juntar)(f, (q - 1) * min(r), k)

    def pena(s, base, ang, comp, larg, z, arco=0.):
        """Pena chata, com nervura no meio e ponta arredondada."""
        c = np.array([base[0] + np.cos(ang) * comp / 2, base[1] + np.sin(ang) * comp / 2, z])
        f = s.recorte(c, comp / 2 + larg + .03)
        dx, dy = s.X[f] - base[0], s.Y[f] - base[1]
        u = dx * np.cos(ang) + dy * np.sin(ang); v = -dx * np.sin(ang) + dy * np.cos(ang)
        t = np.clip(u / comp, 0, 1); v = v - arco * comp * t * t
        meia = larg * (.55 + .45 * np.sin(np.pi * np.clip(t * .9 + .05, 0, 1)))
        plano = np.sqrt((v / meia) ** 2 + (np.maximum(np.abs(u - comp / 2) - comp / 2 + larg, 0) / larg) ** 2)
        esp = .011 * (1 - .55 * np.clip(np.abs(v) / meia, 0, 1)) + .004 * np.exp(-(v / .004) ** 2)
        d = np.maximum((plano - 1) * larg * .7, np.abs(s.Z[f] - z + .05 * t * t) - esp)
        s.juntar(f, d, .003)

    def tunica(s, perfil, pregas, forca, giro=0.):
        """Roupa pregueada: as pregas abrem de cima para baixo, como coluna canelada."""
        ys, rx, rz = np.array(perfil).T
        a = np.interp(s.Y, ys, rx); b = np.interp(s.Y, ys, rz)
        t = np.arctan2(s.Z / b, s.X / a)
        solto = np.clip((ys[-1] * .74 - s.Y) / (ys[-1] * .74), 0, 1)
        onda = np.abs(np.sin(t * pregas / 2 + giro * s.Y + .5 * np.sin(t * 2 + s.Y * 5))) ** .7 - .62
        fina = np.abs(np.sin(t * pregas * 1.5 + s.Y * 9)) - .6
        q = np.sqrt((s.X / a) ** 2 + (s.Z / b) ** 2)
        d = (q - 1 - forca * (.25 + solto) * onda - .012 * fina) * np.minimum(a, b) * .8
        d = np.maximum(d, np.maximum(ys[0] - s.Y, s.Y - ys[-1]))
        s.juntar(np.s_[:, :, :], d, .012)

    def cabeca(s, y, barba=False, vira=0.):
        z = .012
        s.capsula((0, y - .115, 0), (0, y - .05, .004), .028, .025, .02)
        s.elipse((0, y, z), (.047, .061, .054), .01)
        s.elipse((0, y - .034, z + .02), (.029, .028, .032), .014)               # queixo
        for l in (-1, 1):
            s.elipse((l * .019, y + .006, z + .053), (.0125, .0085, .013), .006, cavar=True)  # olhos
            s.elipse((l * .019, y + .004, z + .044), (.009, .006, .008), .002)
            s.capsula((l * .008, y + .017, z + .053), (l * .031, y + .017, z + .043), .004, .003, .005)
            s.elipse((l * .024, y - .016, z + .036), (.014, .013, .013), .01)
        s.capsula((0, y + .014, z + .053), (0, y - .009, z + .063), .0045, .0075, .005)  # nariz
        s.capsula((-.010, y - .0235, z + .051), (.010, y - .0235, z + .051), .0038, .0038, .003)
        s.capsula((-.008, y - .031, z + .050), (.008, y - .031, z + .050), .004, .004, .003)
        # Cabelo em mechas onduladas, repartido no meio
        s.elipse((0, y + .018, z - .016), (.056, .058, .056), .008)
        comp = 9 if barba else 6
        for l in (-1, 1):
            for m in range(7):
                ang = .35 + m * .36
                p = np.array([l * .008, y + .072 - m * .003, z + .022 - m * .013])
                for n in range(comp):
                    q = np.array([l * (.012 + .049 * np.sin(min((n + 1) * .42, 1.9)) + .006 * np.sin(n * 1.9 + m)),
                                  y + .066 - (n + 1) * .0175 - .0006 * n * n,
                                  z + .040 * np.cos(ang) * (1 if n < 4 else .7) - .012 * (m > 3)])
                    s.capsula(p, q, .0115, .0105, .004); p = q
        if barba:
            for i in range(9):
                x = (i - 4) * .0075
                s.capsula((x, y - .032, z + .043 - abs(x) * .5), (x * .55, y - .078 + abs(x) * .7, z + .043), .0085, .004, .004)
            for l in (-1, 1): s.capsula((l * .002, y - .019, z + .057), (l * .017, y - .028, z + .046), .0045, .003, .003)

    def mao(s, p, dir, frente=(0, 0, 1), aberta=1.):
        p, d, n = (np.array(v, float) for v in (p, dir, frente)); d /= np.linalg.norm(d)
        l = np.cross(d, n); l /= np.linalg.norm(l)
        s.capsula(p, p + d * .024, .0125, .0145, .008)
        for i, c in enumerate((.026, .031, .029, .023)):
            b = p + d * .03 + l * (i - 1.5) * .0085
            s.capsula(b, b + d * c + l * (i - 1.5) * .004 * aberta + n * .006, .0052, .0040, .002)
        b = p + d * .010 - l * .012
        s.capsula(b, b + d * .018 - l * .017 + n * .006, .0058, .0045, .003)

    def braco(s, ombro, cotovelo, punho, manga=.05):
        s.capsula(ombro, cotovelo, .036, .029, .02)
        s.capsula(cotovelo, punho, .024, .0135, .010)
        o, c, p = (np.array(v, float) for v in (ombro, cotovelo, punho))
        # Manga larga caindo do antebraço, em dobras
        for i in range(6):
            t = .05 + i * .13; q = c + (p - c) * t
            s.capsula(q, q + np.array([0, -manga * (.7 + .8 * np.sin(i * .62 + .4)), -.006 + .012 * (i % 2)]), .021, .0085, .007)

    def molde(s, alvo):
        s.d[[0, -1]] = 1; s.d[:, [0, -1]] = 1; s.d[:, :, [0, -1]] = 1
        v, f, _, _ = marching_cubes(s.d, 0, spacing=(PASSO,) * 3)
        v += s.o
        v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), 1 - alvo / len(f), agg=3)
        return v, f


def anjo():
    m = Massa((-.68, .68), (-.02, 1.36), (-.24, .26))
    # Asas erguidas em três camadas, abertas em leque
    for l in (-1, 1):
        a = lambda g: np.radians(g if l > 0 else 180 - g)
        raiz = lambda x, y: (l * x, y)
        for i in range(10): m.pena(raiz(.05 + i * .017, .70 + i * .011), a(80 - i * 10), .56 - i * .026, .034, -.100 - .0035 * (i % 2), -l * .10)
        for i in range(9): m.pena(raiz(.05 + i * .014, .70 + i * .010), a(78 - i * 10), .37 - i * .014, .030, -.080 - .003 * (i % 2), -l * .08)
        for i in range(8): m.pena(raiz(.045 + i * .011, .70 + i * .009), a(76 - i * 10.5), .22 - i * .006, .026, -.062 - .003 * (i % 2), -l * .05)
        m.capsula((l * .03, .70, -.055), (l * .15, .82, -.058), .03, .018, .02)
    m.tunica([(0, .150, .125), (.04, .140, .118), (.25, .108, .092), (.45, .088, .074), (.56, .070, .058), (.66, .088, .066), (.75, .098, .060), (.80, .070, .048), (.83, .034, .032)], 13, .25, 1.5)
    for y in (.555, .570, .585): m.capsula((-.055, y, .038), (.055, y, .038), .009, .009, .003)  # faixa em três degraus, bem Art Déco
    for l in (-1, 1):
        m.capsula((l * .035, .56, .058), (l * .05, .30, .100), .010, .013, .004)
        m.elipse((l * .034, .69, .050), (.033, .035, .024), .02)
        m.capsula((l * .012, .60, .066), (l * .06, .80, .034), .007, .009, .004)
    # Um braço ergue a trombeta; o outro repousa no peito
    m.braco((.088, .775, 0), (.200, .790, .060), (.158, .945, .128), .06)
    m.mao((.158, .950, .128), (-.15, .9, .1))
    m.braco((-.088, .775, 0), (-.155, .640, .055), (-.035, .690, .105), .05)
    m.mao((-.035, .690, .105), (.9, .35, .1))
    m.capsula((.012, .925, .085), (.30, 1.07, .215), .0065, .0085, .002)
    m.capsula((.26, 1.05, .197), (.315, 1.078, .222), .010, .034, .004)
    m.capsula((.300, 1.070, .215), (.335, 1.088, .231), .004, .034, .002, cavar=True)
    m.cabeca(.945)
    for x in (-.045, .05): m.elipse((x, .008, .125), (.024, .016, .035), .006)
    return m.molde(20000)


def bom_jesus():
    m = Massa((-.42, .42), (-.02, 1.32), (-.22, .26))
    m.tunica([(0, .158, .128), (.04, .148, .12), (.3, .118, .098), (.5, .105, .084), (.64, .098, .074), (.76, .112, .068), (.82, .088, .054), (.86, .036, .034)], 11, .22, .8)
    # Manto cruzado: dobras longas do ombro até a barra
    for i in range(8):
        t = i / 7
        m.capsula((-.095 + .03 * t, .80 - .02 * t, .035), (.03 + .085 * t, .50 - .10 * t, .096 - .035 * t), .012, .014, .005)
        m.capsula((.03 + .085 * t, .50 - .10 * t, .096 - .035 * t), (.055 + .10 * t, .10, .108 - .06 * t), .014, .015, .005)
    for l in (-1, 1): m.capsula((l * .06, .815, .02), (l * .125, .10, -.045), .034, .05, .02)
    # Como na foto da matriz: um braço erguido em bênção e o outro abraçando a cruz
    m.braco((-.100, .800, 0), (-.190, .840, .040), (-.185, 1.010, .075), .07); m.mao((-.185, 1.010, .075), (-.05, 1, .05))
    m.braco((.100, .800, 0), (.220, .690, .060), (.150, .800, .165), .07); m.mao((.150, .800, .165), (-.6, .5, .1))
    def trave(a, b, l, p):  # madeira de seção quadrada
        a, b = np.array(a, float), np.array(b, float); c = b - a; n = np.linalg.norm(c); c /= n
        P = [m.X - a[0], m.Y - a[1], m.Z - a[2]]; u = sum(P[i] * c[i] for i in range(3))
        v = -P[0] * c[1] + P[1] * c[0]; w = P[2] - u * c[2]
        m.juntar(np.s_[:, :, :], np.maximum(np.maximum(np.abs(u - n / 2) - n / 2, np.abs(v) - l), np.abs(w) - p), .003)
    trave((-.005, .03, .190), (.170, 1.04, .120), .021, .016)
    trave((.030, .925, .140), (.290, .875, .130), .021, .016)
    m.cabeca(.985, barba=True)
    # Resplendor: aro liso e largo atrás da cabeça
    for i in range(48):
        a, b = i * np.pi / 24, (i + 1) * np.pi / 24
        m.capsula((np.cos(a) * .165, 1.02 + np.sin(a) * .165, -.045), (np.cos(b) * .165, 1.02 + np.sin(b) * .165, -.045), .0095, .0095, .002)
    for g in (90, 30, 150):
        c, s = np.cos(np.radians(g)), np.sin(np.radians(g)); m.capsula((c * .05, 1.02 + s * .05, -.045), (c * .165, 1.02 + s * .165, -.045), .006, .006, .002)
    return m.molde(20000)


def gravar():
    saida = {}
    for nome, f in (('anjo', anjo), ('bomJesus', bom_jesus)):
        v, t = f(); lo, hi = v.min(0), v.max(0)
        q = np.round((v - lo) / (hi - lo) * 65535).astype('<u2')
        assert len(v) < 65536
        saida[nome] = dict(min=lo.round(5).tolist(), tam=(hi - lo).round(5).tolist(), p=base64.b64encode(q.tobytes()).decode(), t=base64.b64encode(t.astype('<u2').tobytes()).decode())
        print(nome, len(v), 'pontos', len(t), 'triangulos')
    onde = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'js', 'esculturas.js')
    with open(onde, 'w') as a:
        a.write('// Gerado por ferramentas/esculpir.py. Nao editar a mao: mude o script e rode de novo.\nexport default ' + json.dumps(saida) + ';\n')


gravar()
