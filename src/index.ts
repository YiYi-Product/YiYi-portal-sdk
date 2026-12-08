export {
  buildAppleTvModuleUrl,
  buildSafeImportUrl,
  createPortalClient,
  parseDeepLink,
  type PortalClient,
  type PortalClientOptions,
  type SafeImportUrlParams,
} from "./client.js";

export {
  parseErrorResponse,
  parseRetryAfterHeader,
  YiYiApiError,
  type YiYiApiErrorInit,
} from "./errors.js";

export {
  createLocalStorageAdapter,
  createMemoryStorageAdapter,
  createSessionStorageAdapter,
  type WebStorageAdapterOptions,
} from "./storage.js";

export {
  normalizeCloudAccountSessions,
  normalizeCloudPlaybackIssues,
  normalizeDirectoryEntries,
  normalizeDriverDescriptors,
  normalizeMyDriverAccount,
  normalizeMyDriverAccounts,
  PERSONAL_QR_AUTH_ENDPOINTS,
  personalBindableAuthModesFor,
  personalSelectableAuthModes,
  pickDeclaredSecrets,
  resolveFieldOptions,
  resolvePersonalQrAuth,
  resolveSecretFields,
  stripIdentityFields,
  visibleDriverFieldsInGroup,
  type ResolvedSecretField,
} from "./cloud.js";

export {
  createWebPlayerClient,
  getAudioStreams,
  getSubtitleStreams,
  isMixedContentUrl,
  pickBestMediaSource,
  secondsToTicks,
  TICKS_PER_SECOND,
  ticksToSeconds,
  WEB_PLAYER_HEADER_NAME,
  WebPlayerClient,
  type CreateWebPlayerClientOptions,
} from "./player.js";

export type * from "./types.js";
