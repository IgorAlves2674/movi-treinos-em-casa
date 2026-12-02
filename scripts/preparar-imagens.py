"""Prepara as ilustrações dos exercícios para o app.

Uso (na pasta movi-app):  python scripts/preparar-imagens.py ../imagens-exercicios
Lê scripts/mapa-imagens-exercicios.json, separa as poses de cada imagem, limpa o fundo,
alinha as poses e grava assets/exercicios/<id>-<n>.webp e src/content/exercises/imagens.ts.
Precisa de Pillow e numpy.
"""
import glob
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

SRC = sys.argv[1]
OUT = 'assets/exercicios'
W, H = 780, 600  # 13:10, a mesma proporção do boneco
MARGIN = 0.05

# Reprovadas na conferência: continuam com o boneco até chegar a imagem nova.
# Quando a nova chegar, aponte o mapa para ela e tire o id daqui.
REFAZER: set[str] = set()
# Nome do arquivo escrito no canto da imagem (apagar).
COM_TEXTO = {'agachamento_livre', 'agachamento_goblet'}
# Começo e fim invertidos em relação ao passo a passo.
INVERTER = {'supino_chao_halteres', 'supino_chao_barra', 'triceps_frances_sentado', 'burpee_sem_salto'}
# Têm parede ou porta: não apagar o cinza ligado ao fundo.
COM_CENARIO = {'agachamento_parede', 'alongamento_panturrilha', 'flexao_parede', 'triceps_elastico'}
# O encaixe automático erra nestes: alinhar pelo meio dos pés.
PELOS_PES = {'agachamento_barra', 'stiff_halteres', 'levantamento_terra', 'terra_sumo_kettlebell',
             'clean_press_kettlebell', 'swing_kettlebell', 'swing_uma_mao', 'thruster_halteres', 'burpee',
             'agachamento_salto'}
FUNDO_CINZA = {'alongamento_peitoral': 232}


