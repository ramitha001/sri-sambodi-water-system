
import { useEffect, useMemo, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
  getDocs,
  doc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";

import { db } from "./firebase";

import {
  Calculator,
  Save,
  Droplets,
  AlertCircle,
  CheckCircle,
  Lock,
  Pencil,
  X,
} from "lucide-react";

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
];

function getLocalMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}`;
}

function getPreviousMonth(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const date = new Date(year, monthNumber - 2, 1);

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}`;
}

function validateRates(rates) {
  return (
    Array.isArray(rates) &&
    rates.length === defaultRates.length &&
    rates.every((item, index) => (
      Number(item.from) === defaultRates[index].from &&
      Number(item.to) === defaultRates[index].to &&
      item.rate !== "" &&
      Number.isFinite(Number(item.rate)) &&
      Number(item.rate) >= 0
    ))
  );
}

function getValidBillRates(savedRates, currentRates) {
  if (validateRates(savedRates)) {
    return savedRates.map((item) => ({
      from: Number(item.from),
      to: Number(item.to),
      rate: Number(item.rate),
    }));
  }

  if (validateRates(currentRates)) {
    return currentRates.map((item) => ({
      from: Number(item.from),
      to: Number(item.to),
      rate: Number(item.rate),
    }));
  }

  return null;
}

function calculateBill(units, rates) {
  if (
    !Number.isFinite(units) ||
    units < 0 ||
    units > 50 ||
    !validateRates(rates)
  ) {
    return null;
  }

  let total = 0;

  for (const slab of rates) {
    const slabUnits = Math.max(
      0,
      Math.min(units, Number(slab.to)) - Number(slab.from) + 1
    );

    total += slabUnits * Number(slab.rate);
  }

  return total;
}

function formatMoney(amount) {
  return `Rs. ${Number(amount).toLocaleString("en-US")}`;
}

