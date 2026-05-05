import Link from 'next/link'
import { createFund } from '../actions'

export default function NewFundPage() {
  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/funds" className="text-gray-400 hover:text-gray-600 transition-colors">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Register Donor Fund</h1>
          <p className="text-sm text-gray-500 mt-0.5">Record a grant commitment for utilisation tracking</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <form action={createFund} className="space-y-5">

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="donorName" className="block text-sm font-medium text-gray-700 mb-1">
                Donor / Organisation <span className="text-red-500">*</span>
              </label>
              <input
                id="donorName"
                name="donorName"
                type="text"
                required
                placeholder="e.g. PEPFAR, Global Fund, USAID"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label htmlFor="fundRef" className="block text-sm font-medium text-gray-700 mb-1">
                Internal Fund Ref <span className="text-red-500">*</span>
              </label>
              <input
                id="fundRef"
                name="fundRef"
                type="text"
                required
                placeholder="e.g. PEPFAR-RT75-2025-Q1"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="grantRef" className="block text-sm font-medium text-gray-700 mb-1">
              Donor Grant Reference <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input
              id="grantRef"
              name="grantRef"
              type="text"
              placeholder="Donor's own grant ID or agreement number"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="currency" className="block text-sm font-medium text-gray-700 mb-1">
                Currency <span className="text-red-500">*</span>
              </label>
              <select
                id="currency"
                name="currency"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
              >
                <option value="USD">USD — US Dollar</option>
                <option value="ZAR">ZAR — South African Rand</option>
                <option value="EUR">EUR — Euro</option>
                <option value="GBP">GBP — British Pound</option>
              </select>
            </div>
            <div>
              <label htmlFor="amountCommitted" className="block text-sm font-medium text-gray-700 mb-1">
                Amount Committed <span className="text-red-500">*</span>
              </label>
              <input
                id="amountCommitted"
                name="amountCommitted"
                type="number"
                min={1}
                step="0.01"
                required
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="startDate" className="block text-sm font-medium text-gray-700 mb-1">
                Grant Start Date <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                id="startDate"
                name="startDate"
                type="date"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
            <div>
              <label htmlFor="endDate" className="block text-sm font-medium text-gray-700 mb-1">
                Grant End Date <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                id="endDate"
                name="endDate"
                type="date"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1">
              Notes <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="notes"
              name="notes"
              rows={2}
              placeholder="e.g. PEPFAR DREAMS initiative — condom distribution Gauteng"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              className="flex-1 px-4 py-2.5 bg-brand-600 text-white text-sm font-semibold rounded-lg hover:bg-brand-700 transition-colors"
            >
              Register Fund
            </button>
            <Link href="/funds" className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors">
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
