/**
 * Wokwi project with the pre-built two-LED circuit (LED on pin 2, LED2 on pin 4).
 * Set EXAM_SMART_HOME_WOKWI_URL in Amplify; only wokwi.com project links are accepted.
 */
export function getSmartHomeWokwiUrl(): string | null {
  const raw = process.env.EXAM_SMART_HOME_WOKWI_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.hostname !== 'wokwi.com') return null;
    if (!url.pathname.startsWith('/projects/')) return null;
    return url.toString();
  } catch {
    return null;
  }
}
