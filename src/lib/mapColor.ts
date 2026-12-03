// Escala de cor por densidade, compartilhada entre o mapa-múndi e o mapa por
// estado/província: acento claro (menos itens) → acento escuro (mais itens).
// Sem itens = cinza claro (mesma cor nos dois mapas, para consistência
// visual). Usa as variáveis CSS de tema (--color-amber-*, sobrescritas por
// [data-theme="x"] em src/themes.css) em vez de hex fixos, para que o mapa
// acompanhe a família de tema ativa (Ametista, Morganita etc.) — ver memória
// "temas-app-decisoes". EMPTY_STATE_COLOR fica em hex fixo (não var(--color-
// stone-300)): temas _light invertem a rampa stone, então a variável viraria
// escura no modo claro — aqui queremos o MESMO cinza claro nos dois modos.
export const EMPTY_STATE_COLOR = '#d6d3d1' // stone-300 (cinza claro, fixo em qualquer tema)

const BAND_COLORS = [
  'var(--map-band-1, var(--color-amber-100))',
  'var(--map-band-2, var(--color-amber-200))',
  'var(--map-band-3, var(--color-amber-400))',
  'var(--map-band-4, var(--color-amber-600))', // acento mais escuro
]

export interface ColorScale {
  colorFor(count: number): string
  legend: { label: string; color: string }[]
}

// Cortes por MAGNITUDE (não por ranking/percentil) da distribuição real das
// contagens > 0 desta coleção/vista, em vez de faixas fixas (10/50/200) —
// numa coleção pequena a banda mais escura nunca era alcançada (só a partir
// de 200 itens no mesmo país). Duas versões anteriores: quantil por RANKING
// (25/50/80% dos países, não dos valores) jogava qualquer coisa acima da
// mediana na mesma banda, sem diferenciar quem tinha bem mais; escala em
// raiz quadrada corrigiu isso mas ainda espalhava demais o topo — um país
// com 700 virava sozinho a banda mais escura, deixando 200-350 (também bem
// concentrados) numa banda "média". Log comprime mais o topo: países
// realmente concentrados (a cauda alta da distribuição) tendem a cair juntos
// na banda mais escura, sobrando resolução pra diferenciar a maioria dos
// países com poucos itens — que é onde a variação costuma importar mais
// numa coleção pessoal.
function buildBreaks(positiveCounts: number[]): [number, number, number] {
  if (positiveCounts.length === 0) return [0, 0, 0]
  const min = Math.min(...positiveCounts)
  const max = Math.max(...positiveCounts)
  if (min === max) return [max - 1, max - 1, max - 1] // um único valor presente: vai todo pra banda mais escura

  const tMin = Math.log(min)
  const tMax = Math.log(max)
  const breakAt = (fraction: number) => Math.exp(tMin + fraction * (tMax - tMin))
  return [breakAt(1 / 4), breakAt(1 / 2), breakAt(3 / 4)]
}

function legendLabel(lower: number, upper: number | null): string {
  if (upper === null) return `${lower}+`
  // Cortes fracionários muito próximos podem arredondar (floor) pro mesmo
  // inteiro ou até inverter lower/upper — banda residual sem nenhum valor
  // inteiro dentro dela; mostra só o "lower" em vez de um intervalo inválido.
  return upper <= lower ? `${lower}` : `${lower}–${upper}`
}

/**
 * Monta a escala de cor a partir das contagens realmente presentes nesta
 * vista (mapa-múndi inteiro, ou só os estados de um país). Cada mapa calcula
 * a sua própria escala — dois países diferentes, ou o mundo inteiro vs. um
 * país só, têm distribuições distintas e por isso escalas distintas.
 */
export function buildColorScale(counts: Iterable<number>, emptyColor: string = EMPTY_STATE_COLOR): ColorScale {
  const positive = [...counts].filter((c) => c > 0)
  const [b1, b2, b3] = buildBreaks(positive)
  const f1 = Math.floor(b1)
  const f2 = Math.floor(b2)
  const f3 = Math.floor(b3)

  const colorFor = (count: number): string => {
    if (count <= 0) return emptyColor
    if (count <= b1) return BAND_COLORS[0]
    if (count <= b2) return BAND_COLORS[1]
    if (count <= b3) return BAND_COLORS[2]
    return BAND_COLORS[3]
  }

  const legend =
    positive.length === 0
      ? [{ label: '0', color: emptyColor }]
      : [
          { label: '0', color: emptyColor },
          { label: legendLabel(1, f1), color: BAND_COLORS[0] },
          { label: legendLabel(f1 + 1, f2), color: BAND_COLORS[1] },
          { label: legendLabel(f2 + 1, f3), color: BAND_COLORS[2] },
          { label: legendLabel(f3 + 1, null), color: BAND_COLORS[3] },
        ]

  return { colorFor, legend }
}
