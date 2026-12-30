
import { useEffect, useRef, useState } from 'react'
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  updateDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore'

import { db } from './firebase'

import {
  Plus, Search, Pencil, X, Users, Loader2
} from 'lucide-react'

export default function Residents() {
  const [residents, setResidents] = useState([])
  const [name, setName] = useState('')
  const [reading, setReading] = useState('')
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const formSectionRef = useRef(null)

  useEffect(() => {
    const residentsQuery = query(
      collection(db, 'residents'),
      orderBy('createdAt', 'desc')
    )

    const unsubscribe = onSnapshot(
      residentsQuery,
      (snapshot) => {
        setResidents(
          snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
          }))
        )
        setLoading(false)
      },
      (err) => {
        console.error(err)
        setError('Could not load residents.')
        setLoading(false)
      }
    )

    return () => unsubscribe()
  }, [])

  const resetForm = () => {
    setName('')
    setReading('')
    setEditingId(null)
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    setError('')
    setSuccess('')

    const cleanName = name.trim()
    const meterReading = Number(reading)

    if (!cleanName) {
      setError('Please enter the resident name.')
      return
    }

    if (reading === '' || !Number.isSafeInteger(meterReading) || meterReading < 0) {
      setError('Please enter a valid meter reading.')
      return
    }

    setSaving(true)

    try {
      if (editingId) {
        await updateDoc(doc(db, 'residents', editingId), {
          name: cleanName,
          currentReading: meterReading,
          updatedAt: serverTimestamp()
        })

        setSuccess('Resident updated successfully.')
      } else {
        await addDoc(collection(db, 'residents'), {
          name: cleanName,
          currentReading: meterReading,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        })

        setSuccess('Resident added successfully.')
      }

      resetForm()
    } catch (err) {
      console.error(err)
      setError('Could not save. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (resident) => {
    if (!resident?.id) {
      setError('Could not open this resident for editing.')
      return
    }

    setEditingId(resident.id)
    setName(resident.name ?? '')
    setReading(String(resident.currentReading ?? 0))
    setError('')
    setSuccess('')

    // Bring the edit form into view so the selected resident can be updated.
    requestAnimationFrame(() => {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const handleDeactivate = async (resident) => {
    const confirmed = window.confirm(
      `Deactivate ${resident.name}? Their old bill records will be preserved.`
    )

    if (!confirmed) return

    try {
      await updateDoc(doc(db, 'residents', resident.id), {
        active: false,
        updatedAt: serverTimestamp()
      })

      setSuccess('Resident deactivated. History is preserved.')
    } catch (err) {
      console.error(err)
      setError('Could not deactivate resident.')
    }
  }

  // Filter by resident name, then sort numerically by House ID (1, 2, 3 ... 57).
  const filteredResidents = residents
    .filter(resident =>
      resident.name?.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      const houseA = Number(a.houseId)
      const houseB = Number(b.houseId)

      // Keep records without a valid House ID at the end of the list.
      const validA = Number.isFinite(houseA)
      const validB = Number.isFinite(houseB)
      if (!validA && !validB) return 0
      if (!validA) return 1
      if (!validB) return -1
      return houseA - houseB
    })

  const activeCount = residents.filter(r => r.active !== false).length

  return (
    <div className="space-y-6">

      <div>
        <h2 className="text-2xl font-bold">Residents Management</h2>
        <p className="text-sm text-slate-500 mt-1">
          Manage household names and initial meter readings.
        </p>
      </div>

      <div ref={formSectionRef} className="bg-white border border-slate-200 rounded-2xl p-5 scroll-mt-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="bg-emerald-50 text-emerald-700 p-3 rounded-xl">
            <Plus size={21} />
          </div>
          <div>
            <h3 className="font-bold">
              {editingId ? 'Edit Resident' : 'Add New Resident'}
            </h3>
            <p className="text-xs text-slate-500">
              Enter resident details below.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-4">

          <div>
            <label className="block text-sm font-medium mb-2">
              Resident Name
            </label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Enter resident name"
              className="w-full border border-slate-300 rounded-xl px-4 py-3 outline-none focus:border-emerald-600"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Initial Meter Reading
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={reading}
              onChange={e => setReading(e.target.value)}
              placeholder="Enter meter reading"
              className="w-full border border-slate-300 rounded-xl px-4 py-3 outline-none focus:border-emerald-600"
              required
            />
          </div>

          <div className="md:col-span-2 flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="bg-emerald-700 text-white px-6 py-3 rounded-xl font-semibold flex items-center gap-2 disabled:opacity-50"
            >
              {saving ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} />}
              {editingId ? 'Update Resident' : 'Save Resident'}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="bg-slate-100 px-5 py-3 rounded-xl"
              >
                Cancel
              </button>
            )}
          </div>

        </form>

        {error && <p className="text-red-600 text-sm mt-4">{error}</p>}
        {success && <p className="text-emerald-700 text-sm mt-4">{success}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-sm text-slate-500">Total Residents</p>
          <h3 className="text-2xl font-bold mt-2">{residents.length}</h3>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-sm text-slate-500">Active Residents</p>
          <h3 className="text-2xl font-bold mt-2">{activeCount}</h3>
        </div>

      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">

        <div className="p-5 flex flex-col sm:flex-row justify-between gap-4">
          <div>
            <h3 className="font-bold text-lg">Residents List</h3>
            <p className="text-sm text-slate-500 mt-1">
              All registered households
            </p>
          </div>

          <div className="relative">
            <Search size={18} className="absolute left-3 top-3 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search residents..."
              className="border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 w-full sm:w-64 outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">

          <table className="w-full text-sm text-left">

            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-4">Resident Name</th>
                <th className="px-5 py-4">Current Meter Reading</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {loading ? (
                <tr>
                  <td colSpan="4" className="text-center py-10">
                    <Loader2 className="animate-spin mx-auto text-emerald-700" />
                    <p className="mt-2 text-slate-500">Loading residents...</p>
                  </td>
                </tr>
              ) : filteredResidents.length === 0 ? (
                <tr>
                  <td colSpan="4" className="text-center py-10 text-slate-500">
                    <Users size={30} className="mx-auto mb-2" />
                    No residents found.
                  </td>
                </tr>
              ) : (
                filteredResidents.map(resident => (
                  <tr key={resident.id} className="hover:bg-slate-50">

                    <td className="px-5 py-4 font-medium">
                      {resident.name}
                    </td>

                    <td className="px-5 py-4">
                      {resident.currentReading}
                    </td>

                    <td className="px-5 py-4">
                      {resident.active === false ? (
                        <span className="text-red-600 bg-red-50 px-3 py-1 rounded-full text-xs">
                          Inactive
                        </span>
                      ) : (
                        <span className="text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full text-xs">
                          Active
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex gap-2">

                        <button
                          type="button"
                          onClick={(event) => {
                            event.preventDefault()
                            event.stopPropagation()
                            handleEdit(resident)
                          }}
                          className="p-2 rounded-lg bg-blue-50 text-blue-700"
                          title="Edit"
                        >
                          <Pencil size={17} />
                        </button>

                        {resident.active !== false && (
                          <button
                            onClick={() => handleDeactivate(resident)}
                            className="p-2 rounded-lg bg-red-50 text-red-600"
                            title="Deactivate"
                          >
                            <X size={17} />
                          </button>
                        )}

                      </div>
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
