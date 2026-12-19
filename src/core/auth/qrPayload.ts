export interface ParsedIFPPairingInput {
  pinCode?: string;
  qrToken?: string;
}

const PIN_6_REGEX = /^\d{6}$/;
const QR_TOKEN_REGEX = /^[a-f0-9]{16,128}$/i;

/**
 * Encodes a safe app-scoped QR payload (no external URLs, no javascript:/data: schemes).
 */
export function encodeIFPQrPayload(qrToken: string, pinCode: string): string {
  return `sapadidik://ifp?v=1&token=${encodeURIComponent(qrToken)}&pin=${encodeURIComponent(pinCode)}`;
}

/**
 * Safely parses either a scanned SapaDidik QR payload OR a manually typed 6-digit PIN.
 * Rejects malformed inputs and unexpected URI schemes.
 */
export function parseIFPQrOrPinInput(raw: string): ParsedIFPPairingInput | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  // Direct 6-digit PIN (tolerates spaces or dashes like "123 456" or "123-456")
  const digitsOnly = trimmed.replace(/[\s-]/g, '');
  if (PIN_6_REGEX.test(digitsOnly)) {
    return {pinCode: digitsOnly};
  }

  // Scanned SapaDidik QR URI
  if (trimmed.toLowerCase().startsWith('sapadidik://ifp')) {
    try {
      const normalized = trimmed.replace(/^sapadidik:\/\//i, 'https://sapadidik.local/');
      const parsed = new URL(normalized);
      const token = parsed.searchParams.get('token')?.trim() ?? '';
      const pin = parsed.searchParams.get('pin')?.trim() ?? '';

      const validToken = QR_TOKEN_REGEX.test(token) ? token : undefined;
      const validPin = PIN_6_REGEX.test(pin) ? pin : undefined;

      if (validToken || validPin) {
        return {qrToken: validToken, pinCode: validPin};
      }
    } catch {
      return null;
    }
  }

  return null;
}
