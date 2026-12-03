import { NextResponse } from "next/server";
import { getVisitorStore } from "@/lib/visitor-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let visitor: unknown;

  try {
    const body = await request.json();
    visitor = body?.visitor;
  } catch {
    // A malformed payload is ignored; the visit is still acknowledged.
  }

  const store = getVisitorStore();

  if (
    typeof visitor === "string" &&
    visitor.length > 0 &&
    visitor.length <= 128 &&
    !store.visitors.has(visitor)
  ) {
    store.visitors.add(visitor);
    store.count += 1;
  }

  return new NextResponse(null, {
    status: 204,
    headers: {
      "Cache-Control": "no-store",
      "X-Visitor-Feed": "sse",
    },
  });
}

export async function GET() {
  return NextResponse.json(
    { count: getVisitorStore().count },
    { headers: { "Cache-Control": "no-store" } },
  );
}
