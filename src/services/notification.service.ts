import prisma from "@/lib/db/prisma";
import { Prisma } from "@prisma/client";
import { decryptSecrets } from "@/lib/security/encryption";

export async function createNotification(params: {
  organizationId: string;
  userId?: string | null;
  type: string;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
  isDemo?: boolean;
}) {
  const notif = await prisma.notification.create({
    data: {
      organizationId: params.organizationId,
      userId: params.userId || null,
      type: params.type,
      title: params.title,
      message: params.message,
      link: params.link || null,
      metadataJson: (params.metadata || {}) as Prisma.InputJsonValue,
      isDemo: params.isDemo ?? false,
    },
  });

  // Dispatch to configured external recruiter alert webhooks (Slack / Teams / Telegram) if enabled
  if (!params.isDemo) {
    void dispatchExternalAlertChannels(params.organizationId, params.title, params.message).catch(() => {});
  }

  return notif;
}

async function dispatchExternalAlertChannels(organizationId: string, title: string, message: string) {
  const configs = await prisma.integrationConfig.findMany({
    where: {
      organizationId,
      enabled: true,
      status: "CONNECTED",
      provider: { in: ["SLACK", "TEAMS", "TELEGRAM"] },
    },
  });

  for (const cfg of configs) {
    const c = (cfg.configJson || {}) as Record<string, string>;
    const secrets = decryptSecrets(cfg.encryptedSecrets);

    try {
      if (cfg.provider === "TEAMS" && c.webhookUrl) {
        await fetch(c.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: `**${title}**\n${message}` }),
        });
      } else if (cfg.provider === "SLACK" && (secrets.webhookUrl || secrets.botToken)) {
        if (secrets.webhookUrl) {
          await fetch(secrets.webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: `*${title}*\n${message}` }),
          });
        }
      } else if (cfg.provider === "TELEGRAM" && secrets.botToken && c.chatId) {
        await fetch(`https://api.telegram.org/bot${secrets.botToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: c.chatId, text: `${title}\n${message}` }),
        });
      }
    } catch {
      // Do not fail primary workflow if optional notification webhook fails
    }
  }
}
