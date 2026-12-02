import { createAdminClient } from '@/lib/supabase/admin'
import { sendSms } from '@/lib/sms'
import { formatGHS } from '@/lib/utils'
import type { DeliveryStatus } from '@/lib/order-status'

// All helpers swallow errors: a failed SMS must never affect payment, stock or
// wallet logic. Callers may `await` them safely.

export async function notifyOrderPaid(orderId: string): Promise<void> {
  try {
    const admin = createAdminClient()
    const { data: o } = await admin
      .from('orders')
      .select('order_number, buyer_phone, total')
      .eq('id', orderId)
      .single()
    if (!o) return
    await sendSms(
      o.buyer_phone,
      `Payment of ${formatGHS(Number(o.total))} received for order ${o.order_number}. Thank you for shopping with us!`,
      `paid-${orderId}`,
    )
  } catch (e) {
    console.error('[notify] order paid failed', e)
  }
}

const DELIVERY_TEXT: Partial<Record<DeliveryStatus, string>> = {
  shipped: 'has been shipped and is on its way',
  delivered: 'has been delivered. Enjoy!',
}

export async function notifyDeliveryUpdate(orderId: string, status: DeliveryStatus): Promise<void> {
  const text = DELIVERY_TEXT[status]
  if (!text) return
  try {
    const admin = createAdminClient()
    const { data: o } = await admin.from('orders').select('order_number, buyer_phone').eq('id', orderId).single()
    if (!o) return
    await sendSms(o.buyer_phone, `Your order ${o.order_number} ${text}`, `${status}-${orderId}`)
  } catch (e) {
    console.error('[notify] delivery update failed', e)
  }
}

export async function notifySellerCommission(shopId: string, orderNumber: string, amount: number, orderId: string): Promise<void> {
  try {
    const admin = createAdminClient()
    const { data: shop } = await admin.from('shops').select('momo_number').eq('id', shopId).single()
    await sendSms(
      shop?.momo_number,
      `You earned ${formatGHS(amount)} commission from order ${orderNumber}. It has been added to your wallet.`,
      `commission-${orderId}`,
    )
  } catch (e) {
    console.error('[notify] seller commission failed', e)
  }
}
