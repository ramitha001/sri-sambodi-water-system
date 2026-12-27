
import { useEffect, useMemo, useState } from 'react'
import {
  collection,
  onSnapshot,
  query,
  orderBy
} from 'firebase/firestore'
import { db } from './firebase'
import {
  Wallet,
  Droplets,
  Receipt,
  TrendingUp,
  ChartColumn,
  Users
} from 'lucide-react'

export default function Reports() {
  const [bills, setBills] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const q = query(
      collection(db, 'monthlyBills'),
      orderBy('month', 'asc')
    )

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setBills(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data()
          }))
        )
        setLoading(false)
      },
      (err) => {
        console.error(err)
        setError('Reports load කිරීමේදී දෝෂයක් ඇතිවුණා.')
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [])

  const summary = useMemo(() => {
    const revenue = bills.reduce(
      (sum, bill) => sum + Number(bill.amount || 0),
      0
    )

    const units = bills.reduce(
      (sum, bill) => sum + Number(bill.units || 0),
      0
    )

    const uniqueResidents = new Set(
      bills.map((bill) => bill.residentId)
    ).size

    return {
      revenue,
      units,
      totalBills: bills.length,
      uniqueResidents
    }
  }, [bills])

  const monthlyData = useMemo(() => {
    const grouped = {}

    bills.forEach((bill) => {
      const key = bill.month

      if (!key) return

      if (!grouped[key]) {
        grouped[key] = {
          month: key,
          revenue: 0,
          units: 0,
          bills: 0
        }
      }

      grouped[key].revenue += Number(bill.amount || 0)
      grouped[key].units += Number(bill.units || 0)
      grouped[key].bills += 1
    })

    return Object.values(grouped).sort(
      (a, b) => a.month.localeCompare(b.month)
    )
  }, [bills])

  const maxRevenue = Math.max(
    ...monthlyData.map((item) => item.revenue),
    1
  )

  const formatMonth = (value) => {
    const [year, month] = value.split('-')

    return new Date(
      Number(year),
      Number(month) - 1
    ).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric'
    })
  }

  const formatMoney = (value) =>
    `Rs. ${Number(value).toLocaleString('en-US')}`

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500">
        Loading reports...
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-xl bg-red-50 p-5 text-red-600">
        {error}
      </div>
    )
  }

  return (
    <div className="space-y-6">

      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Reports & Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Water billing performance and monthly summaries
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

        <div className="rounded-xl border bg-white p-5">
          <div className="flex justify-between">
            <p className="text-sm text-slate-500">Total Revenue</p>
            <Wallet className="text-emerald-600" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-emerald-700">
            {formatMoney(summary.revenue)}
          </h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <div className="flex justify-between">
            <p className="text-sm text-slate-500">Total Water Units</p>
            <Droplets className="text-blue-600" />
          </div>
          <h2 className="mt-4 text-2xl font-bold">
            {summary.units}
          </h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <div className="flex justify-between">
            <p className="text-sm text-slate-500">Total Bills</p>
            <Receipt className="text-purple-600" />
          </div>
          <h2 className="mt-4 text-2xl font-bold">
            {summary.totalBills}
          </h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <div className="flex justify-between">
            <p className="text-sm text-slate-500">Residents Billed</p>
            <Users className="text-orange-600" />
          </div>
          <h2 className="mt-4 text-2xl font-bold">
            {summary.uniqueResidents}
          </h2>
        </div>

      </div>

      <div className="rounded-xl border bg-white p-5 md:p-6">

        <div className="mb-6 flex items-center gap-2">
          <ChartColumn className="text-blue-600" />
          <div>
            <h2 className="font-bold text-slate-800">
              Monthly Revenue
            </h2>
            <p className="text-xs text-slate-500">
              Revenue generated from saved bills
            </p>
          </div>
        </div>

        {monthlyData.length === 0 ? (
          <p className="py-10 text-center text-slate-500">
            No monthly data available yet.
          </p>
        ) : (
          <div className="space-y-5">
            {monthlyData.map((item) => (
              <div key={item.month}>
                <div className="mb-2 flex justify-between gap-3 text-sm">
                  <span className="font-medium">
                    {formatMonth(item.month)}
                  </span>
                  <span className="font-semibold text-emerald-700">
                    {formatMoney(item.revenue)}
                  </span>
                </div>

                <div className="h-4 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{
                      width: `${(item.revenue / maxRevenue) * 100}%`
                    }}
                  />
                </div>

                <p className="mt-1 text-xs text-slate-400">
                  {item.units} units · {item.bills} bills
                </p>
              </div>
            ))}
          </div>
        )}

      </div>

      <div className="overflow-hidden rounded-xl border bg-white">

        <div className="border-b p-5">
          <div className="flex items-center gap-2">
            <TrendingUp className="text-emerald-600" />
            <h2 className="font-bold">Monthly Comparison</h2>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm text-left">

            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="p-4">Month</th>
                <th className="p-4">Total Bills</th>
                <th className="p-4">Units Used</th>
                <th className="p-4">Revenue</th>
              </tr>
            </thead>

            <tbody>
              {monthlyData.length === 0 ? (
                <tr>
                  <td colSpan="4" className="p-6 text-center text-slate-500">
                    No records available.
                  </td>
                </tr>
              ) : (
                monthlyData.map((item) => (
                  <tr key={item.month} className="border-t">
                    <td className="p-4 font-medium">
                      {formatMonth(item.month)}
                    </td>
                    <td className="p-4">{item.bills}</td>
                    <td className="p-4">{item.units}</td>
                    <td className="p-4 font-semibold text-emerald-700">
                      {formatMoney(item.revenue)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>

          </table>
        </div>

      </div>

    </div>
  )
}
