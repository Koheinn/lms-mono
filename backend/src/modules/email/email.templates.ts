export function buildVerificationEmail(input: {
  name: string;
  actionUrl: string;
  expiresMinutes: number;
}): { subject: string; text: string; html: string } {
  const subject = 'Verify your LMS email address';
  const text = [
    `Hi ${input.name},`,
    '',
    'Confirm your email address for LMS by opening this link:',
    input.actionUrl,
    '',
    `This link expires in ${input.expiresMinutes} minutes and can be used once.`,
    'If you did not create an account, you can ignore this message.',
  ].join('\n');

  const html = `
    <p>Hi ${escapeHtml(input.name)},</p>
    <p>Confirm your email address for LMS:</p>
    <p><a href="${escapeHtml(input.actionUrl)}">Verify email</a></p>
    <p>This link expires in ${input.expiresMinutes} minutes and can be used once.</p>
    <p>If you did not create an account, you can ignore this message.</p>
  `.trim();

  return { subject, text, html };
}

export function buildPasswordResetEmail(input: {
  name: string;
  actionUrl: string;
  expiresMinutes: number;
}): { subject: string; text: string; html: string } {
  const subject = 'Reset your LMS password';
  const text = [
    `Hi ${input.name},`,
    '',
    'Reset your LMS password using this link:',
    input.actionUrl,
    '',
    `This link expires in ${input.expiresMinutes} minutes and can be used once.`,
    'If you did not request a reset, you can ignore this message.',
  ].join('\n');

  const html = `
    <p>Hi ${escapeHtml(input.name)},</p>
    <p>Reset your LMS password:</p>
    <p><a href="${escapeHtml(input.actionUrl)}">Reset password</a></p>
    <p>This link expires in ${input.expiresMinutes} minutes and can be used once.</p>
    <p>If you did not request a reset, you can ignore this message.</p>
  `.trim();

  return { subject, text, html };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
