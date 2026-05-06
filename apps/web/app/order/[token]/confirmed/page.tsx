export default function OrderConfirmedPage({
  searchParams,
}: {
  searchParams: { ref?: string }
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#f8fafc' }}>
      <div className="w-full max-w-sm text-center">
        <div className="w-16 h-16 rounded-2xl mx-auto mb-6 flex items-center justify-center" style={{ background: '#dcfce7' }}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">Order Placed</h1>
        <p className="text-sm text-gray-500 mb-4">
          Your stock order has been submitted to Batho Pele Group. You will be contacted when your delivery is dispatched.
        </p>
        {searchParams.ref && (
          <p className="text-xs font-mono text-gray-400 mb-6">Ref: {searchParams.ref}</p>
        )}
        <p className="text-xs text-gray-400">NHSCP · RT75-2025 · Batho Pele Group</p>
      </div>
    </div>
  )
}
