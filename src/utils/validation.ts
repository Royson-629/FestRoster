import type { FestEvent, RosterAssignment, RosterClashWarning, TeacherApplication } from '../types/api';
import { checkTimeOverlap } from './datetime';

export const ALLOWED_BROCHURE_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

export function isSupportedBrochureFile(file: File): boolean {
  if (ALLOWED_BROCHURE_MIME_TYPES.has(file.type.toLowerCase())) {
    return true;
  }
  const lowerName = file.name.toLowerCase();
  return lowerName.endsWith('.pdf') || lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.png');
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isValidPhoneNumber(countryCode: string, phoneNumber: string): boolean {
  const codeDigits = countryCode.replace(/\D/g, '');
  const numberDigits = phoneNumber.replace(/\D/g, '');
  return codeDigits.length >= 1 && codeDigits.length <= 4 && numberDigits.length >= 7 && numberDigits.length <= 15;
}

export function formatWhatsAppDigits(countryCode: string, phoneNumber: string): string | null {
  if (!isValidPhoneNumber(countryCode, phoneNumber)) return null;
  const codeDigits = countryCode.replace(/\D/g, '');
  const numberDigits = phoneNumber.replace(/\D/g, '');
  return `${codeDigits}${numberDigits}`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Computes schedule clash warnings for selected students across assigned events.
 * Does NOT guess when an event's start/end time is missing or marked unclear.
 */
export function computeRosterClashWarnings(
  assignments: RosterAssignment[],
  events: FestEvent[],
  applications: TeacherApplication[],
): RosterClashWarning[] {
  const eventMap = new Map(events.map((e) => [e.id, e]));
  const appMap = new Map(applications.map((a) => [a.id, a]));
  const byStudent = new Map<string, FestEvent[]>();

  for (const item of assignments) {
    const ev = eventMap.get(item.eventId);
    if (!ev) continue;
    const list = byStudent.get(item.applicationId) ?? [];
    list.push(ev);
    byStudent.set(item.applicationId, list);
  }

  const warnings: RosterClashWarning[] = [];

  for (const [applicationId, studentEvents] of byStudent.entries()) {
    if (studentEvents.length < 2) continue;
    const student = appMap.get(applicationId);
    const studentName = student?.fullName ?? 'Selected Student';

    for (let i = 0; i < studentEvents.length; i += 1) {
      for (let j = i + 1; j < studentEvents.length; j += 1) {
        const evA = studentEvents[i];
        const evB = studentEvents[j];
        const hasUnclearTiming =
          evA.unclearFields.includes('startTime') ||
          evA.unclearFields.includes('endTime') ||
          evB.unclearFields.includes('startTime') ||
          evB.unclearFields.includes('endTime');

        const { overlaps, uncertain } = checkTimeOverlap(
          evA.startTime,
          evA.endTime,
          evB.startTime,
          evB.endTime,
        );

        if (overlaps) {
          warnings.push({
            applicationId,
            studentName,
            eventAId: evA.id,
            eventAName: evA.name,
            eventBId: evB.id,
            eventBName: evB.name,
            reason: `Confirmed timings overlap between "${evA.name}" and "${evB.name}".`,
          });
        } else if (uncertain || hasUnclearTiming) {
          warnings.push({
            applicationId,
            studentName,
            eventAId: evA.id,
            eventAName: evA.name,
            eventBId: evB.id,
            eventBName: evB.name,
            reason: `Timing is unclear for "${evA.name}" or "${evB.name}" — verify schedule manually before finalizing.`,
          });
        }
      }
    }
  }

  return warnings;
}
