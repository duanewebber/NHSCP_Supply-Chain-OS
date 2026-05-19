import Link from 'next/link'
import { createProgramme } from './actions'

const SECTORS = ['HEALTH', 'IT', 'FLEET', 'SECURITY', 'CONSTRUCTION', 'STATIONERY', 'OTHER']
const STATUSES = ['DRAFT', 'ACTIVE', 'SUSPENDED', 'CLOSED']

export default function NewProgrammePage() {
  return (
    <>
      <style>{`
        .field-input {
          width: 100%;
          background: #0f172a;
          border: 1px solid #334155;
          border-radius: 8px;
          padding: 9px 12px;
          color: #f1f5f9;
          font-size: 13px;
          outline: none;
          box-sizing: border-box;
          transition: border-color 150ms ease;
        }
        .field-input:focus { border-color: #3b82f6; }
        .field-input::placeholder { color: #475569; }
        .submit-btn {
          background: #3b82f6;
          color: #fff;
          border: none;
          border-radius: 8px;
          padding: 10px 20px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          transition: background 150ms ease;
        }
        .submit-btn:hover { background: #2563eb; }
        .cancel-link { color: #94a3b8; font-size: 13px; text-decoration: none; }
        .cancel-link:hover { color: #f1f5f9; }
      `}</style>

      <div style={{ padding: '24px 32px', maxWidth: '560px' }}>
        {/* Header */}
        <div style={{ marginBottom: '24px' }}>
          <Link href="/programmes" className="cancel-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginBottom: '12px' }}>
            ← Programmes
          </Link>
          <h1 style={{ color: '#f1f5f9', fontSize: '20px', fontWeight: 700, letterSpacing: '-0.02em', margin: 0 }}>
            New Programme
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '13px', margin: '4px 0 0' }}>
            Create a new transversal supply chain programme
          </p>
        </div>

        {/* Form */}
        <form action={createProgramme as unknown as (formData: FormData) => Promise<void>}>
          <div
            style={{
              background: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '12px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            {/* Contract Ref */}
            <div>
              <label style={{ display: 'block', color: '#94a3b8', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                Contract Reference <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="text"
                name="contractRef"
                required
                placeholder="e.g. NACOSA-ARV-RT75-2025"
                className="field-input"
              />
            </div>

            {/* Name */}
            <div>
              <label style={{ display: 'block', color: '#94a3b8', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                Programme Name <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="text"
                name="name"
                required
                placeholder="e.g. NACOSA ARV Programme"
                className="field-input"
              />
            </div>

            {/* Short Name */}
            <div>
              <label style={{ display: 'block', color: '#94a3b8', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                Short Name <span style={{ color: '#475569', fontWeight: 400 }}>(optional)</span>
              </label>
              <input
                type="text"
                name="shortName"
                placeholder="e.g. ARV-2025"
                className="field-input"
              />
            </div>

            {/* Sector + Status row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                  Sector <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <select name="sector" required className="field-input" style={{ appearance: 'none' }}>
                  <option value="">Select…</option>
                  {SECTORS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                  Status <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <select name="status" required defaultValue="DRAFT" className="field-input" style={{ appearance: 'none' }}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Contract dates */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                  Contract Start <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input type="date" name="contractStart" required className="field-input" />
              </div>
              <div>
                <label style={{ display: 'block', color: '#94a3b8', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '6px' }}>
                  Contract End <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input type="date" name="contractEnd" required className="field-input" />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '16px' }}>
            <button type="submit" className="submit-btn">Create Programme</button>
            <Link href="/programmes" className="cancel-link">Cancel</Link>
          </div>
        </form>
      </div>
    </>
  )
}
