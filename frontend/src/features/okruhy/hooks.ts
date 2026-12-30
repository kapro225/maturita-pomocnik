import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { api, ApiError, json } from '@/lib/api'

export type Okruh = {
  id: number
  nazev: string
  poradi: number
  pocet: number
  umim: number
  problem: number
}

export type Otazka = {
  id: number
  okruh_id: number
  nazev: string
  poradi: number
  umim: boolean
  problem: boolean
  ma_pdf: boolean
  pdf_nazev: string | null
  upraveno: string
}

export const okruhyKey = ['okruhy'] as const
const otazkyKey = (okruhId: number) => ['okruhy', okruhId, 'otazky'] as const
const otazkaKey = (otazkaId: number) => ['otazky', otazkaId] as const

export function useOkruhy() {
  return useQuery({
    queryKey: okruhyKey,
    queryFn: () => api<Okruh[]>('/okruhy'),
  })
}

export function useCreateOkruh() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (nazev: string) =>
      api<Okruh>('/okruhy', json({ nazev })),
    onSuccess: () => qc.invalidateQueries({ queryKey: okruhyKey }),
  })
}

export function useDeleteOkruh() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api(`/okruhy/${id}`, { method: 'DELETE' }),
    onSuccess: (_data, id) => {
      qc.removeQueries({ queryKey: otazkyKey(id) })
      qc.invalidateQueries({ queryKey: okruhyKey })
      qc.invalidateQueries({ queryKey: ['kos'] })
    },
  })
}

export function useOtazky(okruhId: number) {
  return useQuery({
    queryKey: otazkyKey(okruhId),
    queryFn: () => api<Otazka[]>(`/okruhy/${okruhId}/otazky`),
  })
}

export function useCreateOtazka(okruhId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (nazev: string) =>
      api<Otazka>(`/okruhy/${okruhId}/otazky`, json({ nazev })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: otazkyKey(okruhId) })
      qc.invalidateQueries({ queryKey: okruhyKey })
      qc.invalidateQueries({ queryKey: ['otazky', 'seznam'] })
    },
  })
}

export function usePatchOtazka(okruhId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      ...changes
    }: { id: number } & Partial<Pick<Otazka, 'umim' | 'problem' | 'nazev'>>) =>
      api<Otazka>(`/otazky/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      }),
    onSuccess: (otazka) => {
      qc.invalidateQueries({ queryKey: otazkyKey(okruhId) })
      qc.invalidateQueries({ queryKey: okruhyKey })
      qc.setQueryData(otazkaKey(otazka.id), otazka)
      qc.invalidateQueries({ queryKey: ['otazky', 'seznam'] })
      qc.invalidateQueries({ queryKey: ['aktivita'] })
    },
  })
}

export function useOtazka(id: number) {
  return useQuery({
    queryKey: otazkaKey(id),
    queryFn: () => api<Otazka>(`/otazky/${id}`),
  })
}

export function useUploadPdf(otazkaId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => {
      const body = new FormData()
      body.append('file', file)
      return api<Otazka>(`/otazky/${otazkaId}/pdf`, { method: 'PUT', body })
    },
    onSuccess: (otazka) => {
      qc.setQueryData(otazkaKey(otazkaId), otazka)
      qc.invalidateQueries({ queryKey: okruhyKey })
      qc.invalidateQueries({ queryKey: ['otazky', 'seznam'] })
      qc.invalidateQueries({ queryKey: ['aktivita'] })
    },
  })
}

export function useDeleteOtazka(okruhId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api(`/otazky/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: otazkyKey(okruhId) })
      qc.invalidateQueries({ queryKey: okruhyKey })
      qc.invalidateQueries({ queryKey: ['otazky', 'seznam'] })
      qc.invalidateQueries({ queryKey: ['kos'] })
    },
  })
}

export type FiltrOtazek = 'problem' | 'umim'

export type OtazkaPrehled = Otazka & {
  okruh_nazev: string
}

export function useSeznamOtazek(filtr: FiltrOtazek) {
  return useQuery({
    queryKey: ['otazky', 'seznam', filtr],
    queryFn: () => api<OtazkaPrehled[]>(`/otazky?filtr=${filtr}`),
  })
}

export type Me = {
  username: string
  ai: boolean
}

export type KvizOtazka = {
  id: number
  poradi: number
  typ: 'choice' | 'open'
  text: string
  moznosti: string[] | null
  spravna: number | null
  vzorova_odpoved: string | null
  vysvetleni: string
  zdroj: string | null
}

export type KvizPrubeh = {
  index: number
  selected: number | null
  revealed: boolean
  open_text: string
  results: boolean[]
}

export type Kviz = {
  id: number
  otazka_id: number
  stav: 'generating' | 'ready' | 'error'
  chyba: string | null
  model: string | null
  vytvoreno: string
  upraveno: string
  otazky: KvizOtazka[]
  prubeh: KvizPrubeh | null
}

