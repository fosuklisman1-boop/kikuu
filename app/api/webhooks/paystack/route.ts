import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { validateWebhookSignature } from '@/lib/paystack'
import { creditShopEarnings } from '@/lib/wallet-ledger'
import { notifyOrderPaid } from '@/lib/notifications'
import { PAID_UPDATE, FAILED_UPDATE } from '@/lib/order-status'

export async function POST(req: NextRequest) {
  const signature = req.headers.get('x-paystack-signature') ?? ''
  const body = await req.text()

  if (!validateWebhookSignature(body, signature)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  const event = JSON.parse(body)
  const admin = createAdminClient()

  if (event.event === 'charge.success') {
    const reference = event.data.reference as string
    console.log('[webhook] charge.success reference:', reference)

    const { data: order, error: orderErr } = await admin
      .from('orders')
      .select('id, status, total, items, shop_id')
      .eq('paystack_reference', reference)
      .maybeSingle()

    if (orderErr) {
      console.error('[webhook] order lookup error:', orderErr.message)
      return NextResponse.json({ received: true })
    }

    if (!order) {
      console.warn('[webhook] no order found for reference:', reference)
      return NextResponse.json({ received: true })
    }

    console.log('[webhook] found order:', order.id, 'status:', order.status)

    const expectedPesewas = Math.round(order.total * 100)
    if (event.data.amount < expectedPesewas) {
      console.warn('[webhook] amount mismatch for order', order.id, '- expected', expectedPesewas, 'got', event.data.amount)
      await admin.from('orders').update(FAILED_UPDATE).eq('id', order.id).eq('status', 'pending')
      await admin.from('order_events').insert({
        order_id: order.id,
        event: 'Payment Mismatch',
        description: `Expected GHS ${(expectedPesewas / 100).toFixed(2)} but received GHS ${(event.data.amount / 100).toFixed(2)} (webhook). Order cancelled.`,
      })
      return NextResponse.json({ received: true })
    }

    // Atomic guard: only update if status is still 'pending'.
    // If the verify callback already ran, this matches 0 rows and we skip
    // stock decrement — preventing a double-decrement race condition.
    const { data: updated } = await admin
      .from('orders')
      .update({
        ...PAID_UPDATE,
        payment_method: event.data.channel,
        payment_reference: reference,
      })
      .eq('id', order.id)
      .eq('status', 'pending')
      .select('id')

    if (!updated || updated.length === 0) {
      return NextResponse.json({ received: true }) // another handler already processed it
    }

    await admin.from('order_events').insert({
      order_id: order.id,
      event: 'Payment Confirmed',
      description: `Payment received via ${event.data.channel} (webhook).`,
    })

    // Decrement stock so inventory stays accurate even if the user closes
    // their browser before the callback URL loads. Pre-order items use the
    // same stock_qty cap as regular items (see decrement_stock).
    const items = order.items as { product_id: string; quantity: number; is_preorder: boolean }[]
    for (const item of items) {
      await admin.rpc('decrement_stock', {
        p_product_id: item.product_id,
        p_qty: item.quantity,
      })
    }

    await creditShopEarnings(order.id)
    await notifyOrderPaid(order.id)
  }

  return NextResponse.json({ received: true })
}
