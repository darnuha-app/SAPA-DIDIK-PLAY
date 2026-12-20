import type {UserRole} from '../auth/licenseGrace';
import {canAccessTeacherWorkspace} from '../auth/roleLogic';
import type {PublicStudentPackEntry} from '../cloud/sharedLibraryService';
import {canRoleAccessPack} from '../config/gameCatalogLogic';
import {TIER_SHORT_LABELS, type SubscriptionTier} from '../config/tierLogic';
import {
  PACK_SCHEMA_VERSION,
  type QuestionPackRecord,
} from '../storage/schema';

export interface LockedStagePackInfo {
  id: string;
  title: string;
  minTier: SubscriptionTier;
}

export interface StagePackCatalogResult {
  selectablePacks: QuestionPackRecord[];
  lockedPacksById: Record<string, LockedStagePackInfo>;
  canCreateNewPack: boolean;
  defaultPlayablePackId: string | null;
}

/**
 * Maps an Admin-curated public pack into a QuestionPackRecord shape so any game plugin lobby
 * (Game 01 and 20+ future plugins) can list it cleanly without modifying plugin engine code.
 */
export function publicStudentPackToRecord(
  entry: PublicStudentPackEntry,
  lockedLabelPrefix?: string,
): QuestionPackRecord {
  return {
    id: entry.id,
    title: lockedLabelPrefix
      ? `${lockedLabelPrefix} ${entry.title}`
      : entry.title,
    level: entry.level,
    phase: entry.phase,
    kelas: entry.kelas,
    subject: entry.subject,
    bahasa: entry.bahasa,
    schemaVersion: PACK_SCHEMA_VERSION,
    source: 'library_cached',
    supportedTypes: entry.supportedTypes,
    itemCount: entry.itemCount,
    createdAt: entry.updatedAt,
    updatedAt: entry.updatedAt,
    visibility: entry.visibility,
    authorLabel: entry.authorLabel,
    voiceLabel: entry.voiceLabel,
  };
}

/**
 * Pure role-aware Question Pack selector engine for Game Lobbies:
 * - Siswa / Umum: ONLY bundled starter packs + Admin-curated public packs (`audience_scope = 'public_all'`),
 *   with license-locked packs clearly flagged and `canCreateNewPack = false`.
 * - Guru / Root Admin / Paired IFP: full access to local teacher packs + bundled + public Admin packs,
 *   with `canCreateNewPack = true`.
 * - Guest (unauthenticated): bundled + Admin-curated public packs (license-gated if paid),
 *   with `canCreateNewPack = true` (which routes to AuthModal when clicked).
 */
export function buildStagePackCatalog(params: {
  localPacks: readonly QuestionPackRecord[];
  publicStudentPacks: readonly PublicStudentPackEntry[];
  role: UserRole | null;
  isAuthenticated: boolean;
  isPairedIfpSession: boolean;
  userTier: SubscriptionTier;
  allowLocalTeacherPreview?: boolean;
}): StagePackCatalogResult {
  const {
    localPacks,
    publicStudentPacks,
    role,
    isAuthenticated,
    isPairedIfpSession,
    userTier,
    allowLocalTeacherPreview = false,
  } = params;

  const isPlayerOnlyRole =
    isAuthenticated && !canAccessTeacherWorkspace(role) && !isPairedIfpSession;
  const hasTeacherPackAccess =
    isPairedIfpSession ||
    (isAuthenticated && canAccessTeacherWorkspace(role)) ||
    allowLocalTeacherPreview;

  const canCreateNewPack = !isPlayerOnlyRole;
  const effectiveRole: UserRole | null = isPairedIfpSession
    ? 'teacher'
    : isAuthenticated
      ? role
      : null;

  const selectablePacks: QuestionPackRecord[] = [];
  const lockedPacksById: Record<string, LockedStagePackInfo> = {};
  const seenIds = new Set<string>();

  // 1. Include permitted local packs (bundled always allowed; user_custom & teacher library only for teacher/admin/paired IFP)
  for (const pack of localPacks) {
    if (seenIds.has(pack.id)) continue;

    if (hasTeacherPackAccess) {
      selectablePacks.push(pack);
      seenIds.add(pack.id);
      continue;
    }

    const decision = canRoleAccessPack({
      role: effectiveRole,
      userTier,
      packSource: pack.source === 'library_cached' ? 'library' : pack.source,
      audienceScope: pack.source === 'bundled' ? 'public_all' : 'teacher_only',
      packMinTier: 'free',
    });

    if (decision.visible && decision.unlocked) {
      selectablePacks.push(pack);
      seenIds.add(pack.id);
    }
  }

  // 2. Append Admin-curated public packs (`audience_scope = 'public_all'`)
  for (const entry of publicStudentPacks) {
    if (seenIds.has(entry.id)) continue;

    const decision = canRoleAccessPack({
      role: effectiveRole,
      userTier,
      packSource: 'library',
      audienceScope: entry.audienceScope,
      packMinTier: entry.minTier,
    });

    if (!decision.visible) continue;

    const isUnlocked = decision.unlocked && (hasTeacherPackAccess || entry.unlocked || decision.requiredTier === 'free');
    if (isUnlocked) {
      selectablePacks.push(publicStudentPackToRecord(entry));
    } else {
      const tierTag = `🔒 [${TIER_SHORT_LABELS[decision.requiredTier]}]`;
      selectablePacks.push(publicStudentPackToRecord(entry, tierTag));
      lockedPacksById[entry.id] = {
        id: entry.id,
        title: entry.title,
        minTier: decision.requiredTier,
      };
    }
    seenIds.add(entry.id);
  }

  const firstPlayable = selectablePacks.find((p) => !lockedPacksById[p.id]);

  return {
    selectablePacks,
    lockedPacksById,
    canCreateNewPack,
    defaultPlayablePackId: firstPlayable?.id ?? null,
  };
}
