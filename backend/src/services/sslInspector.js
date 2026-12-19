import tls from "node:tls";

/**
 * Inspect TLS certificate expiry for an HTTPS URL.
 * Returns null gracefully for HTTP URLs or when TLS inspection fails/times out.
 * @param {string} targetUrl
 * @returns {Promise<{expiresAt: Date, daysRemaining: number, issuer: string}|null>}
 */
export async function inspectSslCertificate(targetUrl) {
  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;

  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  const port = parsed.port ? Number(parsed.port) : 443;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    try {
      const socket = tls.connect(
        {
          host,
          port,
          servername: host,
          rejectUnauthorized: false,
          timeout: 4000,
        },
        () => {
          try {
            const cert = socket.getPeerCertificate();
            socket.end();
            if (!cert || !cert.valid_to) {
              return finish(null);
            }
            const expiresAt = new Date(cert.valid_to);
            if (Number.isNaN(expiresAt.getTime())) {
              return finish(null);
            }
            const daysRemaining = Math.ceil((expiresAt.getTime() - Date.now()) / 86400000);
            const issuer = cert.issuer?.O || cert.issuer?.CN || "Unknown CA";
            return finish({ expiresAt, daysRemaining, issuer });
          } catch {
            socket.destroy();
            return finish(null);
          }
        },
      );

      socket.on("timeout", () => {
        socket.destroy();
        finish(null);
      });
      socket.on("error", () => {
        socket.destroy();
        finish(null);
      });
    } catch {
      finish(null);
    }
  });
}
