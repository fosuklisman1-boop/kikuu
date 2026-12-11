import { formatGHS } from '@/lib/utils'
import { productTopup } from '@/lib/below-min'

// Min/max order limits and the single-vs-bulk price explanation. Shown on the
// product page for any product (available or pre-order) that has them set.
export function hasBulkInfo(product: { min_order_qty?: number | null; max_order_qty?: number | null }) {
  return !!(product.min_order_qty || product.max_order_qty)
}

export default function BulkInfo({
  product,
  displayPrice,
  tone = 'orange',
}: {
  product: Parameters<typeof productTopup>[0] & { min_order_qty?: number | null; max_order_qty?: number | null }
  displayPrice: number
  tone?: 'orange' | 'gray'
}) {
  const p = product as { min_order_qty?: number | null; max_order_qty?: number | null }
  const topup = productTopup(product)
  const soft = tone === 'orange' ? 'text-orange-500' : 'text-gray-500'
  const strong = tone === 'orange' ? 'text-orange-700' : 'text-gray-700'

  return (
    <>
      {(p.min_order_qty || p.max_order_qty) && (
        <p className={`text-xs ${soft} mt-0.5`}>
          {p.min_order_qty && `Minimum order: ${p.min_order_qty}`}
          {p.min_order_qty && p.max_order_qty && ' · '}
          {p.max_order_qty && `Maximum order: ${p.max_order_qty}`}
        </p>
      )}
      {!!p.min_order_qty && p.min_order_qty > 1 && topup > 0 && (
        <p className={`text-xs ${strong} font-medium mt-1`}>
          Single purchase (any quantity): {formatGHS(displayPrice + topup)}/unit, which includes a {formatGHS(topup)} top-up.
          {' '}Bulk purchase ({p.min_order_qty}+ units): {formatGHS(displayPrice)}/unit.
        </p>
      )}
    </>
  )
}
