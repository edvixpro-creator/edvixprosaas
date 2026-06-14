import Stripe from "stripe";
import type { Request, Response } from "express";
import { eq, and } from "drizzle-orm";
import {
  db,
  schoolsTable,
  subscriptionInvoicesTable,
  feeInvoicesTable,
  feePaymentsTable,
} from "@workspace/db";

export interface CheckoutResult {
  url?: string;
  configured: boolean;
  message?: string;
}

export async function createCheckout(opts: {
  amount: number;
  description: string;
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
}): Promise<CheckoutResult> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    return {
      configured: false,
      message:
        "Online payments are not set up yet. Please use a manual payment method or contact your administrator.",
    };
  }
  const stripe = new Stripe(key);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    metadata: opts.metadata ?? {},
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: Math.round(opts.amount * 100),
          product_data: { name: opts.description },
        },
      },
    ],
    success_url: opts.successUrl,
    cancel_url: opts.cancelUrl,
  });
  return { url: session.url ?? undefined, configured: true };
}

async function reconcileSubscription(schoolId: string): Promise<void> {
  const [school] = await db
    .select()
    .from(schoolsTable)
    .where(eq(schoolsTable.id, schoolId));
  if (!school) return;
  const now = new Date();
  const periodStart = now.toISOString().slice(0, 10);
  const periodEndDate = new Date(now);
  periodEndDate.setMonth(periodEndDate.getMonth() + 1);
  const periodEnd = periodEndDate.toISOString().slice(0, 10);
  // Mark any existing unpaid subscription invoice as paid rather than inserting a duplicate
  const [unpaidInvoice] = await db
    .select()
    .from(subscriptionInvoicesTable)
    .where(
      and(
        eq(subscriptionInvoicesTable.schoolId, school.id),
        eq(subscriptionInvoicesTable.status, "unpaid"),
      ),
    )
    .limit(1);
  if (unpaidInvoice) {
    await db
      .update(subscriptionInvoicesTable)
      .set({ status: "paid", method: "stripe", paidAt: now })
      .where(eq(subscriptionInvoicesTable.id, unpaidInvoice.id));
  } else {
    await db.insert(subscriptionInvoicesTable).values({
      schoolId: school.id,
      periodStart,
      periodEnd,
      amount: school.monthlyPrice,
      status: "paid",
      method: "stripe",
      paidAt: now,
    });
  }
  await db
    .update(schoolsTable)
    .set({ subscriptionStatus: "active", currentPeriodEnd: periodEnd })
    .where(eq(schoolsTable.id, school.id));
}

async function reconcileFeeInvoice(
  invoiceId: string,
  reference: string | null,
): Promise<void> {
  const [invoice] = await db
    .select()
    .from(feeInvoicesTable)
    .where(eq(feeInvoicesTable.id, invoiceId));
  if (!invoice) return;
  const due = invoice.amount - invoice.amountPaid;
  if (due <= 0) return;
  // Idempotency guard: skip if this Stripe session was already recorded
  if (reference) {
    const [existing] = await db
      .select()
      .from(feePaymentsTable)
      .where(eq(feePaymentsTable.reference, reference));
    if (existing) return;
  }
  await db.insert(feePaymentsTable).values({
    schoolId: invoice.schoolId,
    invoiceId: invoice.id,
    amount: due,
    method: "stripe",
    reference,
  });
  await db
    .update(feeInvoicesTable)
    .set({ amountPaid: invoice.amount, status: "paid" })
    .where(eq(feeInvoicesTable.id, invoice.id));
}

export async function handleStripeWebhook(
  req: Request,
  res: Response,
): Promise<void> {
  const key = process.env.STRIPE_SECRET_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!key || !webhookSecret) {
    res.status(503).json({ error: "Stripe webhooks are not configured." });
    return;
  }
  const stripe = new Stripe(key);
  const signature = req.headers["stripe-signature"];
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body as Buffer,
      signature as string,
      webhookSecret,
    );
  } catch {
    res.status(400).json({ error: "Invalid webhook signature." });
    return;
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const meta = session.metadata ?? {};
    try {
      if (meta.type === "subscription" && meta.schoolId) {
        await reconcileSubscription(meta.schoolId);
      } else if (meta.type === "fee" && meta.invoiceId) {
        await reconcileFeeInvoice(meta.invoiceId, session.id);
      }
    } catch {
      res.status(500).json({ error: "Failed to reconcile payment." });
      return;
    }
  }

  res.json({ received: true });
}
