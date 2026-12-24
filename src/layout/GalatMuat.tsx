// Pesan data yang tidak bisa dimuat, selalu dengan jalan keluar: "Coba lagi" memuat ulang data halaman ini yang gagal.
import { useQueryClient } from '@tanstack/react-query'

export function GalatMuat({ teks }: { teks: string }) {
  const qc = useQueryClient()
  return (
    <div className="list-row text-sm space-y-2" role="alert">
      <p>{teks} Periksa internet, lalu coba lagi.</p>
      <button type="button" className="btn btn-sm" onClick={() => void qc.refetchQueries({ type: 'active', predicate: (q) => q.state.status === 'error' || q.state.data === undefined })}>Coba lagi</button>
    </div>
  )
}
