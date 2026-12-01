import { renderRichText } from './RichText'

/**
 * Renderiza texto livre com suporte a ***negrito+itálico***, **negrito** e
 * *itálico* — não é markdown completo, só esses marcadores, usado nos campos
 * de observações do espécime (notes, purchase_notes, sale_notes). A ordem das
 * alternativas no regex é da mais específica pra menos específica (*** antes
 * de ** antes de *) pra ter precedência em cada posição de match (senão
 * "***x***" seria lido como negrito "**x**" sobrando um "*" de cada lado, e
 * "**x**" seria lido como itálico "*x*" sobrando um "*"). `.` não casa `\n`
 * por padrão em JS, então nenhum dos três atravessa quebra de linha sem
 * precisar excluir `\n` à mão.
 */
export function FormattedText({ text }: { text: string }) {
  return <>{renderRichText(text)}</>
}
