import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { partnershipConfigSchema } from "@/lib/validation";
import { getOrCreatePartnershipConfig } from "@/lib/partnership-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const config = await getOrCreatePartnershipConfig();
    return NextResponse.json({ success: true, config });
  } catch (error) {
    console.error("Admin config GET error:", error);
    return NextResponse.json(
      { error: "Unable to load partnership config." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = partnershipConfigSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid configuration." },
        { status: 400 }
      );
    }

    const config = await prisma.partnershipConfig.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        ...parsed.data,
      },
      update: parsed.data,
    });

    return NextResponse.json({ success: true, config });
  } catch (error) {
    console.error("Admin config PATCH error:", error);
    return NextResponse.json(
      { error: "Unable to save partnership config." },
      { status: 500 }
    );
  }
}
