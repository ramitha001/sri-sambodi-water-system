import { useEffect, useMemo, useState } from 'react'
import {
  collection,
  onSnapshot,
  query,
  orderBy
} from 'firebase/firestore'
import { db } from './firebase'
import { History, Search, Droplets, Wallet } from 'lucide-react'

export default function BillHistory() {
  const [bills, setBills] = useState([])
  const [month, setMonth] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const q = query(
      collection(db, 'monthlyBills'),
      orderBy('createdAt', 'desc')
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
        setError('Bill History load කිරීමේදී දෝෂයක් ඇතිවුණා.')
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [])

  const filteredBills = useMemo(() => {
    return bills
      .filter((bill) => {
        const matchesMonth = !month || bill.month === month
        const matchesName = (bill.residentName || '')
          .toLowerCase()
          .includes(search.toLowerCase())

        return matchesMonth && matchesName
      })
      .sort((a, b) => {
        // Sort households numerically by House ID (1, 2, 3 ... 57).
        const houseA = Number(a.houseId)
        const houseB = Number(b.houseId)
        const validA = a.houseId !== undefined && a.houseId !== null && a.houseId !== '' && Number.isFinite(houseA)
        const validB = b.houseId !== undefined && b.houseId !== null && b.houseId !== '' && Number.isFinite(houseB)

        if (validA && validB && houseA !== houseB) return houseA - houseB
        if (validA && !validB) return -1
        if (!validA && validB) return 1

        // For the same House ID, show the latest billing month first.
        return String(b.month || '').localeCompare(String(a.month || ''))
      })
  }, [bills, month, search])

  const totalUnits = filteredBills.reduce(
    (sum, bill) => sum + Number(bill.units || 0),
    0
  )

  const totalAmount = filteredBills.reduce(
    (sum, bill) => sum + Number(bill.amount || 0),
    0
  )

  const formatMonth = (value) => {
    if (!value) return '-'

    const [year, monthNumber] = value.split('-')
    return new Date(
      Number(year),
      Number(monthNumber) - 1
    ).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric'
    })
  }

  return (
    <div className="space-y-6">

      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Bill History
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          View previous household water bills
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">

        <div className="rounded-xl border bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Total Bills</p>
            <History className="text-blue-600" />
          </div>
          <h2 className="mt-3 text-2xl font-bold">
            {filteredBills.length}
          </h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Total Units</p>
            <Droplets className="text-blue-600" />
          </div>
          <h2 className="mt-3 text-2xl font-bold">
            {totalUnits}
          </h2>
        </div>

        <div className="rounded-xl border bg-white p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">Total Amount</p>
            <Wallet className="text-emerald-600" />
          </div>
          <h2 className="mt-3 text-2xl font-bold text-emerald-700">
            Rs. {totalAmount.toLocaleString('en-US')}
          </h2>
        </div>

      </div>

      <div className="rounded-xl border bg-white p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          <div>
            <label className="mb-2 block text-sm font-medium">
              Filter by Month
            </label>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full rounded-lg border p-3"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Search Resident
            </label>
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-3.5 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Enter resident name..."
                className="w-full rounded-lg border py-3 pl-10 pr-3"
              />
            </div>
          </div>

        </div>

        <button
          onClick={() => {
            setMonth('')
            setSearch('')
          }}
          className="mt-4 text-sm font-medium text-blue-600"
        >
          Clear Filters
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border bg-white">

        <div className="border-b p-5">
          <h2 className="font-semibold text-slate-800">
            Saved Water Bills
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {formatMonth(month) === '-'
              ? 'All billing periods'
              : formatMonth(month)}
          </p>
        </div>

        {loading ? (
          <p className="p-6 text-slate-500">
            Loading bill history...
          </p>
        ) : error ? (
          <p className="p-6 text-red-600">{error}</p>
        ) : filteredBills.length === 0 ? (
          <p className="p-8 text-center text-slate-500">
            No bill records found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-sm text-left">

              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-4">Billing Month</th>
                  <th className="p-4">Resident Name</th>
                  <th className="p-4">Last Reading</th>
                  <th className="p-4">Current Reading</th>
                  <th className="p-4">Units</th>
                  <th className="p-4">Bill Amount</th>
                </tr>
              </thead>

              <tbody>
                {filteredBills.map((bill) => (
                  <tr key={bill.id} className="border-t hover:bg-slate-50">
                    <td className="p-4">
                      {formatMonth(bill.month)}
                    </td>
                    <td className="p-4 font-medium">
                      {bill.residentName}
                    </td>
                    <td className="p-4">
                      {bill.lastReading}
                    </td>
                    <td className="p-4">
                      {bill.currentReading}
                    </td>
                    <td className="p-4 font-semibold">
                      {bill.units}
                    </td>
                    <td className="p-4 font-semibold text-blue-700">
                      Rs. {Number(bill.amount || 0).toLocaleString('en-US')}
                    </td>
                  </tr>
                ))}
              </tbody>

            </table>
          </div>
        )}

      </div>
    </div>
  )
}
