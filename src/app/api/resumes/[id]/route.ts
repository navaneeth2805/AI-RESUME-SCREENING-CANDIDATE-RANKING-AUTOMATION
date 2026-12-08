import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs/promises";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const download = new URL(req.url).searchParams.get("download") === "true";

  const resume = await prisma.resume.findFirst({
    where: { organizationId: auth.user.organizationId, OR: [{ id }, { resumeId: id }] },
    include: {
      candidate: true,
      applications: true,
    },
  });

  if (!resume) {
    return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  }

  if (download) {
    try {
      const fileBuffer = await fs.readFile(resume.storageRef);
      return new NextResponse(fileBuffer, {
        status: 200,
        headers: {
          "Content-Type": resume.mimeType || "application/octet-stream",
          "Content-Disposition": `attachment; filename="${resume.filename}"`,
        },
      });
    } catch {
      // Fallback for demo resumes without physical disk file
      const fallbackText = resume.rawText || `Resume record: ${resume.filename}`;
      return new NextResponse(fallbackText, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="${resume.filename}.txt"`,
        },
      });
    }
  }

  return NextResponse.json({ resume });
}