function formatMonth(month) {
  if (!month) return "";
  const [year, monthNumber] = month.split("-");
  return new Date(
    Number(year),
    Number(monthNumber) - 1,
    1
  ).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

export default function MonthlyBills() {
  const [residents, setResidents] = useState([]);
  const [allBills, setAllBills] = useState([]);
  const [readings, setReadings] = useState({});
  const [rates, setRates] = useState(defaultRates);

  const [month, setMonth] = useState(getLocalMonth());

  const [loading, setLoading] = useState(true);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingBillId, setEditingBillId] = useState(null);
  const [editingCurrent, setEditingCurrent] = useState("");

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");
  const [ratesError, setRatesError] = useState("");

  // Listen to all residents
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "residents"),
      (snapshot) => {
        setResidents(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          }))
        );
        setLoading(false);
      },
      (error) => {
        console.error(error);
        setMessage("Residents load කිරීමේදී දෝෂයක් ඇතිවුණා.");
        setMessageType("error");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Listen to all monthly bills
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "monthlyBills"),
      (snapshot) => {
        setAllBills(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          }))
        );
      },
      (error) => {
        console.error(error);
        setMessage("Bill History load කිරීම අසාර්ථකයි.");
        setMessageType("error");
      }
    );

    return () => unsubscribe();
  }, []);

  // Listen to Firebase water rates
  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, "settings", "waterRates"),
      (snapshot) => {
        if (snapshot.exists()) {
          const savedRates = snapshot.data().rates;

          if (!validateRates(savedRates)) {
            setRatesError(
              "Firebase water rates නිවැරදි නැහැ. Rate Settings පරීක්ෂා කරන්න."
            );
            setRatesLoading(false);
            return;
          }

          setRates(
            savedRates.map((item) => ({
              from: Number(item.from),
              to: Number(item.to),
              rate: Number(item.rate),
            }))
          );
        } else {
          setRates(defaultRates);
        }

        setRatesError("");
        setRatesLoading(false);
      },
      (error) => {
        console.error(error);
        setRatesError("Water rates load කිරීම අසාර්ථකයි.");
        setRatesLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Clear unsaved readings when the selected month changes
  const handleMonthChange = (value) => {
    setMonth(value);
    setReadings({});
    setEditingBillId(null);
    setEditingCurrent("");
    setMessage("");
    setMessageType("info");
  };

  const activeResidents = useMemo(
    () => residents.filter((resident) => resident.active === true),
    [residents]
  );

  const selectedMonthBills = useMemo(
    () => allBills.filter((bill) => bill.month === month),
    [allBills, month]
  );

  const billByResident = useMemo(() => {
    const map = new Map();

    selectedMonthBills.forEach((bill) => {
      map.set(bill.residentId, bill);
    });

    return map;
  }, [selectedMonthBills]);

  // Prepare rows using the selected month's previous bill
  const rows = useMemo(() => {
    const previousMonth = getPreviousMonth(month);

    const rowsForResidents = activeResidents.map((resident) => {
      const existingBill = billByResident.get(resident.id);

      if (existingBill) {
        const isEditing = editingBillId === existingBill.id;
        const current = isEditing
          ? (editingCurrent === "" ? null : Number(editingCurrent))
          : Number(existingBill.currentReading);
        const last = Number(existingBill.lastReading);
        const units = current === null ? null : current - last;
        const billRates = getValidBillRates(existingBill.ratesApplied, rates);
        const amount = units === null || !billRates
          ? null
          : calculateBill(units, billRates);

        return {
          resident,
          bill: existingBill,
          saved: true,
          editing: isEditing,
          last,
          current,
          units,
          amount,
          canEnter: false,
          reason: "",
        };
      }

      const residentBills = allBills.filter(
        (bill) => bill.residentId === resident.id
      );

      const previousBill = residentBills.find(
        (bill) => bill.month === previousMonth
      );

      let lastReading = null;
      let canEnter = false;
      let reason = "";

      if (previousBill) {
        lastReading = Number(previousBill.currentReading);
        canEnter = true;
      } else if (residentBills.length === 0) {
        // No bill history yet: use the resident's starting reading
        lastReading = Number(resident.currentReading || 0);
        canEnter = true;
      } else {
        reason =
          `පෙර මාසය (${formatMonth(previousMonth)}) සඳහා Bill එකක් නැහැ.`;
      }

      const value = readings[resident.id];

      const current =
        value === undefined || value === ""
          ? null
          : Number(value);

      const units =
        current === null || lastReading === null
          ? null
          : current - lastReading;

      const amount =
        units === null ? null : calculateBill(units, rates);

      return {
        resident,
        bill: null,
        saved: false,
        last: lastReading,
        current,
        units,
        amount,
        canEnter,
        reason,
      };
    });

    // Also show bills belonging to residents who are now inactive
    const inactiveSavedBills = selectedMonthBills
      .filter(
        (bill) =>
          !activeResidents.some(
            (resident) => resident.id === bill.residentId
          )
      )
      .map((bill) => ({
        resident: {
          id: bill.residentId,
          name: bill.residentName || "Unknown Resident",
        },
        bill,
        saved: true,
        last: Number(bill.lastReading),
        current: Number(bill.currentReading),
        units: Number(bill.units),
        amount: Number(bill.amount),
        canEnter: false,
        reason: "",
      }));

    return [...rowsForResidents, ...inactiveSavedBills];
  }, [
    activeResidents,
    allBills,
    billByResident,
    month,
    readings,
    rates,
    selectedMonthBills,
    editingBillId,
    editingCurrent,
  ]);

  const totalAmount = useMemo(
    () =>
      rows.reduce(
        (sum, row) =>
          sum + (row.amount !== null ? row.amount : 0),
        0
      ),
    [rows]
  );

  const pendingRows = rows.filter(
    (row) => !row.saved && row.canEnter
  );

  const savedCount = rows.filter((row) => row.saved).length;

  const handleReadingChange = (id, value) => {
    setReadings((previous) => ({
      ...previous,
      [id]: value,
    }));

    setMessage("");
  };

  const startEditing = (bill) => {
    setEditingBillId(bill.id);
    setEditingCurrent(String(bill.currentReading));
    setMessage("");
  };

  const cancelEditing = () => {
    setEditingBillId(null);
    setEditingCurrent("");
    setMessage("");
  };

  // Update the selected bill and safely recalculate all later bills
  // for the same resident so their opening readings remain consistent.
  const updateSavedBill = async (bill) => {
    const newCurrent = Number(editingCurrent);

    if (
      editingCurrent === "" ||
      !Number.isFinite(newCurrent) ||
      newCurrent < Number(bill.lastReading) ||
      newCurrent < 0
    ) {
      setMessage("Current Reading එක Last Reading එකට වඩා අඩු නොවිය යුතුයි.");
      setMessageType("error");
      return;
    }

    const billRates = getValidBillRates(bill.ratesApplied, rates);
    const newUnits = newCurrent - Number(bill.lastReading);

    if (!billRates) {
      setMessage("Water Rate Settings නිවැරදි නැහැ. Rates පරීක්ෂා කරන්න.");
      setMessageType("error");
      return;
    }

    const newAmount = calculateBill(newUnits, billRates);

    if (newAmount === null) {
      setMessage("Units 50 ඉක්මවා ඇත හෝ Rate Settings නිවැරදි නැහැ. Update කළ නොහැක.");
      setMessageType("error");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const residentBills = allBills
        .filter((item) => item.residentId === bill.residentId)
        .sort((a, b) => a.month.localeCompare(b.month));

      const editedIndex = residentBills.findIndex((item) => item.id === bill.id);
      if (editedIndex < 0) throw new Error("Bill එක සොයාගත නොහැක.");

      let previousReading = newCurrent;
      const updates = [{
        bill: bill,
        lastReading: Number(bill.lastReading),
        currentReading: newCurrent,
        units: newUnits,
        amount: newAmount,
        ratesApplied: billRates,
      }];

      for (let index = editedIndex + 1; index < residentBills.length; index++) {
        const laterBill = residentBills[index];
        const laterCurrent = Number(laterBill.currentReading);

        if (!Number.isFinite(laterCurrent) || laterCurrent < previousReading) {
          throw new Error(
            `${formatMonth(laterBill.month)} මාසයේ Current Reading (${laterCurrent}) අලුත් Last Reading (${previousReading}) ට වඩා අඩුයි. පසුව ඇති Bill එකේ Reading එකත් නිවැරදි කළ යුතුයි.`
          );
        }

        const laterUnits = laterCurrent - previousReading;
        const laterRates = getValidBillRates(laterBill.ratesApplied, rates);
        const laterAmount = laterRates
          ? calculateBill(laterUnits, laterRates)
          : null;

        if (laterAmount === null) {
          throw new Error(`${formatMonth(laterBill.month)} Bill එකේ Units 50 ඉක්මවා ඇති නිසා Update කළ නොහැක.`);
        }

        updates.push({
          bill: laterBill,
          lastReading: previousReading,
          currentReading: laterCurrent,
          units: laterUnits,
          amount: laterAmount,
          ratesApplied: laterRates,
        });

        previousReading = laterCurrent;
      }

      const batch = writeBatch(db);

      updates.forEach((item) => {
        batch.update(doc(db, "monthlyBills", item.bill.id), {
          lastReading: item.lastReading,
          currentReading: item.currentReading,
          units: item.units,
          amount: item.amount,
          ratesApplied: item.ratesApplied.map((rate) => ({
            from: Number(rate.from),
            to: Number(rate.to),
            rate: Number(rate.rate),
          })),
          updatedAt: serverTimestamp(),
        });
      });

      // Keep the resident's current reading in sync if this is their latest bill.
      const latestBill = residentBills[residentBills.length - 1];
      if (latestBill) {
        batch.update(doc(db, "residents", bill.residentId), {
          currentReading: previousReading,
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      setEditingBillId(null);
      setEditingCurrent("");
      setMessage("Bill එක සාර්ථකව Update කළා. ඊළඟ මාසවල Bills ද නැවත ගණනය කළා.");
      setMessageType("success");
    } catch (error) {
      console.error(error);
      setMessage(error.message || "Bill Update කිරීම අසාර්ථකයි.");
      setMessageType("error");
    } finally {
      setSaving(false);
    }
  };

  const saveBills = async () => {
    setMessage("");
    setMessageType("info");

    if (!month) {
      setMessage("Billing month එක තෝරන්න.");
      setMessageType("error");
      return;
    }

    if (loading || ratesLoading) {
      setMessage("Data load වන තුරු ඉන්න.");
      setMessageType("error");
      return;
    }

    if (ratesError || !validateRates(rates)) {
      setMessage("Water rates නිවැරදි නැහැ.");
      setMessageType("error");
      return;
    }

    if (pendingRows.length === 0) {
      setMessage("Save කිරීමට අලුත් Bills නැහැ.");
      setMessageType("error");
      return;
    }

    // Do not save if a resident's previous month is missing
    const blockedRows = rows.filter(
      (row) => !row.saved && !row.canEnter
    );

    if (blockedRows.length > 0) {
      setMessage(
        `${blockedRows[0].resident.name}: ${blockedRows[0].reason} පළමුව පෙර මාසයේ Bill එක නිවැරදි කරන්න.`
      );
      setMessageType("error");
      return;
    }

    const billData = [];

    for (const row of pendingRows) {
      const resident = row.resident;
      const currentValue = readings[resident.id];

      if (
        currentValue === undefined ||
        currentValue === ""
      ) {
        setMessage(
          `${resident.name} සඳහා Current Reading ඇතුළත් කරන්න.`
        );
        setMessageType("error");
        return;
      }

      const current = Number(currentValue);
      const last = Number(row.last);

      if (
        !Number.isFinite(current) ||
        current < 0 ||
        current < last
      ) {
        setMessage(
          `${resident.name}: Current Reading එක Last Reading එකට වඩා අඩුයි හෝ වැරදියි.`
        );
        setMessageType("error");
        return;
      }

      const units = current - last;

      if (units > 50) {
        setMessage(
          `${resident.name}: Units 50 ඉක්මවා ඇත. දැනට Bill එක Save කරන්න බැහැ.`
        );
        setMessageType("error");
        return;
      }

      const amount = calculateBill(units, rates);

      if (amount === null) {
        setMessage(
          `${resident.name}: Bill calculation එක සිදු කළ නොහැක.`
        );
        setMessageType("error");
        return;
      }

      billData.push({
        resident,
        current,
        last,
        units,
        amount,
      });
    }

    setSaving(true);

    try {
      // Recheck duplicates directly in Firestore
      const duplicateChecks = await Promise.all(
        billData.map(async (item) => {
          const existing = await getDocs(
            query(
              collection(db, "monthlyBills"),
              where("residentId", "==", item.resident.id),
              where("month", "==", month)
            )
          );

          return {
            resident: item.resident,
            exists: !existing.empty,
          };
        })
      );

      const duplicate = duplicateChecks.find(
        (item) => item.exists
      );

      if (duplicate) {
        throw new Error(
          `${duplicate.resident.name} සඳහා ${formatMonth(month)} Bill එක දැනටමත් Save කර ඇත.`
        );
      }

      const batch = writeBatch(db);

      for (const item of billData) {
        const billRef = doc(collection(db, "monthlyBills"));

        batch.set(billRef, {
          residentId: item.resident.id,
          residentName: item.resident.name,
          month,

          lastReading: item.last,
          currentReading: item.current,

          units: item.units,
          amount: item.amount,

          ratesApplied: rates.map((rate) => ({
            from: Number(rate.from),
            to: Number(rate.to),
            rate: Number(rate.rate),
          })),

          createdAt: serverTimestamp(),
        });

        // Update the resident's latest reading only when
        // saving a month later than their latest saved bill.
        const residentBills = allBills.filter(
          (bill) => bill.residentId === item.resident.id
        );

        const latestMonth = residentBills.reduce(
          (latest, bill) =>
            bill.month > latest ? bill.month : latest,
          ""
        );

        if (!latestMonth || month > latestMonth) {
          batch.update(
            doc(db, "residents", item.resident.id),
            {
              currentReading: item.current,
              updatedAt: serverTimestamp(),
            }
          );
        }
      }

      await batch.commit();

      setReadings({});

      setMessage(
        `${billData.length} Monthly Bill(s) සාර්ථකව Save කළා!`
      );
      setMessageType("success");
    } catch (error) {
      console.error(error);
      setMessage(
        error.message || "Bills Save කිරීම අසාර්ථකයි."
      );
      setMessageType("error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Monthly Water Bills
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Monthly meter readings and bill calculations
        </p>
      </div>

      {/* Month Selector */}
      <div className="rounded-xl border bg-white p-5">
        <label className="mb-2 block text-sm font-medium text-slate-700">
          Select Billing Month
        </label>

        <input
          type="month"
          value={month}
          onChange={(e) => handleMonthChange(e.target.value)}
          className="w-full max-w-xs rounded-lg border border-slate-300 p-3"
        />

        <p className="mt-3 text-sm font-semibold text-blue-700">
          Selected Month: {formatMonth(month)}
        </p>

        <p className="mt-1 text-xs text-slate-500">
          Month එක වෙනස් කළ විට අදාළ Bills සහ Readings පෙන්වයි.
        </p>
      </div>

      {ratesLoading && (
        <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-700">
          Loading water rates...
        </div>
      )}

      {ratesError && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {ratesError}
        </div>
      )}

      {/* Monthly Status */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-slate-500">Selected Month</p>
          <p className="mt-1 font-bold text-slate-800">
            {formatMonth(month)}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-slate-500">Saved Bills</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {savedCount}
          </p>
        </div>

        <div className="rounded-xl border bg-white p-4">
          <p className="text-sm text-slate-500">Pending Bills</p>
          <p className="mt-1 text-2xl font-bold text-blue-700">
            {pendingRows.length}
          </p>
        </div>
      </div>

      {/* Residents Table */}
      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="flex items-center gap-2 border-b p-5">
          <Droplets className="text-blue-600" />
          <h2 className="font-semibold text-slate-800">
            Residents Reading Table
          </h2>
        </div>

        {loading ? (
          <p className="p-6 text-slate-500">
            Loading residents...
          </p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-slate-500">
            මෙම මාසයට Residents හෝ Bills නැහැ.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-4">Resident Name</th>
                  <th className="p-4">Last Reading</th>
                  <th className="p-4">Current Reading</th>
                  <th className="p-4">Units Used</th>
                  <th className="p-4">Bill Amount</th>
                  <th className="p-4">Status</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.resident.id}
                    className="border-t"
                  >
                    <td className="p-4 font-medium text-slate-800">
                      {row.resident.name}
                    </td>

                    <td className="p-4">
                      {row.last ?? "—"}
                    </td>

                    <td className="p-4">
                      {row.saved ? (
                        row.editing ? (
                          <input
                            type="number"
                            min={row.last}
                            step="any"
                            value={editingCurrent}
                            onChange={(e) => setEditingCurrent(e.target.value)}
                            className="w-36 rounded-lg border border-blue-400 p-2 outline-none focus:border-blue-600"
                          />
                        ) : row.current
                      ) : row.canEnter ? (
                        <input
                          type="number"
                          min={row.last}
                          step="any"
                          value={readings[row.resident.id] ?? ""}
                          onChange={(e) =>
                            handleReadingChange(
                              row.resident.id,
                              e.target.value
                            )
                          }
                          placeholder="Enter reading"
                          className="w-36 rounded-lg border p-2 outline-none focus:border-blue-500"
                        />
                      ) : (
                        "—"
                      )}
                    </td>

                    <td className="p-4 font-semibold">
                      {row.units === null ? "—" : row.units}
                    </td>

                    <td className="p-4 font-semibold text-blue-700">
                      {row.amount === null
                        ? "—"
                        : formatMoney(row.amount)}
                    </td>

                    <td className="p-4">
                      {row.saved ? (
                        row.editing ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => updateSavedBill(row.bill)}
                              disabled={saving}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <Save size={14} />
                              {saving ? "Updating..." : "Update"}
                            </button>
                            <button
                              onClick={cancelEditing}
                              disabled={saving}
                              className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              <X size={14} />
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle size={14} />
                              Saved
                            </span>
                            <button
                              onClick={() => startEditing(row.bill)}
                              disabled={saving || editingBillId !== null}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                            >
                              <Pencil size={14} />
                              Edit
                            </button>
                          </div>
                        )
                      ) : row.canEnter ? (
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                          Pending
                        </span>
                      ) : (
                        <span
                          title={row.reason}
                          className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700"
                        >
                          <Lock size={13} />
                          Previous Bill Missing
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t bg-slate-50 p-5">
          <div>
            <p className="text-sm text-slate-500">
              Selected Month Total
            </p>
            <p className="text-xl font-bold text-slate-800">
              {formatMoney(totalAmount)}
            </p>
          </div>

          <button
            onClick={saveBills}
            disabled={
              saving ||
              loading ||
              ratesLoading ||
              Boolean(ratesError) ||
              pendingRows.length === 0
            }
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Save size={18} />
            {saving ? "Saving..." : "Save Monthly Bills"}
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`flex items-start gap-3 rounded-lg border p-4 text-sm ${
            messageType === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : messageType === "error"
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-blue-200 bg-blue-50 text-blue-800"
          }`}
        >
          {messageType === "success" ? (
            <CheckCircle size={19} />
          ) : (
            <AlertCircle size={19} />
          )}
          {message}
        </div>
      )}

      {/* Rate Chart */}
      <div className="rounded-xl border bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <Calculator className="text-blue-600" />
          <h3 className="font-semibold">
            Water Rate Chart
          </h3>
        </div>

        <p className="mb-4 text-xs text-slate-500">
          Rates loaded directly from Firebase Rate Settings.
          Progressive calculation is applied.
        </p>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {rates.map((item, index) => (
            <div
              key={index}
              className="rounded-lg bg-slate-50 p-3"
            >
              <p className="text-xs text-slate-500">
                {item.from}–{item.to} Units
              </p>
              <p className="font-semibold">
                Rs. {Number(item.rate).toLocaleString("en-US")} / unit
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Currently configured for 1–50 units only.
          Bills above 50 units cannot be saved.
        </div>
      </div>
    </div>
  );
}
