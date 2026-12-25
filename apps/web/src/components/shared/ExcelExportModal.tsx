import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { formatINR } from '@totway/shared';
import { useStudio } from '../../store/StudioContext';
import { Button, Field, Modal, Select } from '../ui/Primitives';
import {
  computeMonthlyBreakdown,
  downloadStudioExcelReport,
  getAvailableReportYears,
  MONTH_NAMES,
} from '../../utils/exportExcel';

interface ExcelExportModalProps {
  open: boolean;
  onClose: () => void;
}

export const ExcelExportModal: React.FC<ExcelExportModalProps> = ({ open, onClose }) => {
  const { state, notify } = useStudio();
  const availableYears = useMemo(() => getAvailableReportYears(state), [state]);

  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');

  const preview = useMemo(
    () =>
      computeMonthlyBreakdown(state, {
        year: selectedYear,
        month: selectedMonth,
      }),
    [state, selectedYear, selectedMonth]
  );

  const handleDownload = () => {
    const { filename, bookingsExported, customersExported } = downloadStudioExcelReport(state, {
      year: selectedYear,
      month: selectedMonth,
    });
    notify(
      'Excel report downloaded',
      `${filename} (${customersExported} customers, ${bookingsExported} bookings)`
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Download Excel Report"
      subtitle="Organized year-wise and month-wise across 6 complete sheets (including Expenses & Net Profit)"
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleDownload}>
            <Download className="w-4 h-4" />
            Download Excel (.xlsx)
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Year & Month Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Year">
            <Select
              value={String(selectedYear)}
              onChange={(e) => {
                const v = e.target.value;
                setSelectedYear(v === 'all' ? 'all' : Number(v));
              }}
            >
              <option value="all">All Years</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Month">
            <Select
              value={String(selectedMonth)}
              onChange={(e) => {
                const v = e.target.value;
                setSelectedMonth(v === 'all' ? 'all' : Number(v));
              }}
            >
              <option value="all">All Months (Jan – Dec)</option>
              {MONTH_NAMES.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {/* Period Totals Preview */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] p-3.5">
            <div className="text-[11px] text-[var(--fg-muted)]">Customers &amp; Shoots</div>
            <div className="font-heading text-lg sm:text-xl text-[var(--fg)] tabular-nums mt-0.5">
              {preview.filteredCustomersCount} · {preview.filteredBookingsCount}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] p-3.5">
            <div className="text-[11px] text-[var(--fg-muted)]">Collected</div>
            <div className="font-heading text-lg sm:text-xl text-[var(--success)] tabular-nums mt-0.5 truncate">
              {formatINR(preview.totalCollectedPaise)}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] p-3.5">
            <div className="text-[11px] text-[var(--fg-muted)]">Paid Expenses</div>
            <div className="font-heading text-lg sm:text-xl text-[var(--fg)] tabular-nums mt-0.5 truncate">
              {formatINR(preview.totalPaidExpensesPaise)}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] p-3.5">
            <div className="text-[11px] text-[var(--fg-muted)]">Pending Balance</div>
            <div className="font-heading text-lg sm:text-xl text-[var(--warning)] tabular-nums mt-0.5 truncate">
              {formatINR(preview.totalPendingPaise)}
            </div>
          </div>
          <div className="rounded-xl bg-[var(--secondary)]/70 border border-[var(--border)] p-3.5 col-span-2">
            <div className="text-[11px] text-[var(--fg-muted)]">Net Profit (Collected − Paid Expenses)</div>
            <div
              className={`font-heading text-lg sm:text-xl tabular-nums mt-0.5 truncate ${
                preview.totalNetProfitPaise >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
              }`}
            >
              {preview.totalNetProfitPaise < 0 ? '−' : ''}
              {formatINR(Math.abs(preview.totalNetProfitPaise))}
            </div>
          </div>
        </div>

        {/* Year & Month Ordered Breakdown Preview */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 bg-[var(--secondary)]/40">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--fg)]">
              <FileSpreadsheet className="w-4 h-4 text-[var(--primary)]" />
              <span>Year &amp; Month Summary Preview</span>
            </div>
            <span className="text-[11px] text-[var(--fg-subtle)]">
              6 sheets: Summary · Customers · Bookings · Payments · Hospitals · Expenses
            </span>
          </div>

          {preview.buckets.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--fg-muted)]">
              No records found for this year/month filter.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-56 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--fg-subtle)] uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-4">Year</th>
                    <th className="py-2.5 px-3">Month</th>
                    <th className="py-2.5 px-3 text-right">Shoots</th>
                    <th className="py-2.5 px-3 text-right">Collected</th>
                    <th className="py-2.5 px-3 text-right">Expenses</th>
                    <th className="py-2.5 px-4 text-right">Net Profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {preview.buckets.map((row) => (
                    <tr key={row.key} className="hover:bg-[var(--secondary)]/40">
                      <td className="py-2.5 px-4 font-medium tabular-nums text-[var(--fg)]">
                        {row.year}
                      </td>
                      <td className="py-2.5 px-3 text-[var(--fg)]">{row.monthName}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-[var(--fg-muted)]">
                        {row.bookingsCount}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-[var(--success)] font-medium">
                        {formatINR(row.collectedPaise)}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-[var(--fg)]">
                        {formatINR(row.paidExpensesPaise)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right tabular-nums font-semibold ${
                          row.netProfitPaise >= 0 ? 'text-[var(--primary)]' : 'text-[var(--danger)]'
                        }`}
                      >
                        {row.netProfitPaise < 0 ? '−' : ''}
                        {formatINR(Math.abs(row.netProfitPaise))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
