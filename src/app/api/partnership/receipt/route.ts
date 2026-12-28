import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeManageToken } from "@/lib/partnership-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  const token = normalizeManageToken(searchParams.get("token"));

  if (!id || !token) {
    return NextResponse.json(
      { error: "Receipt id and token are required." },
      { status: 400 }
    );
  }

  const contribution = await prisma.contribution.findUnique({
    where: { id },
    include: {
      partner: {
        select: { manageToken: true },
      },
      receipt: true,
    },
  });

  if (
    !contribution ||
    contribution.partner.manageToken !== token ||
    !contribution.receipt
  ) {
    return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
  }

  return new NextResponse(Buffer.from(contribution.receipt.data), {
    status: 200,
    headers: {
      "Content-Type": contribution.receipt.mimeType,
      "Content-Disposition": `inline; filename="${contribution.receipt.fileName}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=300",
    },
  });
}
