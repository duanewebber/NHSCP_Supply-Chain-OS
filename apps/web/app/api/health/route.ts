import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({ status: 'healthy', project: 'nhscp', pilot: 'RT75-2025' })
}
