import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, "VIEWER");
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim();
  const mode = searchParams.get("mode");
  const flaggedOnly = searchParams.get("flagged") === "true";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 50)));

  const where: Record<string, unknown> = {
    organizationId: auth.user.organizationId,
  };
  if (mode === "demo") where.isDemo = true;
  if (mode === "production") where.isDemo = false;
  if (flaggedOnly) where.identityReviewFlag = true;
  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { candidateId: { contains: search, mode: "insensitive" } },
      { location: { contains: search, mode: "insensitive" } },
    ];
  }

  const [candidates, total] = await Promise.all([
    prisma.candidate.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        applications: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            applicationId: true,
            jobId: true,
            jobTitle: true,
            stage: true,
            matchScore: true,
            processingStatus: true,
            duplicateStatus: true,
            injectionSuspected: true,
            createdAt: true,
          },
        },
        resumes: {
          orderBy: { receivedAt: "desc" },
          take: 1,
          select: { id: true, filename: true, extractionStatus: true },
        },
      },
    }),
    prisma.candidate.count({ where }),
  ]);

  return NextResponse.json({
    candidates,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}
