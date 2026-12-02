"use client"

import { Button } from "@/components/Button"
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/Drawer"
import { Download } from "lucide-react"
import { useState } from "react"

const COLUMN_LABELS: Record<string, string> = {
  id: "Payment ID",
  created_at: "Date (UTC)",
  merchant: "Merchant",
  description: "Description",
  status: "Status",
  method: "Method",
  card_brand: "Card brand",
  last4: "Card last four",
  amount: "Amount",
  currency: "Currency",
}

type Scope = "current" | "all"

/**
 * Export options for the payments table (NWP-101).
 *
 * Columns and scope are passed down from the server so the client never
 * invents a column name; the export route validates them again regardless.
 */
export function ExportDialog({
  columns,
  defaultColumns,
  query,
  currentCount,
  allCount,
}: {
  /** Every exportable column, in file order. */
  columns: readonly string[]
  /** Columns ticked when the dialog opens. Excludes the card last four. */
  defaultColumns: readonly string[]
  /** The current filter as a query string, without `page`. */
  query: string
  currentCount: number
  allCount: number
}) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string[]>([...defaultColumns])
  const [scope, setScope] = useState<Scope>("current")

  const toggle = (column: string, checked: boolean) =>
    setSelected((prev) =>
      // Keep file order stable regardless of click order.
      columns.filter((c) => (c === column ? checked : prev.includes(c))),
    )

  const rowCount = scope === "all" ? allCount : currentCount
  const canDownload = selected.length > 0

  const params = new URLSearchParams(query)
  params.set("scope", scope)
  params.set("columns", selected.join(","))
  const href = `/api/payments/export?${params.toString()}`

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setSelected([...defaultColumns])
          setScope("current")
        }
      }}
    >
      <DrawerTrigger asChild>
        <Button variant="secondary" className="w-full gap-2 py-1.5 sm:w-fit">
          <Download
            className="-ml-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-600"
            aria-hidden="true"
          />
          Export
        </Button>
      </DrawerTrigger>

      <DrawerContent className="sm:max-w-md">
        <DrawerHeader>
          <DrawerTitle>Export payments</DrawerTitle>
          <DrawerDescription className="text-sm">
            Choose what goes in the CSV file.
          </DrawerDescription>
        </DrawerHeader>

        <DrawerBody className="space-y-6">
          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Scope
            </legend>
            <div className="mt-2 space-y-2">
              <ScopeOption
                value="current"
                label="Current filter"
                count={currentCount}
                checked={scope === "current"}
                onSelect={setScope}
              />
              <ScopeOption
                value="all"
                label="All payments"
                count={allCount}
                checked={scope === "all"}
                onSelect={setScope}
              />
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-medium text-gray-900 dark:text-gray-50">
              Columns
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
              {columns.map((column) => (
                <label
                  key={column}
                  className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                >
                  <input
                    type="checkbox"
                    name="columns"
                    value={column}
                    checked={selected.includes(column)}
                    onChange={(event) => toggle(column, event.target.checked)}
                    className="size-4 rounded border-gray-300 accent-blue-500"
                  />
                  {COLUMN_LABELS[column] ?? column}
                </label>
              ))}
            </div>
            {!canDownload && (
              <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-500">
                Choose at least one column to export.
              </p>
            )}
          </fieldset>
        </DrawerBody>

        <DrawerFooter className="items-center gap-2 sm:justify-between">
          <p aria-live="polite" className="text-sm text-gray-500">
            {rowCount.toLocaleString()} {rowCount === 1 ? "payment" : "payments"}
          </p>
          {canDownload ? (
            <Button className="gap-2 py-1.5" asChild>
              <a href={href} onClick={() => setOpen(false)}>
                <Download className="-ml-0.5 size-4 shrink-0" aria-hidden="true" />
                Download CSV
              </a>
            </Button>
          ) : (
            <Button className="gap-2 py-1.5" disabled>
              <Download className="-ml-0.5 size-4 shrink-0" aria-hidden="true" />
              Download CSV
            </Button>
          )}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

function ScopeOption({
  value,
  label,
  count,
  checked,
  onSelect,
}: {
  value: Scope
  label: string
  count: number
  checked: boolean
  onSelect: (scope: Scope) => void
}) {
  return (
    <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
      <input
        type="radio"
        name="scope"
        value={value}
        checked={checked}
        onChange={() => onSelect(value)}
        className="size-4 accent-blue-500"
      />
      {label}
      <span className="text-gray-500">({count.toLocaleString()})</span>
    </label>
  )
}