const kvizKey = (otazkaId: number) => ['otazky', otazkaId, 'kviz'] as const

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: () => api<Me>('/me'),
  })
}

export function useKviz(otazkaId: number) {
  return useQuery({
    queryKey: kvizKey(otazkaId),
    queryFn: async () => {
      try {
        return await api<Kviz>(`/otazky/${otazkaId}/kviz`)
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null
        throw err
      }
    },
    retry: false,
    staleTime: 0,
    refetchInterval: (query) =>
      query.state.data?.stav === 'generating' ? 2000 : false,
  })
}

export function useGenerateKviz(otazkaId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api<Kviz>(`/otazky/${otazkaId}/kviz`, { method: 'POST' }),
    onSuccess: (kviz) => {
      qc.setQueryData(kvizKey(otazkaId), kviz)
      qc.invalidateQueries({ queryKey: ['aktivita'] })
      qc.invalidateQueries({ queryKey: ['kvizy'] })
      qc.invalidateQueries({ queryKey: ['ai-vyuziti'] })
    },
  })
}

export function useDeleteKviz(otazkaId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api(`/otazky/${otazkaId}/kviz`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.setQueryData(kvizKey(otazkaId), null)
      qc.invalidateQueries({ queryKey: ['kvizy'] })
    },
  })
}


export type AktivitaDen = {
  den: string
  pocet: number
}

export function useAktivita() {
  return useQuery({
    queryKey: ['aktivita'],
    queryFn: () => api<AktivitaDen[]>('/aktivita'),
    staleTime: 0,
  })
}

export function useZaznamAktivity() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api('/aktivita', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['aktivita'] }),
  })
}


export type KosPolozka = {
  typ: 'okruh' | 'otazka' | 'kviz'
  id: number
  nazev: string
  okruh_id: number | null
  okruh_nazev: string | null
  pocet_otazek: number | null
  ma_pdf: boolean | null
  zbyva_sekund: number
}

export type KosVstup = { typ: 'okruh' | 'otazka' | 'kviz'; id: number }

export function useKos() {
  return useQuery({
    queryKey: ['kos'],
    queryFn: () => api<KosPolozka[]>('/kos'),
    staleTime: 0,
  })
}

function invalidatePoKosi(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['kos'] })
  qc.invalidateQueries({ queryKey: okruhyKey })
  qc.invalidateQueries({ queryKey: ['otazky'] })
}

export function useObnovitZKose() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ typ, id }: KosVstup) =>
      api(`/kos/${typ}/${id}/obnovit`, { method: 'POST' }),
    onSuccess: () => invalidatePoKosi(qc),
  })
}

export function useSmazatZKoseNavzdy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ typ, id }: KosVstup) =>
      api(`/kos/${typ}/${id}`, { method: 'DELETE' }),
    onSuccess: () => invalidatePoKosi(qc),
  })
}

export function useVysypatKos() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api('/kos', { method: 'DELETE' }),
    onSuccess: () => invalidatePoKosi(qc),
  })
}


export function useUlozitPrubehKvizu(otazkaId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (prubeh: KvizPrubeh) =>
      api(`/otazky/${otazkaId}/kviz/prubeh`, {
        method: 'PUT',
        body: JSON.stringify(prubeh),
      }),
    onSuccess: (_data, prubeh) => {
      qc.setQueryData<Kviz | null>(kvizKey(otazkaId), (old) =>
        old ? { ...old, prubeh } : old
      )
    },
  })
}

export function useSmazatPrubehKvizu(otazkaId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () =>
      api(`/otazky/${otazkaId}/kviz/prubeh`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.setQueryData<Kviz | null>(kvizKey(otazkaId), (old) =>
        old ? { ...old, prubeh: null } : old
      )
    },
  })
}


export type KvizPrehled = {
  otazka_id: number
  otazka_nazev: string
  okruh_nazev: string
  stav: 'generating' | 'ready'
  pocet_otazek: number
  prubeh: KvizPrubeh | null
  upraveno: string
}

export function useKvizyPrehled() {
  return useQuery({
    queryKey: ['kvizy'],
    queryFn: () => api<KvizPrehled[]>('/kvizy'),
    staleTime: 0,
    refetchInterval: (query) =>
      query.state.data?.some((k) => k.stav === 'generating') ? 2000 : false,
  })
}


export type AiLimit = {
  limit: number
  vyuzito: number
  zbyva: number
  reset_utc: string
  ai: boolean
}

export function useAiLimit() {
  return useQuery({
    queryKey: ['ai-vyuziti'],
    queryFn: () => api<AiLimit>('/ai-vyuziti'),
    staleTime: 0,
    refetchInterval: 60000,
  })
}
