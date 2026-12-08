import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { decryptSecrets, encryptSecrets } from "@/lib/security/encryption";
import { recordAudit } from "@/services/audit.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req, "ADMIN");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.integrationConfig.findFirst({
    where: { organizationId: auth.user.organizationId, OR: [{ id }, { provider: id }] },
  });
  if (!existing) {
    return NextResponse.json({ error: "Integration not found." }, { status: 404 });
  }

  const body = await req.json();
  const prevSecrets = decryptSecrets(existing.encryptedSecrets);
  const nextSecrets: Record<string, string> = { ...prevSecrets };
  if (body.secrets && typeof body.secrets === "object") {
    for (const [k, v] of Object.entries(body.secrets as Record<string, unknown>)) {
      if (typeof v === "string" && v.trim().length > 0) {
        nextSecrets[k] = v.trim();
      }
    }
  }

  const nextEnabled = body.enabled !== undefined ? Boolean(body.enabled) : existing.enabled;
  const nextConfig =
    body.configJson && typeof body.configJson === "object"
      ? { ...(existing.configJson as Record<string, unknown>), ...body.configJson }
      : existing.configJson;

  const updated = await prisma.integrationConfig.update({
    where: { id: existing.id },
    data: {
      enabled: nextEnabled,
      configJson: nextConfig,
      encryptedSecrets: Object.keys(nextSecrets).length > 0 ? encryptSecrets(nextSecrets) : existing.encryptedSecrets,
      status: !nextEnabled
        ? "DISABLED"
        : existing.status === "DISABLED"
          ? "NEEDS_CONFIGURATION"
          : existing.status,
    },
  });

  await recordAudit({
    organizationId: auth.user.organizationId,
    actorId: auth.user.userId,
    actorName: auth.user.name,
    actorEmail: auth.user.email,
    entityType: "INTEGRATION",
    entityId: updated.provider,
    action: "INTEGRATION_UPDATED",
    details: { enabled: updated.enabled, configKeys: Object.keys((nextConfig || {}) as object) },
  });

  return NextResponse.json({
    integration: {
      id: updated.id,
      provider: updated.provider,
      status: updated.status,
      enabled: updated.enabled,
      configJson: updated.configJson,
    },
  });
}
