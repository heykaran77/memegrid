import { isSameOrigin } from "@/lib/guard";
import { prune } from "@/lib/usage";

// GET previews what would be removed; POST removes it now.
export async function GET() {
  return Response.json(await prune(true));
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return Response.json({ error: "forbidden" }, { status: 403 });
  return Response.json(await prune(false));
}
