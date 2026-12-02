import { merchantById } from "@/data/merchants"
import { Payment, PaymentFilters } from "@/data/types"
import { formatMoney } from "./money"

/**
 * CSV export for the payments table.
 *
 * Ops chooses which columns ship and whether the file covers the current
 * filter or every payment (NWP-101). Column names and scope arrive from the
 * client, so the route validates them here against an allowlist before
 * anything reaches the serializer or the filename.
 */

export const EXPORT_COLUMNS = [
  "id",
  "created_at",
  "merchant",
  "description",
  "status",
  "method",
  "card_brand",
  "last4",
  "amount",
  "currency",
] as const

export type ExportColumn = (typeof EXPORT_COLUMNS)[number]

/**
 * What ships when ops does not choose. The card last four is left out, so a
 * file headed to a merchant is safe without hand editing.
 */
export const DEFAULT_EXPORT_COLUMNS: readonly ExportColumn[] =
  EXPORT_COLUMNS.filter((column) => column !== "last4")

export const EXPORT_SCOPES = ["current", "all"] as const

export type ExportScope = (typeof EXPORT_SCOPES)[number]

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string }

function isExportColumn(value: string): value is ExportColumn {
  return (EXPORT_COLUMNS as readonly string[]).includes(value)
}

/**
 * Validate the `columns` query param: a comma-separated list of column names.
 * A missing param means the defaults. Order is kept, duplicates are dropped,
 * and an unknown name or an empty list is rejected rather than ignored.
 */
export function parseExportColumns(
  param: string | null,
): ParseResult<ExportColumn[]> {
  if (param === null) return { ok: true, value: [...DEFAULT_EXPORT_COLUMNS] }

  const requested = param
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
  if (requested.length === 0) {
    return { ok: false, error: "Choose at least one column to export." }
  }

  const columns: ExportColumn[] = []
  for (const name of requested) {
    if (!isExportColumn(name)) {
      return { ok: false, error: "One or more columns are not available for export." }
    }
    if (!columns.includes(name)) columns.push(name)
  }
  return { ok: true, value: columns }
}

/** Validate the `scope` query param. A missing param means the current filter. */
export function parseExportScope(param: string | null): ParseResult<ExportScope> {
  if (param === null) return { ok: true, value: "current" }
  if ((EXPORT_SCOPES as readonly string[]).includes(param)) {
    return { ok: true, value: param as ExportScope }
  }
  return { ok: false, error: "Scope must be the current filter or all payments." }
}

function escapeCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

function cell(payment: Payment, column: ExportColumn): string {
  switch (column) {
    case "id":
      return payment.id
    case "created_at":
      return payment.createdAt
    case "merchant":
      return merchantById(payment.merchantId)?.name ?? payment.merchantId
    case "description":
      return payment.description
    case "status":
      return payment.status
    case "method":
      return payment.method
    case "card_brand":
      return payment.cardBrand ?? ""
    case "last4":
      return payment.last4 ?? ""
    case "amount":
      return formatMoney(payment.amount, payment.currency)
    case "currency":
      return payment.currency
  }
}

export function toCsv(
  payments: Payment[],
  columns: readonly ExportColumn[] = EXPORT_COLUMNS,
): string {
  const header = columns.join(",")
  const rows = payments.map((payment) =>
    columns.map((column) => escapeCell(cell(payment, column))).join(","),
  )
  return [header, ...rows].join("\n")
}

/**
 * The filename label for an export: `all`, or the active status and merchant
 * (`disputed-mch_03`). A merchant id only appears if it is a real merchant;
 * any other filter that narrows the rows (search, dates) reads `filtered`.
 */
export function exportLabel(scope: ExportScope, filters: PaymentFilters): string {
  if (scope === "all") return "all"

  const parts: string[] = []
  if (filters.status && filters.status !== "all") parts.push(filters.status)
  if (filters.merchantId && merchantById(filters.merchantId)) {
    parts.push(filters.merchantId)
  }
  if (parts.length > 0) return parts.join("-")

  const narrowed = filters.merchantId || filters.search || filters.from || filters.to
  return narrowed ? "filtered" : "all"
}

/**
 * `payments-<label>-<UTC date>.csv`, e.g. `payments-disputed-2026-08-13.csv`.
 * The label is reduced to `a-z 0-9 _ -` so nothing from a request can break
 * out of the Content-Disposition header.
 */
export function exportFilename(date = new Date(), label?: string): string {
  const day = date.toISOString().slice(0, 10)
  const slug = (label ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return slug ? `payments-${slug}-${day}.csv` : `payments-${day}.csv`
}