def limpar(ex, im):
    a = np.asarray(im.convert('L')).astype(np.float32)
    if ex in COM_TEXTO:
        a[:56, :660] = 255
    if ex in FUNDO_CINZA:
        a = np.minimum(255, a * 255 / FUNDO_CINZA[ex])
    # Fundo e sombras do chão: tudo que é claro e ligado à borda vira branco.
    removido = 0
    if ex not in COM_CENARIO:
        claro = Image.fromarray(((a > 150) * 255).astype(np.uint8)).convert('L')
        borda = Image.new('L', (claro.width + 2, claro.height + 2), 255)
        borda.paste(claro, (1, 1))
        ImageDraw.floodfill(borda, (0, 0), 128)
        fundo = np.asarray(borda)[1:-1, 1:-1] == 128
        removido = int((fundo & (a < 235)).sum())
        # Só pixels longe do contorno, para não serrilhar o traço.
        perto = np.asarray(Image.fromarray(((a < 110) * 255).astype(np.uint8)).resize(
            (claro.width // 2, claro.height // 2), Image.BOX).point(lambda v: 255 if v else 0).resize(claro.size, Image.BILINEAR)) > 0
        a[fundo & (~perto)] = 255
    # Clareia a pele cinza para um tom comum.
    hist = np.histogram(a, bins=256, range=(0, 256))[0]
    tom = 185 + int(hist[185:246].argmax())
    if ex not in COM_CENARIO and hist[tom] > 1500 and tom < 238:
        a = np.where(a <= tom, a * 238 / tom, 238 + (a - tom) * 17 / (255 - tom))
    a[a >= 250] = 255
    return np.clip(a, 0, 255).astype(np.uint8), removido, tom


def poses(a):
    cols = (a < 215).any(axis=0)
    runs, s = [], None
    for x, c in enumerate(list(cols) + [False]):
        if c and s is None:
            s = x
        elif not c and s is not None:
            if runs and s - runs[-1][1] < 6:
                runs[-1][1] = x
            elif x - s > 3:
                runs.append([s, x])
            s = None
    out = []
    for i, (x0, x1) in enumerate(runs):
        # inclui a margem suave até o meio do vão
        l = 0 if i == 0 else (runs[i - 1][1] + x0) // 2
        r = a.shape[1] if i == len(runs) - 1 else (x1 + runs[i + 1][0]) // 2
        out.append(a[:, l:r])
    return out


def deslocamento(p, q):
    """Deslocamento horizontal de q que melhor encaixa o traço dele no de p."""
    n = p.shape[1] + q.shape[1]
    e = lambda m: (m < 110).astype(np.float32)
    f = np.fft.rfft(e(p), n, axis=1) * np.conj(np.fft.rfft(e(q), n, axis=1))
    c = np.fft.irfft(f.sum(axis=0), n)
    k = np.convolve(np.r_[c[-8:], c, c[:8]], np.ones(5), 'same')[8:-8]
    d = int(k.argmax())
    return d - n if d > n - q.shape[1] else d


def meio_dos_pes(p):
    ys = np.where((p < 110).any(axis=1))[0]
    xs = np.where((p[ys.max() - 70:ys.max() + 1] < 110).any(axis=0))[0]
    # Burpee: na prancha, os pés voltam para perto das mãos.
    if xs.max() - xs.min() > 500 and ys.max() - ys.min() < 400:
        xs = xs[xs > xs.max() - 160]
    return (int(xs.min()) + int(xs.max())) // 2


def montar(ex, ps):
    if ex in PELOS_PES:
        m = [meio_dos_pes(p) for p in ps]
        xs = [m[0] - k for k in m]
    else:
        xs = [0] + [deslocamento(ps[0], q) for q in ps[1:]]
    boxes = []
    for x, p in zip(xs, ps):
        ys_, xs_ = np.where(p < 235)
        boxes.append((x + xs_.min(), ys_.min(), x + xs_.max() + 1, ys_.max() + 1))
    x0, y0 = min(b[0] for b in boxes), min(b[1] for b in boxes)
    x1, y1 = max(b[2] for b in boxes), max(b[3] for b in boxes)
    e = min(W * (1 - 2 * MARGIN) / (x1 - x0), H * (1 - 2 * MARGIN) / (y1 - y0))
    cw, ch = W / e, H / e
    ox, oy = (x0 + x1 - cw) / 2, (y0 + y1 - ch) / 2
    res = []
    for x, p in zip(xs, ps):
        c = Image.new('L', (round(cw), round(ch)), 255)
        c.paste(Image.fromarray(p), (round(x - ox), round(-oy)))
        res.append(c.resize((W, H), Image.LANCZOS))
    return res


mapa = json.load(open('scripts/mapa-imagens-exercicios.json', encoding='utf-8'))
for f in glob.glob(f'{OUT}/*.webp'):
    os.remove(f)
linhas, total = [], 0
for ex, arq in mapa.items():
    if ex in REFAZER:
        continue
    a, removido, tom = limpar(ex, Image.open(os.path.join(SRC, arq)))
    ps = poses(a)
    if ex in INVERTER:
        ps.reverse()
    fr = montar(ex, ps)
    for i, im in enumerate(fr, 1):
        p = f'{OUT}/{ex}-{i}.webp'
        im.save(p, quality=80, method=6)
        total += os.path.getsize(p)
    if removido > 3000 or len(fr) != 2:
        print(f'{ex}: {len(fr)} pose(s), fundo removido {removido}, tom {tom}')
    linhas.append(f"  {ex}: [" + ', '.join(f"require('../../../assets/exercicios/{ex}-{i}.webp')" for i in range(1, len(fr) + 1)) + '],')

with open('src/content/exercises/imagens.ts', 'w', encoding='utf-8', newline='\n') as f:
    f.write("import type { ImageSourcePropType } from 'react-native';\n\n"
            '// Gerado por scripts/preparar-imagens.py. Não edite à mão.\n'
            '/** Ilustrações de cada exercício: uma por pose, na ordem do movimento. */\n'
            'export const imagensExercicios: Record<string, ImageSourcePropType[] | undefined> = {\n'
            + '\n'.join(linhas) + '\n};\n')
print(len(linhas), 'exercícios,', round(total / 1e6, 2), 'MB')
