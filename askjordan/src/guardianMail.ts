/**
 * Sends the guardian a registration-confirmation link using Resend.
 *
 * This verifies access to an email address for development/testing only.
 * An email click is not, by itself, verifiable parental consent (VPC).
 * Public child registration must remain disabled until VPC is implemented.
 */
export async function sendGuardianEmail(to: string, link: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();

  // Fail explicitly rather than silently printing a secret link to logs.
  if (!apiKey || !from) {
    console.error("Guardian email is not configured: RESEND_API_KEY and RESEND_FROM are required.");
    throw new Error("Guardian email delivery is not configured.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Ask Jordan — confirm a registration request",
      text: [
        "Hello!",
        "",
        "Someone started creating an Ask Jordan student account using this email address.",
        "",
        "If you expected this request, open the link below to review the development demo confirmation:",
        link,
        "",
        "If you did not expect this request, ignore this message.",
        "",
        "This is a development/testing email-confirmation flow, not a verified parental-consent process.",
        "",
        "— Ask Jordan team",
      ].join("\n"),
    }),
  });

  if (!response.ok) {
    // Never log the URL: it contains a sensitive confirmation token.
    console.error(`Resend rejected guardian email: HTTP ${response.status}`);
    throw new Error("Guardian email delivery failed.");
  }
}
