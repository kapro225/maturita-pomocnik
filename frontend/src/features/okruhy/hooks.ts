import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { api, json } from '@/lib/api'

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
    onSuccess: () => qc.invalidateQueries({ queryKey: okruhyKey }),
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
    },
  })
}
