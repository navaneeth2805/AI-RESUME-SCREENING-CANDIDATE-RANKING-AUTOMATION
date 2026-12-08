import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/rbac";
import { decryptSecrets } from "@/lib/security/encryption";
import { testAnthropicConnection } from "@/lib/ai/claude";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, "ADMIN");
  if (!auth.ok) return auth.response;

  const { provider } = await req.json();
  const integration = await prisma.integrationConfig.findFirst({
    where: { organizationId: auth.user.organizationId, provider },
  });

  if (!integration) {
    return NextResponse.json({ error: "Integration not found." }, { status: 404 });
  }

  const cfg = (integration.configJson || {}) as Record<string, string>;
  const secrets = decryptSecrets(integration.encryptedSecrets);

  try {
    if (provider === "ANTHROPIC") {
      const apiKey = secrets.apiKey || process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        await prisma.integrationConfig.update({
          where: { id: integration.id },
          data: { status: "NEEDS_CONFIGURATION", lastTestedAt: new Date(), lastError: "API key not configured." },
        });
        return NextResponse.json({ ok: false, status: "NEEDS_CONFIGURATION", error: "Anthropic API key not configured." });
      }
      const res = await testAnthropicConnection(apiKey, cfg.model);
      await prisma.integrationConfig.update({
        where: { id: integration.id },
        data: { status: "CONNECTED", enabled: true, lastTestedAt: new Date(), lastError: null },
      });
      return NextResponse.json({ ok: true, status: "CONNECTED", details: res });
    }

    if (provider === "N8N") {
      const baseUrl = (cfg.baseUrl || process.env.N8N_BASE_URL || "").replace(/\/+$/, "");
      const apiKey = secrets.apiKey || process.env.N8N_WEBHOOK_API_KEY;
      if (!baseUrl || !apiKey) {
        await prisma.integrationConfig.update({
          where: { id: integration.id },
          data: { status: "NEEDS_CONFIGURATION", lastTestedAt: new Date(), lastError: "n8n Base URL or Webhook API Key missing." },
        });
        return NextResponse.json({ ok: false, status: "NEEDS_CONFIGURATION", error: "n8n Base URL or Webhook API Key missing." });
      }
      const res = await fetch(`${baseUrl}/healthz`, { method: "GET" }).catch(() => null);
      if (res && res.ok) {
        await prisma.integrationConfig.update({
          where: { id: integration.id },
          data: { status: "CONNECTED", enabled: true, lastTestedAt: new Date(), lastError: null },
        });
        return NextResponse.json({ ok: true, status: "CONNECTED" });
      }
      await prisma.integrationConfig.update({
        where: { id: integration.id },
        data: { status: "ERROR", lastTestedAt: new Date(), lastError: "Could not reach n8n /healthz endpoint." },
      });
      return NextResponse.json({ ok: false, status: "ERROR", error: "Could not reach n8n instance." });
    }

    if (["TEAMS", "SLACK", "TELEGRAM"].includes(provider)) {
      const targetUrl =
        provider === "TEAMS"
          ? cfg.webhookUrl
          : provider === "SLACK"
            ? secrets.webhookUrl
            : secrets.botToken && cfg.chatId
              ? `https://api.telegram.org/bot${secrets.botToken}/getMe`
              : "";

      if (!targetUrl) {
        await prisma.integrationConfig.update({
          where: { id: integration.id },
          data: { status: "NEEDS_CONFIGURATION", lastTestedAt: new Date(), lastError: "Webhook URL or token not configured." },
        });
        return NextResponse.json({ ok: false, status: "NEEDS_CONFIGURATION", error: "Missing webhook/token configuration." });
      }

      if (provider === "TELEGRAM") {
        const res = await fetch(targetUrl);
        if (res.ok) {
          await prisma.integrationConfig.update({
            where: { id: integration.id },
            data: { status: "CONNECTED", lastTestedAt: new Date(), lastError: null },
          });
          return NextResponse.json({ ok: true, status: "CONNECTED" });
        }
      }

      return NextResponse.json({
        ok: false,
        status: integration.status,
        error: "Credential saved; live test requires active outbound webhook delivery.",
      });
    }

    if (integration.status === "NOT_IMPLEMENTED") {
      return NextResponse.json({
        ok: false,
        status: "NOT_IMPLEMENTED",
        error: "WF08 uses a generic HTTP adapter for external ATS/connectors; no native node is bundled.",
      });
    }

    return NextResponse.json({
      ok: false,
      status: "NEEDS_CONFIGURATION",
      error: "OAuth2 credential must be configured in your n8n / environment setup before testing.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await prisma.integrationConfig.update({
      where: { id: integration.id },
      data: { status: "ERROR", lastTestedAt: new Date(), lastError: message },
    });
    return NextResponse.json({ ok: false, status: "ERROR", error: message });
  }
}
