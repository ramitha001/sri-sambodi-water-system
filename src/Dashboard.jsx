
import { useEffect, useState } from 'react'
import { collection, onSnapshot } from 'firebase/firestore'
import { db } from './firebase'
import {
  CalendarDays, Home, Droplets, Wallet,
  TrendingUp, TrendingDown, Plus, ArrowUpRight
} from 'lucide-react'

function Dashboard({ onAddReading, onViewHistory }) {
  const [residents, setResidents] = useState([])
  const [bills, setBills] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })

  useEffect(() => {
    const unsubResidents = onSnapshot(
      collection(db, 'residents'),
      snapshot => {
        setResidents(snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })))
      },
      err => {
        console.error(err)
        setError('Unable to load residents.')
      }
    )

    const unsubBills = onSnapshot(
      collection(db, 'monthlyBills'),
      snapshot => {
        setBills(snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })))
        setLoading(false)
      },
      err => {
        console.error(err)
        setError('Unable to load bills.')
        setLoading(false)
      }
    )

    return () => {
      unsubResidents()
      unsubBills()
    }
  }, [])

  const shiftMonth = (month, difference) => {
    const [year, monthNumber] = month.split('-').map(Number)
    const date = new Date(year, monthNumber - 1 + difference, 1)
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  }

  const monthName = month => {
    const [year, monthNumber] = month.split('-').map(Number)
    return new Date(year, monthNumber - 1, 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric'
    })
  }

  const selectedBills = bills.filter(bill => bill.month === selectedMonth)
  const previousMonth = shiftMonth(selectedMonth, -1)
  const previousBills = bills.filter(bill => bill.month === previousMonth)

  const activeResidents = residents.filter(
    resident => resident.active === true
  )

  const sum = (items, field) => items.reduce(
    (total, item) => total + Number(item[field] || 0), 0
  )

  const totalUnits = sum(selectedBills, 'units')
  const totalAmount = sum(selectedBills, 'amount')
  const previousUnits = sum(previousBills, 'units')
  const previousAmount = sum(previousBills, 'amount')

  const percentageChange = (current, previous) => {
    if (previous === 0) return current === 0 ? '0%' : 'New'
    const change = ((current - previous) / previous) * 100
    return `${change > 0 ? '+' : ''}${change.toFixed(1)}%`
  }

  const changeColor = (current, previous) => {
    if (current > previous) return 'text-red-600'
    if (current < previous) return 'text-emerald-600'
    return 'text-slate-500'
  }

  const recentBills = [...selectedBills]
    .sort((a, b) => {
      const aTime = a.createdAt?.toMillis?.() || 0
      const bTime = b.createdAt?.toMillis?.() || 0
      return bTime - aTime
    })
    .slice(0, 5)

  const chartMonths = Array.from({ length: 6 }, (_, index) =>
    shiftMonth(selectedMonth, index - 5)
  )

  const chartData = chartMonths.map(month => ({
    month,
    amount: sum(bills.filter(bill => bill.month === month), 'amount')
  }))

  const maxAmount = Math.max(...chartData.map(item => item.amount), 1)

  const money = value =>
    `Rs. ${Number(value).toLocaleString('en-US')}`

  const cards = [
    {
      title: 'Total Residents',
      value: loading ? '...' : activeResidents.length,
      note: 'Active households',
      icon: Home
    },
    {
      title: 'Total Units',
      value: loading ? '...' : totalUnits.toLocaleString('en-US'),
      note: 'Selected month',
      icon: Droplets
    },
    {
      title: 'Total Bills',
      value: loading ? '...' : money(totalAmount),
      note: 'Selected month',
      icon: Wallet
    },
    {
      title: 'Bills Recorded',
      value: loading ? '...' : selectedBills.length,
      note: 'Selected month',
      icon: TrendingUp
    }
  ]

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-2xl font-bold">Welcome Back!</h2>
          <p className="text-slate-500 text-sm mt-1">
            Water management overview and monthly performance.
          </p>
        </div>

        <div className="flex items-center gap-2 border border-slate-200 bg-white rounded-xl px-4 py-3">
          <CalendarDays size={18} className="text-emerald-700" />
          <input
            type="month"
            value={selectedMonth}
            onChange={e => setSelectedMonth(e.target.value)}
            className="outline-none text-sm bg-transparent"
          />
        </div>
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 p-4 rounded-xl mb-5">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 mb-8">
        {cards.map(card => {
          const Icon = card.icon
          return (
            <div key={card.title} className="bg-white border border-slate-200 rounded-2xl p-5">
              <div className="flex justify-between items-center mb-5">
                <span className="text-sm text-slate-500">{card.title}</span>
                <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl">
                  <Icon size={21} />
                </div>
              </div>
              <h3 className="text-2xl font-bold">{card.value}</h3>
              <p className="text-xs text-slate-400 mt-2">{card.note}</p>
            </div>
          )
        })}
      </div>

      <div className="bg-emerald-800 text-white rounded-2xl p-6 md:p-8 mb-8 flex flex-col md:flex-row justify-between gap-5">
        <div>
          <p className="text-emerald-100 text-sm">Selected Billing Period</p>
          <h3 className="text-2xl font-bold mt-2">{monthName(selectedMonth)}</h3>
          <p className="text-emerald-100 text-sm mt-2">
            {selectedBills.length} bills recorded for this month.
          </p>
        </div>
        <button
          onClick={onAddReading}
          className="bg-white text-emerald-900 px-5 py-3 rounded-xl font-semibold text-sm flex items-center gap-2 self-start"
        >
          <Plus size={18} />
          Add Monthly Readings
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-8">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6">
          <h3 className="font-bold text-lg mb-1">Units Comparison</h3>
          <p className="text-sm text-slate-500 mb-5">
            {monthName(selectedMonth)} vs {monthName(previousMonth)}
          </p>
          <div className="flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Selected month</p>
              <h3 className="text-2xl font-bold">{totalUnits} units</h3>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Previous month</p>
              <h3 className="text-xl font-semibold text-slate-600">{previousUnits} units</h3>
            </div>
          </div>
          <div className={`mt-5 flex items-center gap-2 font-semibold ${changeColor(totalUnits, previousUnits)}`}>
            {totalUnits >= previousUnits ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
            {percentageChange(totalUnits, previousUnits)}
            <span className="text-xs font-normal text-slate-400">compared with previous month</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6">
          <h3 className="font-bold text-lg mb-1">Bill Amount Comparison</h3>
          <p className="text-sm text-slate-500 mb-5">
            {monthName(selectedMonth)} vs {monthName(previousMonth)}
          </p>
          <div className="flex justify-between items-center gap-3">
            <div>
              <p className="text-xs text-slate-500">Selected month</p>
              <h3 className="text-xl font-bold">{money(totalAmount)}</h3>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Previous month</p>
              <h3 className="text-lg font-semibold text-slate-600">{money(previousAmount)}</h3>
            </div>
          </div>
          <div className={`mt-5 flex items-center gap-2 font-semibold ${changeColor(totalAmount, previousAmount)}`}>
            {totalAmount >= previousAmount ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
            {percentageChange(totalAmount, previousAmount)}
            <span className="text-xs font-normal text-slate-400">compared with previous month</span>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 mb-8">
        <h3 className="font-bold text-lg">Monthly Income Chart</h3>
        <p className="text-sm text-slate-500 mt-1 mb-6">
          Last six months – {monthName(selectedMonth)} included
        </p>

        <div className="flex items-end gap-3 h-52 border-b border-slate-200 pb-2">
          {chartData.map(item => (
            <div key={item.month} className="flex-1 h-full flex flex-col justify-end items-center gap-2 min-w-0">
              <span className="text-[10px] text-slate-500 text-center">
                {item.amount > 0 ? item.amount.toLocaleString('en-US') : '0'}
              </span>
              <div
                className="w-full max-w-14 bg-emerald-600 rounded-t-lg min-h-1"
                style={{ height: `${Math.max((item.amount / maxAmount) * 100, 1)}%` }}
                title={money(item.amount)}
              />
              <span className="text-[10px] text-slate-500">
                {item.month.slice(5)}
              </span>
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400 mt-3">
          Amounts are in Sri Lankan Rupees (LKR). Month labels use YYYY-MM format.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-5 md:p-6 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg">Water Bills</h3>
            <p className="text-sm text-slate-500 mt-1">
              Records for {monthName(selectedMonth)}
            </p>
          </div>
          <button
            onClick={onViewHistory}
            className="text-emerald-700 text-sm font-semibold flex items-center gap-1"
          >
            View All <ArrowUpRight size={16} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-4 font-medium">Resident Name</th>
                <th className="px-5 py-4 font-medium">Readings</th>
                <th className="px-5 py-4 font-medium">Units</th>
                <th className="px-5 py-4 font-medium">Bill Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan="4" className="text-center py-8 text-slate-400">Loading bills...</td></tr>
              ) : recentBills.length === 0 ? (
                <tr><td colSpan="4" className="text-center py-8 text-slate-400">No bills recorded for this month.</td></tr>
              ) : (
                recentBills.map(bill => (
                  <tr key={bill.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 font-medium">{bill.residentName || 'Unknown'}</td>
                    <td className="px-5 py-4 text-slate-500">{bill.lastReading} → {bill.currentReading}</td>
                    <td className="px-5 py-4">{bill.units}</td>
                    <td className="px-5 py-4 font-semibold">{money(bill.amount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-center text-xs text-slate-400 mt-8">
        © 2026 Sri Sambodi Viharasthanaya - Monaragala
      </p>
    </div>
  )
}

export default Dashboard
