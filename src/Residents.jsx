
import { useEffect, useState } from 'react'
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  updateDoc,
  doc,
  serverTimestamp,
  getDocs,
  writeBatch
} from 'firebase/firestore'

import * as XLSX from 'xlsx'
import { db } from './firebase'

import {
  Plus,
  Search,
  Pencil,
  X,
  Users,
  Loader2,
  FileSpreadsheet,
  Upload
} from 'lucide-react'

export default function Residents() {
  const [residents, setResidents] = useState([])
  const [name, setName] = useState('')
  const [reading, setReading] = useState('')
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [importing, setImporting] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Load residents from Firebase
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

  // Add or update resident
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

    if (
      reading === '' ||
      !Number.isSafeInteger(meterReading) ||
      meterReading < 0
    ) {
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

  // Edit resident
  const handleEdit = (resident) => {
    setEditingId(resident.id)
    setName(resident.name || '')
    setReading(String(resident.currentReading ?? 0))
    setError('')
    setSuccess('')
  }

  // Deactivate resident
  const handleDeactivate = async (resident) => {
    const confirmed = window.confirm(
      `Deactivate ${resident.name || `House ${resident.houseId}`}? Their old bill records will be preserved.`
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

  // Excel Import
  const handleExcelImport = async (e) => {
    const file = e.target.files?.[0]

    if (!file) return

    setError('')
    setSuccess('')
    setImporting(true)

    try {
      const data = await file.arrayBuffer()

      const workbook = XLSX.read(data, {
        type: 'array'
      })

      const worksheet = workbook.Sheets[workbook.SheetNames[0]]

      const excelRows = XLSX.utils.sheet_to_json(
        worksheet,
        {
          defval: '',
          raw: false
        }
      )

      if (!excelRows.length) {
        throw new Error('Excel file එකේ data නැහැ.')
      }

      const headers = Object.keys(excelRows[0])

      const idColumn = headers.find(key =>
        key.trim().toLowerCase() === 'id'
      )

      const nameColumn = headers.find(key =>
        key.includes('නිවැසියාගේ නම') ||
        key.trim().toLowerCase() === 'name'
      )

      const readingColumn = headers.find(key => {
        const value = key.trim().toLowerCase()

        return (
          value.includes('reading') ||
          value.includes('meater') ||
          value.includes('meter')
        )
      })

      if (!idColumn || !nameColumn || !readingColumn) {
        throw new Error(
          'Excel columns හඳුනාගත නොහැක. ID, නිවැසියාගේ නම සහ first meater reading columns පරීක්ෂා කරන්න.'
        )
      }

      const importedResidents = []
      const usedIds = new Set()

      excelRows.forEach((row, index) => {
        const rawId = String(row[idColumn]).trim()

        if (!rawId) return

        const houseId = Number(rawId)

        if (
          !Number.isSafeInteger(houseId) ||
          houseId < 1
        ) {
          throw new Error(
            `Excel row ${index + 2}: Invalid House ID.`
          )
        }

        if (usedIds.has(houseId)) {
          throw new Error(
            `Duplicate House ID ${houseId} in Excel file.`
          )
        }

        usedIds.add(houseId)

        const residentName = String(
          row[nameColumn] ?? ''
        ).trim()

        const rawReading = String(
          row[readingColumn] ?? ''
        ).trim()

        let meterReading = 0

        if (rawReading !== '') {
          meterReading = Number(rawReading)

          if (
            !Number.isSafeInteger(meterReading) ||
            meterReading < 0
          ) {
            throw new Error(
              `House ID ${houseId}: Invalid meter reading.`
            )
          }
        }

        importedResidents.push({
          houseId,
          name: residentName,
          currentReading: meterReading
        })
      })

      if (importedResidents.length === 0) {
        throw new Error('Import කරන්න residents හමු වුණේ නැහැ.')
      }

      // Check existing House IDs
      const existingSnapshot = await getDocs(
        collection(db, 'residents')
      )

      const existingHouseIds = new Set(
        existingSnapshot.docs
          .map(item => item.data().houseId)
          .filter(id => id !== undefined && id !== null)
          .map(Number)
      )

      const duplicates = importedResidents.filter(
        resident => existingHouseIds.has(resident.houseId)
      )

      if (duplicates.length > 0) {
        throw new Error(
          `House ID ${duplicates.map(item => item.houseId).join(', ')} දැනටමත් Firebase එකේ තිබෙනවා. Duplicate import එක නවත්වන ලදී.`
        )
      }

      // Save all residents
      const batch = writeBatch(db)

      importedResidents.forEach(resident => {
        const residentRef = doc(
          collection(db, 'residents')
        )

        batch.set(residentRef, {
          houseId: resident.houseId,
          name: resident.name,
          currentReading: resident.currentReading,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        })
      })

      await batch.commit()

      setSuccess(
        `Successfully imported ${importedResidents.length} households. Blank House IDs were also imported.`
      )

    } catch (err) {
      console.error(err)
      setError(
        err.message || 'Excel import failed. Please try again.'
      )
    } finally {
      setImporting(false)
      e.target.value = ''
    }
  }

  // Search and sort House IDs in ascending order
  const filteredResidents = residents
    .filter(resident => {
      const searchText = search.toLowerCase()

      const residentName = (
        resident.name || ''
      ).toLowerCase()

      const houseId = String(
        resident.houseId ?? ''
      )

      return (
        residentName.includes(searchText) ||
        houseId.includes(searchText)
      )
    })
    .sort((a, b) => {
      return (
        Number(a.houseId ?? 999999) -
        Number(b.houseId ?? 999999)
      )
    })

  const activeCount = residents.filter(
    resident => resident.active !== false
  ).length

  return (
    <div className="space-y-6">

      {/* Page Header */}
      <div>
        <h2 className="text-2xl font-bold">
          Residents Management
        </h2>

        <p className="text-sm text-slate-500 mt-1">
          Manage household names and initial meter readings.
        </p>
      </div>

      {/* Add Resident Form */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5">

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

        <form
          onSubmit={handleSubmit}
          className="grid md:grid-cols-2 gap-4"
        >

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
              {saving
                ? <Loader2 className="animate-spin" size={18} />
                : <Plus size={18} />
              }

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

        {error && (
          <p className="text-red-600 text-sm mt-4">
            {error}
          </p>
        )}

        {success && (
          <p className="text-emerald-700 text-sm mt-4">
            {success}
          </p>
        )}

      </div>

      {/* Excel Import */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5">

        <div className="flex items-center gap-3 mb-4">
          <div className="bg-green-50 text-green-700 p-3 rounded-xl">
            <FileSpreadsheet size={22} />
          </div>

          <div>
            <h3 className="font-bold">
              Import Residents from Excel
            </h3>

            <p className="text-xs text-slate-500 mt-1">
              Upload your completed 57-house Excel file.
            </p>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 mb-4">
          <p className="text-sm text-blue-800 font-medium">
            Important
          </p>

          <p className="text-xs text-blue-700 mt-1">
            Blank House IDs 3, 20, 23, 25, 28 and 30 will also be imported with an empty name and zero meter reading.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-3 rounded-xl cursor-pointer font-semibold text-sm">

          {importing
            ? <Loader2 size={18} className="animate-spin" />
            : <Upload size={18} />
          }

          {importing ? 'Importing...' : 'Choose Excel File'}

          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={handleExcelImport}
            disabled={importing}
            className="hidden"
          />

        </label>

      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-sm text-slate-500">
            Total Residents
          </p>

          <h3 className="text-2xl font-bold mt-2">
            {residents.length}
          </h3>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-sm text-slate-500">
            Active Residents
          </p>

          <h3 className="text-2xl font-bold mt-2">
            {activeCount}
          </h3>
        </div>

      </div>

      {/* Residents List */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">

        <div className="p-5 flex flex-col sm:flex-row justify-between gap-4">

          <div>
            <h3 className="font-bold text-lg">
              Residents List
            </h3>

            <p className="text-sm text-slate-500 mt-1">
              All registered households (House ID 1–57)
            </p>
          </div>

          <div className="relative">
            <Search
              size={18}
              className="absolute left-3 top-3 text-slate-400"
            />

            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search name or house ID..."
              className="border border-slate-300 rounded-xl pl-10 pr-4 py-2.5 w-full sm:w-64 outline-none focus:border-emerald-600"
            />
          </div>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full text-sm text-left">

            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-4">House ID</th>
                <th className="px-5 py-4">Resident Name</th>
                <th className="px-5 py-4">Current Meter Reading</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {loading ? (

                <tr>
                  <td colSpan="5" className="text-center py-10">
                    <Loader2 className="animate-spin mx-auto text-emerald-700" />
                    <p className="mt-2 text-slate-500">
                      Loading residents...
                    </p>
                  </td>
                </tr>

              ) : filteredResidents.length === 0 ? (

                <tr>
                  <td colSpan="5" className="text-center py-10 text-slate-500">
                    <Users size={30} className="mx-auto mb-2" />
                    No residents found.
                  </td>
                </tr>

              ) : (

                filteredResidents.map(resident => (

                  <tr
                    key={resident.id}
                    className="hover:bg-slate-50"
                  >

                    <td className="px-5 py-4 font-semibold text-slate-600">
                      {resident.houseId ?? '—'}
                    </td>

                    <td className="px-5 py-4 font-medium">
                      {resident.name || (
                        <span className="text-slate-400 italic">
                          හිස් නිවස
                        </span>
                      )}
                    </td>

                    <td className="px-5 py-4">
                      {resident.currentReading ?? 0}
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
                          onClick={() => handleEdit(resident)}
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
