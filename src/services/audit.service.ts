import prisma from "@/lib/db/prisma";
import { Prisma } from "@prisma/client";

export async function recordAudit(params: {
  organizationId: string;
  actorId?: string | null;
  actorName: string;
  actorEmail?: string | null;
  entityType: string;
  entityId: string;
  action: string;
  details?: Record<string, unknown>;
  protectedAttributesUsed?: boolean;
  ipAddress?: string | null;
}) {
  return prisma.auditLog.create({
    data: {
      organizationId: params.organizationId,
      actorId: params.actorId || null,
      actorName: params.actorName,
      actorEmail: params.actorEmail || null,
      entityType: params.entityType,
      entityId: params.entityId,
      action: params.action,
      detailsJson: (params.details || {}) as Prisma.InputJsonValue,
      protectedAttributesUsed: params.protectedAttributesUsed ?? false,
      ipAddress: params.ipAddress || null,
    },
  });
}

export async function recordAnalyticsEvent(params: {
  organizationId: string;
  eventType: string;
  jobId?: string | null;
  applicationId?: string | null;
  metadata?: Record<string, unknown>;
  isDemo?: boolean;
}) {
  return prisma.analyticsEvent.create({
    data: {
      organizationId: params.organizationId,
      eventType: params.eventType,
      jobId: params.jobId || null,
      applicationId: params.applicationId || null,
      metadataJson: (params.metadata || {}) as Prisma.InputJsonValue,
      isDemo: params.isDemo ?? false,
    },
  });
}
