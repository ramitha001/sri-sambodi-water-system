
import { useState } from "react";
import {
  collection,
  getDocs,
  doc,
  writeBatch,
} from "firebase/firestore";

import { db } from "./firebase";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import {
  Database,
  Download,
  Upload,
  ShieldCheck,
  FileJson,
  FileText,
  AlertCircle,
  CheckCircle,
} from "lucide-react";

const COLLECTIONS = [
  "residents",
  "monthlyBills",
  "settings",
];

const APP_NAME = "Sri Sambodi Viharasthanaya";
const SYSTEM_NAME = "Water Management System";


// Load and embed a Unicode Sinhala font so resident names are not replaced
// with unsupported-character symbols in the generated PDF.
async function addSinhalaFont(pdf) {
  const fontUrl =
    "https://notofonts.github.io/sinhala/fonts/NotoSansSinhala/hinted/ttf/NotoSansSinhala-Regular.ttf";

  const response = await fetch(fontUrl);
  if (!response.ok) {
    throw new Error("Sinhala font could not be loaded. Please check your internet connection.");
  }

  const fontBytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < fontBytes.length; i += chunkSize) {
    binary += String.fromCharCode(...fontBytes.subarray(i, i + chunkSize));
  }
  const fontBase64 = btoa(binary);

  pdf.addFileToVFS("NotoSansSinhala-Regular.ttf", fontBase64);
  pdf.addFont("NotoSansSinhala-Regular.ttf", "NotoSinhala", "normal");
}

function formatValue(value) {
  if (value === null || value === undefined) return "";

  if (value instanceof Date) {
    return value.toLocaleString();
  }

  if (typeof value?.toDate === "function") {
    return value.toDate().toLocaleString();
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => formatValue(item))
      .join(", ");
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => `${key}: ${formatValue(item)}`)
      .join(" | ");
  }

  return String(value);
}

function getDisplayName(record) {
  return (
    record.residentName ||
    record.name ||
    record.householdName ||
    record.residentId ||
    "N/A"
  );
}

// Sort household records by their numeric House ID (1, 2, 3 ... 57).
function getHouseIdNumber(record) {
  const rawId = record?.houseId ?? record?.houseID ?? record?.houseNumber;
  if (rawId === null || rawId === undefined || rawId === "") return Number.MAX_SAFE_INTEGER;
  const numericId = Number(String(rawId).trim());
  return Number.isFinite(numericId) ? numericId : Number.MAX_SAFE_INTEGER;
}

function getHouseIdLabel(record) {
  const value = record?.houseId ?? record?.houseID ?? record?.houseNumber;
  return value === null || value === undefined || value === "" ? "-" : String(value);
}

function getMonthLabel(month) {
  if (!month) return "N/A";

  const parts = String(month).split("-");

  if (parts.length === 2) {
    const date = new Date(
      Number(parts[0]),
      Number(parts[1]) - 1,
      1
    );

    return date.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }

  return String(month);
}

