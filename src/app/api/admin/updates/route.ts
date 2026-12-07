import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentAdmin } from "@/lib/auth";
import { partnershipUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const updates = await prisma.partnershipUpdate.findMany({
      orderBy: { publishedAt: "desc" },
    });
    return NextResponse.json({ success: true, updates });
  } catch (error) {
    console.error("Admin updates GET error:", error);
    return NextResponse.json(
      { error: "Unable to load updates." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = partnershipUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const update = await prisma.partnershipUpdate.create({
      data: {
        title: parsed.data.title,
        category: parsed.data.category,
        summary: parsed.data.summary,
        content: parsed.data.content,
        isPublished: parsed.data.isPublished,
        publishedAt: new Date(),
      },
    });

    return NextResponse.json({ success: true, update }, { status: 201 });
  } catch (error) {
    console.error("Admin updates POST error:", error);
    return NextResponse.json(
      { error: "Unable to create update." },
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
    if (!body?.id || typeof body.id !== "string") {
      return NextResponse.json(
        { error: "Update id is required." },
        { status: 400 }
      );
    }

    if (typeof body.isPublished === "boolean" && Object.keys(body).length === 2) {
      const update = await prisma.partnershipUpdate.update({
        where: { id: body.id },
        data: { isPublished: body.isPublished },
      });
      return NextResponse.json({ success: true, update });
    }

    const parsed = partnershipUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const update = await prisma.partnershipUpdate.update({
      where: { id: body.id },
      data: {
        title: parsed.data.title,
        category: parsed.data.category,
        summary: parsed.data.summary,
        content: parsed.data.content,
        isPublished: parsed.data.isPublished,
      },
    });

    return NextResponse.json({ success: true, update });
  } catch (error) {
    console.error("Admin updates PATCH error:", error);
    return NextResponse.json(
      { error: "Unable to update post." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let payload: { id?: string } = {};
  try {
    payload = await request.json();
  } catch {
    payload = {};
  }

  if (!payload.id || typeof payload.id !== "string") {
    return NextResponse.json(
      { error: "Update id is required." },
      { status: 400 }
    );
  }

  try {
    await prisma.partnershipUpdate.delete({ where: { id: payload.id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Update not found." }, { status: 404 });
  }
}
