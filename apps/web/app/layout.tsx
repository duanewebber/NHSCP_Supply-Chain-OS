import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'NHSCP — National Health Supply Chain Platform',
  description: 'Batho Pele Group · HIV Prevention Logistics · Pilot RT75-2025',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
