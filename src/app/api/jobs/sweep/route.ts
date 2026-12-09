// Called every 15 min by GitHub Actions with a shared secret: retry pending payouts, verify stuck ones.
export async function POST() {
  return new Response("Not implemented", { status: 501 });
}
