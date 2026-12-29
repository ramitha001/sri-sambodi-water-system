
import { useEffect, useState } from 'react'
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from 'firebase/firestore'
import { db } from './firebase'
import { Settings, Save, Droplets } from 'lucide-react'

const defaultRates = [
  { from: 1, to: 5, rate: 15 },
  { from: 6, to: 10, rate: 20 },
  { from: 11, to: 15, rate: 25 },
  { from: 16, to: 20, rate: 30 },
  { from: 21, to: 25, rate: 60 },
  { from: 26, to: 30, rate: 100 },
  { from: 31, to: 35, rate: 150 },
  { from: 36, to: 40, rate: 210 },
  { from: 41, to: 50, rate: 280 },
  { from: 51, to: 60, rate: 360 },
  { from: 61, to: 70, rate: 450 },
  { from: 71, to: 80, rate: 550 },
  { from: 81, to: 90, rate: 660 },
  { from: 91, to: 100, rate: 780 },
]

export default function RateSettings() {
  const [rates, setRates] = useState(defaultRates)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const loadRates = async () => {
      try {
        const ref = doc(db, 'settings', 'waterRates')
        const snapshot = await getDoc(ref)

        if (snapshot.exists() && Array.isArray(snapshot.data().rates)) {
          const savedRates = snapshot.data().rates

          // Load existing rates and append new ranges if missing
          const updatedRates = defaultRates.map((defaultItem) => {
            const savedItem = savedRates.find(
              item =>
                Number(item.from) === defaultItem.from &&
                Number(item.to) === defaultItem.to
            )

            return savedItem
              ? { ...defaultItem, rate: Number(savedItem.rate) }
              : defaultItem
          })

          setRates(updatedRates)
        }
      } catch (err) {
        console.error(err)
        setError('Could not load water rates.')
      } finally {
        setLoading(false)
      }
    }

    loadRates()
  }, [])

  const handleRateChange = (index, value) => {
    const updated = [...rates]
    updated[index] = {
      ...updated[index],
      rate: value === '' ? '' : Number(value)
    }
    setRates(updated)
    setMessage('')
  }

  const handleSave = async () => {
    setError('')
    setMessage('')

    const valid = rates.length === defaultRates.length && rates.every((item, index) => {
      return (
        item.from === defaultRates[index].from &&
        item.to === defaultRates[index].to &&
        item.rate !== '' &&
        Number.isFinite(Number(item.rate)) &&
        Number(item.rate) >= 0
      )
    })

    if (!valid) {
      setError('Please enter a valid rate for every unit range.')
      return
    }

    setSaving(true)

    try {
      await setDoc(doc(db, 'settings', 'waterRates'), {
        rates: rates.map(item => ({
          from: item.from,
          to: item.to,
          rate: Number(item.rate)
        })),
        updatedAt: serverTimestamp()
      })

      setMessage('Water rates saved successfully!')
    } catch (err) {
      console.error(err)
      setError('Could not save rates. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-500">
        Loading water rates...
      </div>
    )
  }

  return (
    <div className="space-y-6">

      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Water Rate Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage the water charges per unit
        </p>
      </div>

      <div className="rounded-xl border bg-white p-5 md:p-6">

        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Droplets size={24} />
          </div>
          <div>
            <h2 className="font-bold">Water Rate Chart</h2>
            <p className="text-sm text-slate-500">
              Progressive unit-based rates (LKR)
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[450px] text-sm text-left">

            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="p-4">Unit Range</th>
                <th className="p-4">Rate per Unit (Rs.)</th>
              </tr>
            </thead>

            <tbody>
              {rates.map((item, index) => (
                <tr key={item.from} className="border-t">
                  <td className="p-4 font-medium">
                    {item.from}–{item.to} Units
                  </td>
                  <td className="p-4">
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.rate}
                      onChange={(e) =>
                        handleRateChange(index, e.target.value)
                      }
                      className="w-full max-w-48 rounded-lg border border-slate-300 p-3 outline-none focus:border-emerald-600"
                    />
                  </td>
                </tr>
              ))}
            </tbody>

          </table>
        </div>

        <div className="mt-5 rounded-lg bg-blue-50 p-4 text-sm text-blue-800">
          Rates are calculated progressively. Each unit range is charged
          at its own rate.
        </div>

        {message && (
          <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
            {message}
          </p>
        )}

        {error && (
          <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          onClick={handleSave}
          disabled={saving}
          className="mt-6 flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          <Save size={18} />
          {saving ? 'Saving...' : 'Save Water Rates'}
        </button>

      </div>

      <div className="rounded-xl border bg-white p-5">
        <div className="flex items-center gap-2">
          <Settings className="text-slate-500" size={20} />
          <h3 className="font-semibold">Important Note</h3>
        </div>
        <p className="mt-2 text-sm text-slate-500">
          The current rate chart covers 1–100 units.
        </p>
      </div>

    </div>
  )
}
