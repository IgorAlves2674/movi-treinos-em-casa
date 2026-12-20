/// <reference types="node" />
/**
 * Gera o arquivo de exercícios deste lote: cardio com corda (os de aparelho, como
 * esteira, bicicleta e elíptico, saíram do app). Os movimentos são contínuos (funções em src/figure/motion.ts).
 * Uso (na pasta movi-app): npx tsx scripts/autoria/cardio-equipamento.ts
 */
import { writeFileSync } from 'node:fs';

import { ordered, toJson } from './lib';

const OUT = 'src/content/exercises/cardio_equipamento.json';
type Any = Record<string, any>;
const ex: Any[] = [];
function add(e: Any) {
  ex.push({
    apelidos: [],
    musculos_secundarios: [],
    padrao_movimento: 'cardio',
    unidade: 'tempo',
    variacao_mais_facil: null,
    variacao_mais_dificil: null,
    impacto: 'baixo',
    barulho: 'baixo',
    unilateral: false,
    posicao: 'em_pe',
    ...e,
  });
}
const anim = (duracao_ms: number, props: Any, id: string, destaque: string[]) => ({
  tipo: 'boneco',
  duracao_ms,
  props,
  destaque,
  movimento: { type: 'continuous', id },
});

add({
  id: 'corda_alternada',
  nome: 'Pular corda alternando os pés',
  apelidos: ['corda corridinha', 'pular corda alternado'],
  musculo_principal: 'panturrilhas',
  musculos_secundarios: ['quadriceps', 'deltoide_anterior'],
  equipamentos: [['corda']],
  nivel: 2,
  variacao_mais_facil: 'pular_corda',
  variacao_mais_dificil: 'corda_dupla',
  impacto: 'medio',
  barulho: 'medio',
  vistas: ['lateral', 'frente'],
  animacao: anim(900, { rope: true }, 'corda_alternada', ['panturrilhas', 'quadriceps']),
  passo_a_passo: [
    'Segure as pontas da corda com os cotovelos perto do corpo.',
    'Gire a corda com os punhos e, a cada volta, passe por cima dela com um pé de cada vez.',
    'Mantenha os saltos baixos, na ponta dos pés, como uma corridinha no lugar.',
    'Siga num ritmo constante pelo tempo indicado.',
  ],
  erros_comuns: ['Girar a corda com os braços inteiros em vez dos punhos.', 'Levantar demais os joelhos.'],
});

add({
  id: 'corda_dupla',
  nome: 'Corda dupla',
  apelidos: ['double under', 'pular corda duplo'],
  musculo_principal: 'panturrilhas',
  musculos_secundarios: ['quadriceps', 'deltoide_anterior', 'antebraco'],
  equipamentos: [['corda']],
  nivel: 5,
  variacao_mais_facil: 'corda_alternada',
  impacto: 'alto',
  barulho: 'alto',
  vistas: ['lateral', 'frente'],
  animacao: anim(760, { rope: true }, 'corda_dupla', ['panturrilhas', 'quadriceps']),
  passo_a_passo: [
    'Comece pulando corda normal para pegar o ritmo.',
    'Dê um pulo mais alto e gire a corda mais rápido, para ela passar duas vezes embaixo dos pés.',
    'Aterrisse na ponta dos pés, com os joelhos levemente dobrados.',
    'Intercale pulos simples se precisar recuperar o ritmo.',
  ],
  erros_comuns: ['Dobrar os joelhos para a frente em vez de pular mais alto.', 'Abrir os braços, perdendo velocidade na corda.'],
});

writeFileSync(OUT, toJson({ versao: 1, exercicios: ex.map(ordered) }));
console.log(ex.length, 'exercícios');