export default function Backup() {
  const [exporting, setExporting] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");

  const showMessage = (text, type = "info") => {
    setMessage(text);
    setMessageType(type);
  };

  // Read all database collections
  const getBackupData = async () => {
    const backupData = {
      application: "Sri Sambodi Water Management System",
      version: 1,
      createdAt: new Date().toISOString(),
      collections: {},
    };

    for (const collectionName of COLLECTIONS) {
      const snapshot = await getDocs(
        collection(db, collectionName)
      );

      backupData.collections[collectionName] =
        snapshot.docs.map((item) => ({
          id: item.id,
          data: item.data(),
        }));
    }

    return backupData;
  };

  // JSON Backup
  const downloadBackup = async () => {
    setExporting(true);
    showMessage("");

    try {
      const backupData = await getBackupData();

      const blob = new Blob(
        [JSON.stringify(backupData, null, 2)],
        { type: "application/json" }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      const date = new Date().toISOString().slice(0, 10);

      link.href = url;
      link.download = `Sri-Sambodi-Backup-${date}.json`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      URL.revokeObjectURL(url);

      showMessage(
        "JSON backup downloaded successfully!",
        "success"
      );
    } catch (error) {
      console.error(error);

      showMessage(
        "JSON backup failed. Please try again.",
        "error"
      );
    } finally {
      setExporting(false);
    }
  };

  // PDF Backup Report
  const downloadPDF = async () => {
    setPdfExporting(true);
    showMessage("");

    try {
      const backupData = await getBackupData();

      const residents =
        backupData.collections.residents || [];

      const bills =
        backupData.collections.monthlyBills || [];

      const settings =
        backupData.collections.settings || [];

      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
      });

      // Embed Sinhala Unicode font before writing resident names into tables.
      await addSinhalaFont(pdf);

      const pageWidth =
        pdf.internal.pageSize.getWidth();

      const date = new Date();

      const dateText = date.toLocaleString("en-US");

      // Header
      pdf.setFillColor(31, 105, 76);
      pdf.rect(0, 0, pageWidth, 38, "F");

      pdf.setTextColor(255, 255, 255);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(20);

      pdf.text(APP_NAME, 15, 16);

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);

      pdf.text(SYSTEM_NAME, 15, 24);

      pdf.setFontSize(9);

      pdf.text(
        "Monaragala, Sri Lanka",
        15,
        31
      );

      pdf.text(
        `Backup Date: ${dateText}`,
        pageWidth - 15,
        20,
        { align: "right" }
      );

      let y = 48;

      // Summary
      pdf.setTextColor(35, 45, 55);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(15);

      pdf.text("Database Backup Summary", 15, y);

      y += 8;

      const totalUnits = bills.reduce(
        (sum, bill) =>
          sum + Number(bill.data?.units || 0),
        0
      );

      const totalAmount = bills.reduce(
        (sum, bill) =>
          sum + Number(bill.data?.amount || 0),
        0
      );

      autoTable(pdf, {
        startY: y,
        theme: "grid",
        head: [[
          "Total Residents",
          "Total Bills",
          "Total Units",
          "Total Bill Amount (LKR)",
        ]],
        body: [[
          residents.length,
          bills.length,
          totalUnits,
          `Rs. ${totalAmount.toLocaleString("en-US")}`,
        ]],
        styles: {
          font: "helvetica",
          fontSize: 10,
          cellPadding: 4,
        },
        headStyles: {
          fillColor: [31, 105, 76],
        },
      });

      y = pdf.lastAutoTable.finalY + 12;

      // Residents
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);
      pdf.setTextColor(35, 45, 55);

      pdf.text("Resident Records", 15, y);

      const sortedResidents = [...residents].sort((a, b) => {
        const aHouseId = getHouseIdNumber(a.data || {});
        const bHouseId = getHouseIdNumber(b.data || {});
        return aHouseId - bHouseId;
      });

      const residentRows = sortedResidents.map((item) => {
        const r = item.data || {};

        return [
          getHouseIdLabel(r),
          getDisplayName(r),
          formatValue(r.currentReading),
          r.active === false ? "Inactive" : "Active",
          formatValue(r.createdAt),
        ];
      });

      autoTable(pdf, {
        startY: y + 4,
        head: [[
          "House ID",
          "Resident Name",
          "Current Reading",
          "Status",
          "Created Date",
        ]],
        body: residentRows.length
          ? residentRows
          : [["No resident records", "", "", "", ""]],
        theme: "grid",
        styles: {
          font: "NotoSinhala",
          fontSize: 9,
          cellPadding: 3,
          overflow: "linebreak",
        },
        headStyles: {
          font: "NotoSinhala",
          fillColor: [31, 105, 76],
        },
      });

      // Monthly bills
      y = pdf.lastAutoTable.finalY + 12;

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);

      pdf.text("Monthly Water Bills", 15, y);

      // Resolve a bill's House ID directly when saved; otherwise use its
      // resident document ID to look up the matching resident's House ID.
      const residentById = new Map(
        residents.map((item) => [item.id, item.data || {}])
      );

      const sortedBills = [...bills].sort((a, b) => {
        const billA = a.data || {};
        const billB = b.data || {};
        const residentA = residentById.get(billA.residentId) || {};
        const residentB = residentById.get(billB.residentId) || {};
        const houseA = getHouseIdNumber({
          houseId: billA.houseId ?? residentA.houseId ?? residentA.houseID ?? residentA.houseNumber,
        });
        const houseB = getHouseIdNumber({
          houseId: billB.houseId ?? residentB.houseId ?? residentB.houseID ?? residentB.houseNumber,
        });

        if (houseA !== houseB) return houseA - houseB;
        return String(billB.month || "").localeCompare(String(billA.month || ""));
      });

      const billRows = sortedBills.map((item) => {
        const b = item.data || {};

        const linkedResident = residentById.get(b.residentId) || {};
        const houseId = b.houseId ?? b.houseID ?? b.houseNumber ??
          linkedResident.houseId ?? linkedResident.houseID ?? linkedResident.houseNumber;

        return [
          getMonthLabel(b.month),
          houseId === null || houseId === undefined || houseId === "" ? "-" : String(houseId),
          getDisplayName({ ...linkedResident, ...b }),
          formatValue(b.lastReading),
          formatValue(b.currentReading),
          formatValue(
            b.units ??
            (
              Number(b.currentReading || 0) -
              Number(b.lastReading || 0)
            )
          ),
          `Rs. ${Number(b.amount || 0).toLocaleString("en-US")}`,
        ];
      });

      autoTable(pdf, {
        startY: y + 4,
        head: [[
          "Billing Month",
          "House ID",
          "Resident Name",
          "Last Reading",
          "Current Reading",
          "Units",
          "Bill Amount",
        ]],
        body: billRows.length
          ? billRows
          : [["No monthly bills", "", "", "", "", "", ""]],
        theme: "grid",
        styles: {
          font: "NotoSinhala",
          fontSize: 9,
          cellPadding: 3,
        },
        headStyles: {
          font: "NotoSinhala",
          fillColor: [31, 105, 76],
        },
      });

      // Rate and settings records
      y = pdf.lastAutoTable.finalY + 12;

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(14);

      pdf.text("Water Rate & Settings Records", 15, y);

      const settingsRows = settings.map((item) => {
        const s = item.data || {};

        return [
          item.id,
          Object.entries(s)
            .map(
              ([key, value]) =>
                `${key}: ${formatValue(value)}`
            )
            .join(" | "),
        ];
      });

      autoTable(pdf, {
        startY: y + 4,
        head: [[
          "Setting Document",
          "Saved Values",
        ]],
        body: settingsRows.length
          ? settingsRows
          : [["No settings documents", ""]],
        theme: "grid",
        styles: {
          font: "helvetica",
          fontSize: 8,
          cellPadding: 3,
          overflow: "linebreak",
        },
        headStyles: {
          fillColor: [31, 105, 76],
        },
        columnStyles: {
          0: { cellWidth: 55 },
          1: { cellWidth: "auto" },
        },
      });

      // Footer on every page
      const pageCount =
        pdf.internal.getNumberOfPages();

      for (let page = 1; page <= pageCount; page++) {
        pdf.setPage(page);

        const pageHeight =
          pdf.internal.pageSize.getHeight();

        pdf.setDrawColor(210, 220, 215);

        pdf.line(
          15,
          pageHeight - 14,
          pageWidth - 15,
          pageHeight - 14
        );

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(8);
        pdf.setTextColor(100, 110, 120);

        pdf.text(
          "Sri Sambodi Viharasthanaya - Water Management System",
          15,
          pageHeight - 8
        );

        pdf.text(
          `Page ${page} of ${pageCount}`,
          pageWidth - 15,
          pageHeight - 8,
          { align: "right" }
        );
      }

      const fileDate = date.toISOString().slice(0, 10);

      pdf.save(`Sri-Sambodi-Backup-${fileDate}.pdf`);

      showMessage(
        "PDF backup report downloaded successfully!",
        "success"
      );
    } catch (error) {
      console.error(error);

      showMessage(
        "PDF generation failed. Please try again.",
        "error"
      );
    } finally {
      setPdfExporting(false);
    }
  };

  // Validate JSON backup
  const validateBackup = (backup) => {
    if (
      !backup ||
      backup.application !==
        "Sri Sambodi Water Management System" ||
      backup.version !== 1 ||
      !backup.collections ||
      typeof backup.collections !== "object"
    ) {
      throw new Error("Invalid Sri Sambodi backup file.");
    }

    for (const collectionName of COLLECTIONS) {
      const records = backup.collections[collectionName];

      if (!Array.isArray(records)) {
        throw new Error(
          `Invalid ${collectionName} backup data.`
        );
      }

      for (const record of records) {
        if (
          !record ||
          typeof record.id !== "string" ||
          !record.id.trim() ||
          !record.data ||
          typeof record.data !== "object" ||
          Array.isArray(record.data)
        ) {
          throw new Error(
            `Invalid record in ${collectionName}.`
          );
        }
      }
    }
  };

  // Restore JSON backup
  const restoreBackup = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    try {
      if (!file.name.toLowerCase().endsWith(".json")) {
        throw new Error("Please select a JSON backup file.");
      }

      if (file.size > 10 * 1024 * 1024) {
        throw new Error(
          "Backup file is too large. Maximum size is 10 MB."
        );
      }

      const text = await file.text();
      const backup = JSON.parse(text);

      validateBackup(backup);

      const totalRecords = COLLECTIONS.reduce(
        (sum, name) =>
          sum + backup.collections[name].length,
        0
      );

      const confirmed = window.confirm(
        `Restore ${totalRecords} records from this backup?\n\n` +
        "Existing documents with matching IDs may be updated. " +
        "No documents will be deleted."
      );

      if (!confirmed) return;

      setRestoring(true);

      const operations = [];

      for (const collectionName of COLLECTIONS) {
        for (const record of backup.collections[collectionName]) {
          operations.push({
            collectionName,
            id: record.id,
            data: record.data,
          });
        }
      }

      for (let i = 0; i < operations.length; i += 400) {
        const batch = writeBatch(db);

        const group = operations.slice(i, i + 400);

        for (const operation of group) {
          batch.set(
            doc(
              db,
              operation.collectionName,
              operation.id
            ),
            operation.data,
            { merge: true }
          );
        }

        await batch.commit();
      }

      showMessage(
        `Restore completed. ${totalRecords} records processed.`,
        "success"
      );
    } catch (error) {
      console.error(error);

      showMessage(
        error.message || "Restore failed.",
        "error"
      );
    } finally {
      setRestoring(false);
      event.target.value = "";
    }
  };

  return (
    <div className="space-y-6">

      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          Backup & Restore
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Protect your water management records.
        </p>
      </div>

      <div className="rounded-xl border bg-white p-6">

        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <Database size={25} />
          </div>

          <div>
            <h2 className="font-bold text-lg">
              Database Backup
            </h2>

            <p className="text-sm text-slate-500">
              Download your records in PDF or JSON format.
            </p>
          </div>
        </div>

        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          {[
            "Residents",
            "Monthly Bills",
            "Water Rate Settings",
          ].map((name) => (
            <div
              key={name}
              className="rounded-lg bg-slate-50 p-4"
            >
              <FileText
                size={22}
                className="mb-2 text-emerald-700"
              />

              <p className="text-sm font-medium">{name}</p>

              <p className="mt-1 text-xs text-slate-500">
                Included in backup
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">

          <button
            onClick={downloadPDF}
            disabled={pdfExporting || exporting || restoring}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <FileText size={19} />

            {pdfExporting
              ? "Preparing PDF..."
              : "Download PDF Backup"}
          </button>

          <button
            onClick={downloadBackup}
            disabled={exporting || pdfExporting || restoring}
            className="flex items-center justify-center gap-2 rounded-xl border border-emerald-700 px-5 py-3 font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
          >
            <FileJson size={19} />

            {exporting
              ? "Preparing JSON..."
              : "Download JSON Backup"}
          </button>

        </div>
      </div>

      <div className="rounded-xl border bg-white p-6">

        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
            <Upload size={25} />
          </div>

          <div>
            <h2 className="font-bold text-lg">
              Restore Database
            </h2>

            <p className="text-sm text-slate-500">
              Restore records from a previous JSON backup.
            </p>
          </div>
        </div>

        <label className="mb-3 block text-sm font-medium text-slate-700">
          Select Backup JSON File
        </label>

        <input
          type="file"
          accept=".json,application/json"
          disabled={restoring || exporting || pdfExporting}
          onChange={restoreBackup}
          className="block w-full rounded-lg border border-slate-300 p-3 text-sm"
        />

        {restoring && (
          <p className="mt-4 text-sm text-blue-700">
            Restoring records. Please wait...
          </p>
        )}

      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck
            size={24}
            className="shrink-0 text-amber-700"
          />

          <div>
            <h3 className="font-semibold text-amber-900">
              Important Backup Instructions
            </h3>

            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-amber-900">
              <li>Download backups regularly.</li>
              <li>Keep copies in a separate secure location.</li>
              <li>PDF files are for viewing and printing.</li>
              <li>JSON files are required for database restoration.</li>
              <li>Before restoring, download a fresh JSON backup.</li>
              <li>Restoring may update matching records but does not delete other records.</li>
            </ul>
          </div>
        </div>
      </div>

      {message && (
        <div
          className={`flex items-start gap-3 rounded-lg border p-4 text-sm ${
            messageType === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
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

    </div>
  );
}
