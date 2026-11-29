import { useQuery } from '@tanstack/react-query'
import { SpecimenIcon } from '../../components/icons'
import { fetchSpecimensForDocument } from './api'

/**
 * Itens da coleção vinculados ao documento (`document_specimens`), só para
 * leitura: o vínculo é criado e removido no catálogo. Documento que não é usado
 * na coleção e não tem vínculo não mostra o bloco.
 */
export function LinkedSpecimens({ documentId, inCollection }: { documentId: string; inCollection: boolean }) {
  const { data: specimens, isLoading } = useQuery({
    queryKey: ['document-specimens', documentId],
    queryFn: () => fetchSpecimensForDocument(documentId),
  })

  const list = specimens ?? []
  if (!inCollection && !isLoading && list.length === 0) return null

  return (
    <section>
      <h2 className="section-title mb-2 flex items-center gap-1.5">
        <SpecimenIcon className="h-3.5 w-3.5" /> {`Itens da coleção (${list.length})`}
      </h2>
      {isLoading && <p className="text-sm text-stone-500">Carregando…</p>}
      {!isLoading && list.length === 0 && <p className="text-sm text-stone-500">Nenhum item da coleção vinculado.</p>}
      {list.length > 0 && (
        <ul className="divide-y divide-stone-800 overflow-hidden rounded-xl bg-stone-900/60">
          {list.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="min-w-0 truncate text-stone-200">
                {s.code_global != null && (
                  <span className="mr-2 font-mono text-xs text-stone-500">#{String(s.code_global).padStart(6, '0')}</span>
                )}
                {s.displayName}
              </span>
              {s.origin && <span className="shrink-0 truncate text-xs text-stone-500">{s.origin}</span>}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-stone-500">
        Os vínculos com itens são feitos no catálogo. Para alterá-los, abra o documento na Coleção.
      </p>
    </section>
  )
}
