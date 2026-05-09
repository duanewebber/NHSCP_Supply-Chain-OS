'use client'

import { useState, useRef } from 'react'
import Link from 'next/link'
import { importParticipants, ImportRow, ImportResult } from './actions'

function parseCsv(text: string): ImportRow[] {
  const lines = text.trim().split('\n')
  if (lines.length < 2) return []
  // Skip header
  return lines.slice(1).map((line) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
    return {
      name: cols[0] ?? '',
      province: cols[1] ?? '',
      district: cols[2] ?? '',
      contactPhone: cols[3] ?? '',
      email: cols[4] ?? '',
    }
  }).filter((r) => r.name)
}

export default function ParticipantImportPage() {
  const [rows, setRows] = useState<ImportRow[]>([])
  const [result, setResult] = useState<ImportResult | null>(null)
  const [loading, setLoading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target?.result as string
      setRows(parseCsv(text))
      setResult(null)
    }
    reader.readAsText(file)
  }

  async function handleImport() {
    setLoading(true)
    try {
      const r = await importParticipants(rows)
      setResult(r)
    } catch {
      setResult({ created: 0, updated: 0, skipped: rows.length, errors: ['Import failed — insufficient permissions or server error.'] })
    } finally {
      setLoading(false)
      setRows([])
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <Link href="/participants" className="text-xs" style={{ color: '#64748b' }}>← Participants</Link>
        <h1 className="text-xl font-bold mt-1" style={{ color: '#0f172a', letterSpacing: '-0.02em' }}>Import Participants</h1>
        <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>Upload a CSV to bulk-add or update participants. Upserts by name (case-insensitive).</p>
      </div>

      {/* CSV format hint */}
      <div className="bg-gray-50 rounded-xl p-4 text-xs font-mono" style={{ border: '1px solid #e2e8f0', color: '#475569' }}>
        <p>name,province,district,contactPhone,email</p>
        <p className="mt-1 font-sans" style={{ color: '#94a3b8' }}>Field values must not contain commas. Max 500 rows per import.</p>
      </div>

      {/* File picker */}
      <div className="bg-white rounded-xl p-5 space-y-3" style={{ border: '1px solid #e2e8f0' }}>
        <label className="block">
          <span className="text-xs font-semibold" style={{ color: '#374151' }}>CSV File</span>
          <input
            ref={fileRef}
            type="file"
            accept=".csv"
            onChange={handleFile}
            className="mt-1 block w-full text-sm text-gray-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
          />
        </label>
      </div>

      {/* Preview */}
      {rows.length > 0 && (
        <div className="bg-white rounded-xl overflow-hidden" style={{ border: '1px solid #e2e8f0' }}>
          <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>
              Preview — {rows.length} row{rows.length !== 1 ? 's' : ''}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #f1f5f9' }}>
                  {['Name', 'Province', 'District', 'Phone', 'Email'].map((h) => (
                    <th key={h} className="text-left px-4 py-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: '#94a3b8' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 20).map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #f8fafc' }}>
                    <td className="px-4 py-1.5 font-medium" style={{ color: '#1e293b' }}>{row.name || <span style={{ color: '#ef4444' }}>⚠ empty</span>}</td>
                    <td className="px-4 py-1.5" style={{ color: '#475569' }}>{row.province}</td>
                    <td className="px-4 py-1.5" style={{ color: '#475569' }}>{row.district || '—'}</td>
                    <td className="px-4 py-1.5 font-mono" style={{ color: '#475569' }}>{row.contactPhone || '—'}</td>
                    <td className="px-4 py-1.5" style={{ color: '#475569' }}>{row.email || '—'}</td>
                  </tr>
                ))}
                {rows.length > 20 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-2 text-center text-xs" style={{ color: '#94a3b8' }}>
                      … and {rows.length - 20} more rows
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3" style={{ borderTop: '1px solid #f1f5f9' }}>
            <button
              onClick={handleImport}
              disabled={loading}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-50"
              style={{ background: '#1e6e25' }}
            >
              {loading ? 'Importing…' : `Import ${rows.length} participant${rows.length !== 1 ? 's' : ''}`}
            </button>
          </div>
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="bg-white rounded-xl p-5 space-y-2" style={{ border: '1px solid #e2e8f0' }}>
          <p className="text-sm font-semibold" style={{ color: '#0f172a' }}>Import complete</p>
          <div className="grid grid-cols-3 gap-3 text-center">
            {[
              { label: 'Created', value: result.created, color: '#22c55e' },
              { label: 'Updated', value: result.updated, color: '#3b82f6' },
              { label: 'Skipped', value: result.skipped, color: '#f59e0b' },
            ].map(({ label, value, color }) => (
              <div key={label} className="rounded-lg p-3" style={{ background: '#f8fafc' }}>
                <p className="text-xl font-bold" style={{ color }}>{value}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide mt-0.5" style={{ color: '#94a3b8' }}>{label}</p>
              </div>
            ))}
          </div>
          {result.errors.length > 0 && (
            <div className="mt-2 text-xs space-y-1">
              {result.errors.map((e, i) => (
                <p key={i} style={{ color: '#ef4444' }}>⚠ {e}</p>
              ))}
            </div>
          )}
          <Link href="/participants" className="text-xs font-medium" style={{ color: '#1e6e25' }}>View participants →</Link>
        </div>
      )}
    </div>
  )
}
