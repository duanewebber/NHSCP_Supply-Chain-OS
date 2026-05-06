export default function PodConfirmedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#f8fafc' }}>
      <div className="w-full max-w-sm text-center">
        <div className="w-16 h-16 rounded-2xl mx-auto mb-6 flex items-center justify-center" style={{ background: '#0f172a' }}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">Delivery Confirmed</h1>
        <p className="text-sm text-gray-500 mb-6">
          Thank you. Your proof of delivery has been recorded. Batho Pele Group has been notified.
        </p>
        <p className="text-xs text-gray-400">NHSCP · RT75-2025 · Batho Pele Group</p>
      </div>
    </div>
  )
}
