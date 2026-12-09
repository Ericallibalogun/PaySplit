// Paystack webhooks: charge.success, dedicatedaccount.assign.*, transfer.success|failed|reversed. Verify x-paystack-signature.
export async function POST() {
  return new Response("Not implemented", { status: 501 });
}
