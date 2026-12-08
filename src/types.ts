export type TokenScope = "PORTAL" | "CONSOLE" | "PLAYBACK";

export type PortalMode = "OFFICIAL_DEFAULT" | "EXTERNAL_HEADLESS" | "HOSTED_BUNDLE";

export type AdminLoginPolicy = "BLOCK_ADMIN" | "DOWNGRADE_TO_PORTAL";

export type PasswordResetMethod = "email" | "telegram";

export interface LicenseStatus {
  valid: boolean;
  state: string;
  code: string | null;
  message: string | null;
}

export interface BrandingConfig {
  systemName: string;
  logoUrl: string | null;
  webPlayerEnabled: boolean;
}

export interface PortalBootstrapRegistration {
  enabled: boolean;
  emailEnabled: boolean;
  requireCode: boolean;
  full: boolean;
}

export interface RegistrationStatusResponse {
  registrationEnabled: boolean;
  emailRegistrationEnabled: boolean;
  requireCode: boolean;
  registrationFull: boolean;
}

export interface PortalBootstrap {
  contractVersion: string;
  setup: {
    initialized: boolean;
  };
  license: LicenseStatus;
  branding: BrandingConfig;
  auth: {
    password: boolean;
    google: {
      enabled: boolean;
      clientId: string;
    };
    telegram: {
      enabled: boolean;
      botUsername: string;
      botUrl: string;
    };
    registration: PortalBootstrapRegistration;
    passwordReset: {
      methods: PasswordResetMethod[];
    };
    adminLoginPolicy: AdminLoginPolicy;
  };
  portal: {
    mode: PortalMode;
    externalPortalUrl: string;
    registerUrlTemplate: string;
  };
}

export interface PortalUser {
  id: number;
  username: string;
  avatarUrl: string | null;
  enabled: boolean;
  isAdmin: boolean;
  expiresAt: string | null;
  tokenScope: TokenScope;
  allowedMenuKeys: string[];
  webPlayerEnabled: boolean;
  deviceId: string | null;
}

export interface AuthenticatedSession {
  accessToken: string;
  user: PortalUser;
}

export interface ApprovalSession {
  approvalId: string;
  approvalSecret: string;
  expiresAt: string;
  message?: string;
}

export interface MfaChallenge {
  mfaRequired: "TOTP" | "RECOVERY";
  mfaTicket: string;
  message?: string;
}

export type LoginResult =
  | ({ status: "authenticated" } & AuthenticatedSession)
  | ({ status: "pending_approval" } & ApprovalSession)
  | ({ status: "mfa_required" } & MfaChallenge);

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "REVOKED";

export interface ApprovalStatusResponse {
  status: ApprovalStatus;
  expiresAt: string;
  promoted: boolean;
}

export interface WaitForApprovalOptions {
  intervalMs?: number;
  signal?: AbortSignal;
  onStatus?: (status: ApprovalStatusResponse) => void;
}

export interface GoogleLoginInput {
  credential: string;
  registrationCode?: string;
  scope?: "PORTAL" | "CONSOLE";
}

export interface TelegramWidgetPayload {
  id: string | number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: string | number;
  hash: string;
  scope?: "PORTAL" | "CONSOLE";
}

export interface TrendingPosterItem {
  title: string;
  mediaType: "MOVIE" | "TV";
  posterUrl: string;
  voteAverage: number | null;
  releaseYear: number | null;
}

export interface UserPortalProfile {
  id: number;
  username: string;
  avatarUrl: string | null;
  enabled: boolean;
  expiresAt: string | null;
  lastLoginAt: string | null;
  lastActivityAt: string | null;
  createdAt: string;
  hasPassword: boolean;
  hasEmail: boolean;
  hasTelegram: boolean;
  warnDaysBefore: number;
  graceDaysAfter: number;
  expired: boolean;
  inGracePeriod: boolean;
  webPlayerEnabled: boolean;
  isAdmin: boolean;
  cloudPlaybackModes?: Record<string, string>;
  cloudPlaybackPolicy?: Record<string, string>;
}

export interface UserSessionInfo {
  id: number;
  username: string;
  avatarUrl: string | null;
  isAdmin: boolean;
  allowedMenuKeys: string[];
  webPlayerEnabled: boolean;
  nodeAccessMode: "ALL" | "ALLOW_LIST" | "NONE";
  allowedNodeIds: string[];
  tokenScope?: TokenScope;
  hasConsoleAccess?: boolean;
}

export interface PortalOverview {
  profile: UserPortalProfile;
  trafficQuota: TrafficQuotaStatus | null;
  checkin: CheckinCalendarResponse | null;
  invitationSettings: InvitationSettingsResponse | null;
  appleTvAvailable: boolean;
  serverCount: number;
}

export interface MySessionRow {
  id: number;
  clientName: string | null;
  deviceName: string | null;
  deviceId: string | null;
  remoteEndPoint: string | null;
  streaming: boolean;
  createdAt: string | null;
  lastActivityAt: string | null;
  aliveSeconds: number;
  current: boolean;
}

export interface SecurityState {
  tg2faState: "INHERIT" | "USER_ON" | "FORCED_ON" | "FORCED_OFF";
  telegramAvailable: boolean;
  effectiveTg2fa: boolean;
  siteMode: "OFF" | "OPTIONAL" | "REQUIRED";
  telegramBound: boolean;
  canToggle: boolean;
  reason?: string;
  exemptUntil?: string | null;
  mfaEnabled?: boolean;
  passwordState?: string;
}

export interface PendingSecurityActionResponse {
  pending: boolean;
  expiresInSeconds: number;
  message: string;
}

export interface PlayAgentServer {
  id: string | null;
  kind: "NODE" | "MANUAL" | null;
  name: string;
  url: string;
  status: string | null;
  remark: string | null;
}

export interface EmbyClientConfig {
  servers: PlayAgentServer[];
  username: string;
  playbackBlockCode: "USER_TRAFFIC_QUOTA_EXCEEDED" | null;
  playbackResetAt: string | null;
  webPlayerProof: string | null;
}

export interface ImportAppEntry {
  id: number | string;
  name: string;
  importUrlTemplate: string | null;
}

export interface ImportAppList {
  mode: "WHITELIST" | "BLACKLIST";
  enabled: boolean;
  apps: ImportAppEntry[];
}

export interface ServerLatencyResult {
  reachable: boolean;
  latencyMs: number | null;
}

export interface CheckinDayEntry {
  date: string;
  reward: number;
  balanceAfter: number;
  checkedInAt?: string | null;
}

export interface CheckinCalendarResponse {
  enabled: boolean;
  year: number;
  month: number;
  balance: number;
  checkedInToday: boolean;
  todayReward: number | null;
  rewardMin: number;
  rewardMax: number;
  days: CheckinDayEntry[];
}

export interface CheckinCaptchaResponse {
  question: string;
  token: string;
  expiresAt: string;
}

export interface CheckinResponse {
  checkedIn: boolean;
  reward: number;
  balance: number;
  date: string;
}

export interface RedeemRenewalCodeResponse {
  userId: number;
  extendedByDays: number;
  newExpiresAt: string;
}

export interface RenewalBenefitsResponse {
  cumulativeRenewEnabled: boolean;
  cumulativeRenewThresholdSeconds?: number;
  cumulativeRenewExtendDays?: number;
  accumulatedSeconds?: number;
  pointsAutoRenewEnabled?: boolean;
  pointsRenewEnabled: boolean;
  pointsRenewCost?: number;
  pointsRenewDays?: number;
  balance: number;
}

export interface PointsExchangeResponse {
  expiresAt: string;
  pointsCost: number;
  durationDays: number;
  balance: number;
}

export interface TrafficQuotaStatus {
  enabled: boolean;
  periodType: string | null;
  limitBytes: number | null;
  usedBytes: number;
  remainingBytes: number;
  usagePercent: number;
  periodStart: string | null;
  resetAt: string | null;
  exhausted: boolean;
  expiresAt: string | null;
  expired: boolean;
}

export interface TrafficRouteUsage {
  routeType: "NODE" | "MANUAL" | "UNKNOWN";
  routeKey: string;
  nodeId?: string;
  bytesSent: number;
}

export interface RouteQuotaQuery {
  scopeType: "NODE" | "MANUAL";
  scopeKey: string;
}

export interface WatchHistoryItem {
  id: number;
  userId?: number;
  mediaType: string;
  mediaTitle: string;
  mediaSubTitle: string | null;
  seriesName: string | null;
  posterUrl: string | null;
  source: string | null;
  tmdbId: number | null;
  imdbId: string | null;
  progressSeconds: number | null;
  durationSeconds: number | null;
  isCompleted: boolean | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  watchedAt: string;
}

export interface ActivityLogPage {
  total: number;
  page: number;
  size: number;
  items: Record<string, unknown>[];
}

export interface ActivityLogSummary {
  userId: number;
  from: string | null;
  to: string | null;
  totalWatchedMs: number;
  activeWatchedMs: number;
  activePlaybacks: Record<string, unknown>[];
}

export interface FavoriteEntry {
  itemId: string;
  title: string | null;
  posterUrl: string | null;
  tmdbId: number | null;
  mediaType: string | null;
  releaseDate: string | null;
  playable: boolean;
}

export interface FavoritesResult {
  items: FavoriteEntry[];
  limit: number | null;
  truncated: boolean;
}

export interface InvitationSettingsResponse {
  enabled: boolean;
  codeExpiresInDays: number;
  accountDurationDays: number;
}

export interface InvitationQuotaBucket {
  remainingQuota: number;
  expiresAt: string | null;
}

export interface AvailableInvitationCode {
  id: number;
  code: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface RecentInviteEntry {
  userId: number;
  username: string;
  createdAt: string;
}

export interface MyInvitationInfoResponse {
  remainingQuota: number;
  quotaExpiresAt: string | null;
  quotaBuckets: InvitationQuotaBucket[];
  generatedCodeCount: number;
  successfulInviteCount: number;
  availableCodes: AvailableInvitationCode[];
  recentInvites: RecentInviteEntry[];
}

export interface InvitationTreeNode {
  treeRootUserId?: number;
  treeRootUsername?: string;
  userId: number;
  username: string;
  avatarUrl: string | null;
  enabled: boolean;
  expiresAt: string | null;
  inviterUserId: number | null;
  inviterUsername: string | null;
  depth: number;
  invitedAt: string | null;
}

export interface CreateInvitationCodeResponse {
  id: number;
  code: string;
  registerPath: string;
}

export interface UserMediaLibraryPreference {
  mediaLibraryId: number;
  mediaLibraryName: string;
  hidden: boolean;
  sortOrder: number | null;
}

export interface AppleTvLine {
  id: string;
  name: string;
  base: string;
}

export interface AppleTvInstallation {
  installationId: number;
  label: string;
  boundAt: string | null;
  lastSeenAt: string | null;
}

export interface AppleTvModuleResponse {
  installationId: number;
  token: string;
  label: string;
  base: string;
}

export type AppleTvModuleFormat = "sgmodule" | "plugin" | "srmodule" | "stoverride";

// ── Subscriptions & Torrent Uploads ─────────────────────────────────────────

export interface SubscriptionSearchLibraryStatus {
  presence: "IN_LIBRARY" | "PARTIAL_IN_LIBRARY" | "NOT_IN_LIBRARY" | string;
  playableForViewer: boolean;
  existingSeasonCount: number;
  existingEpisodeCount: number;
  qualityBadge: string | null;
  fuzzyMatchedTitle: string | null;
  activeSubscriptionState: "NONE" | "MINE_ACTIVE" | "OTHERS_ACTIVE" | string;
  activeSubscriptionId: number | null;
  activeVoterCount: number;
}

export interface SubscriptionCatalogSearchItem {
  mediaType: "MOVIE" | "TV";
  tmdbId: number;
  title: string;
  originalTitle: string | null;
  releaseYear: number | null;
  releaseDate: string | null;
  overview: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage: number | null;
  libraryStatus: SubscriptionSearchLibraryStatus;
}

export interface SubscriptionCatalogSearchResponse {
  tmdbEnabled: boolean;
  query: string;
  items: SubscriptionCatalogSearchItem[];
}

export interface SubscriptionSeasonDiff {
  seasonNumber: number;
  seasonName: string;
  airDate: string | null;
  totalEpisodes: number;
  airedEpisodes: number;
  unairedEpisodes: number;
  existingEpisodeCount: number;
  existingEpisodes: number[];
  missingAiredEpisodes: number[];
  completeness: "COMPLETE" | "UP_TO_DATE_AIRING" | "PARTIAL" | "MISSING" | "UNAIRED" | string;
  qualityBadge: string | null;
  matchedLibraries: string[];
  activeSubscriptionState: "NONE" | "MINE_ACTIVE" | "OTHERS_ACTIVE" | string;
  activeSubscriptionId: number | null;
  activeSubscriptionStatus: string | null;
  activeVoterCount: number;
}

export interface SubscriptionEpisodeItem {
  episodeNumber: number;
  name: string;
  airDate: string | null;
  runtime: number | null;
  aired: boolean;
  inLibrary: boolean;
  qualityBadge: string | null;
  matchedLibraries: string[];
}

export interface SubscriptionSeasonEpisodesResponse {
  tmdbId: number;
  seasonNumber: number;
  seasonName: string;
  totalEpisodes: number;
  airedEpisodes: number;
  existingEpisodeCount: number;
  episodes: SubscriptionEpisodeItem[];
}

export interface SubscriptionLibraryCheckResponse {
  mediaType: "MOVIE" | "TV";
  tmdbId: number;
  imdbId: string | null;
  title: string;
  originalTitle: string | null;
  releaseYear: number | null;
  overview: string | null;
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage: number | null;
  overallCompleteness: "COMPLETE" | "UP_TO_DATE_AIRING" | "PARTIAL" | "MISSING" | string;
  playableForViewer: boolean;
  qualityBadge: string | null;
  fuzzyMatchedTitle: string | null;
  matchedLibraries: string[];
  seasons: SubscriptionSeasonDiff[];
  activeSubscriptionState: string;
  activeSubscriptionId: number | null;
  activeSubscriptionStatus: string | null;
  activeVoterCount: number;
  suggestedAction: string;
  summaryText: string;
}

export interface SubscriptionLibrarySnapshot {
  completeness: string;
  existingEpisodes: number;
  airedEpisodes: number | null;
  totalEpisodes: number | null;
  missingAiredEpisodes: number[];
  qualityBadge: string | null;
  matchedLibraries: string[];
  suggestedAction: string;
  summaryText: string;
}

export interface SubscriptionVoterInfo {
  userId: number;
  username: string;
  userNote: string | null;
  createdAt: string;
}

export interface SubscriptionItem {
  id: number;
  mediaType: "MOVIE" | "TV";
  tmdbId: number;
  imdbId: string | null;
  seasonNumber: number;
  title: string;
  originalTitle: string | null;
  releaseYear: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string | null;
  voteAverage: number | null;
  requestIntent: "MISSING" | "WASH" | string;
  status: string;
  creatorUserId: number;
  creatorUsername: string;
  voterCount: number;
  joinedByMe: boolean;
  myNote: string | null;
  tmdbTotalEpisodes: number | null;
  tmdbAiredEpisodes: number | null;
  libraryExistingEpisodes: number;
  mpConnectionId: string | null;
  mpConnectionName: string | null;
  mpSubscribeId: number | null;
  mpState: string | null;
  mpLackEpisodes: number | null;
  mpBestVersion: boolean;
  targetResolution?: string | null;
  targetQuality?: string | null;
  targetEffect?: string | null;
  targetInclude?: string | null;
  targetExclude?: string | null;
  targetFilterGroups?: string[];
  mpLastError: string | null;
  mpSyncedAt: string | null;
  reviewedByUsername: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  libraryCheck: SubscriptionLibrarySnapshot | null;
  voters: SubscriptionVoterInfo[];
}

export interface TorrentFilePreviewItem {
  path: string;
  size: number;
  video: boolean;
  season: number | null;
  episode: number | null;
}

export interface TorrentEpisodeLibraryMatch {
  torrentEpisodes: number[];
  alreadyInLibraryEpisodes: number[];
  newMissingEpisodes: number[];
  allTargetInLibrary: boolean;
}

export interface TorrentDuplicateHint {
  existingId: number;
  status: string;
  title: string;
  uploaderUsername: string;
  createdAt: string;
}

export interface TorrentParseResponse {
  infoHash: string;
  torrentFileName: string;
  torrentName: string;
  totalSizeBytes: number;
  fileCount: number;
  videoFileCount: number;
  isPrivate: boolean;
  trackerHosts: string[];
  qualityBadge: string | null;
  files: TorrentFilePreviewItem[];
  likelyMediaType: "MOVIE" | "TV";
  detectedTitle: string;
  detectedYear: number | null;
  detectedSeason: number | null;
  detectedEpisodes: number[];
  wholeSeasonHint: boolean;
  tmdbEnabled: boolean;
  autoMatchedItem: SubscriptionCatalogSearchItem | null;
  candidates: SubscriptionCatalogSearchItem[];
  libraryCheck: SubscriptionLibraryCheckResponse | null;
  episodeMatch: TorrentEpisodeLibraryMatch | null;
  duplicateSubmission: TorrentDuplicateHint | null;
  warnings: string[];
}

export interface TorrentSubmissionItem {
  id: number;
  infoHash: string;
  torrentFileName: string;
  torrentName: string;
  totalSizeBytes: number;
  fileCount: number;
  videoFileCount: number;
  isPrivate: boolean;
  trackerHosts: string[];
  qualityBadge: string | null;
  files: TorrentFilePreviewItem[];
  detectedEpisodes: number[];
  hasStoredPayload: boolean;
  mediaType: "MOVIE" | "TV";
  tmdbId: number;
  imdbId: string | null;
  seasonNumber: number;
  targetEpisodes: number[];
  wholeSeason: boolean;
  title: string;
  originalTitle: string | null;
  releaseYear: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string | null;
  voteAverage: number | null;
  requestIntent: "MISSING" | "WASH" | string;
  status: string;
  linkedSubscriptionId: number | null;
  uploaderUserId: number;
  uploaderUsername: string;
  userNote: string | null;
  mpConnectionId: string | null;
  mpConnectionName: string | null;
  mpDownloadHash: string | null;
  mpDownloader: string | null;
  mpDownloadState: string | null;
  mpDownloadProgress: number | null;
  mpLastError: string | null;
  mpDispatchedAt: string | null;
  mpSyncedAt: string | null;
  reviewedByUsername: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  libraryCheck: SubscriptionLibrarySnapshot | null;
  episodeMatch: TorrentEpisodeLibraryMatch | null;
}

export interface PortalSubscriptionOverview {
  portalEnabled: boolean;
  allowWashRequest: boolean;
  maxActivePerUser: number;
  myActiveCount: number;
  maxDailyPerUser: number;
  myTodayCount: number;
  mySubscriptions: SubscriptionItem[];
  communityActive: SubscriptionItem[];
  allowTorrentUpload?: boolean;
  maxDailyTorrentUploads?: number;
  myTodayTorrentCount?: number;
  maxTorrentSizeMb?: number;
  myTorrents?: TorrentSubmissionItem[];
}

export interface SubmitSubscriptionInput {
  mediaType: "MOVIE" | "TV";
  tmdbId: number;
  seasons?: number[];
  requestIntent?: "MISSING" | "WASH";
  note?: string;
  targetResolution?: string;
  targetQuality?: string;
  targetEffect?: string;
  targetInclude?: string;
}

export interface SubmitSubscriptionResult {
  items: SubscriptionItem[];
  createdCount: number;
  joinedCount: number;
  message: string;
}

export interface SubmitTorrentInput {
  file: File;
  mediaType: "MOVIE" | "TV";
  tmdbId: number;
  seasonNumber?: number;
  episodes?: number[];
  wholeSeason?: boolean;
  requestIntent?: "MISSING" | "WASH";
  note?: string;
}

// ── Personal Cloud Pool & Storage Drivers ───────────────────────────────────

export type DriverPlaybackCapability = "ORIGINAL_REDIRECT" | "PROXY_ONLY" | "UNVERIFIED";
export type DriverVerificationStatus = "VERIFIED" | "UNVERIFIED" | "UNSUPPORTED";
export type DriverFieldType = "TEXT" | "PASSWORD" | "TEXTAREA" | "NUMBER" | "BOOLEAN" | "SELECT" | "COMBO";
export type DriverFieldGroup = "BASIC" | "AUTH";

export interface DriverConfigField {
  key: string;
  label: string;
  type: DriverFieldType;
  group: DriverFieldGroup;
  required: boolean;
  secret: boolean;
  placeholder: string;
  help: string;
  options: string[];
  optionLabels?: string[];
  defaultValue: string;
  visibleInAuthModes?: string[];
}

export interface DriverFieldOption {
  value: string;
  label: string;
}

export interface DriverAuthModeDescriptor {
  mode: string;
  displayName: string;
  description: string;
  flows: string[];
  secretFields: string[];
  verification: DriverVerificationStatus;
  limitation: string;
}

export interface DriverDescriptor {
  driverId: string;
  displayName: string;
  description: string;
  configVersion: number;
  capabilities: string[];
  authModes: DriverAuthModeDescriptor[];
  playbackCapability: DriverPlaybackCapability;
  playbackLimitation: string;
  requiresRootPath: boolean;
  requiresConfig: boolean;
  supportsRealtimeWatch: boolean;
  syncCredentialsToMediaByDefault: boolean;
  fields: DriverConfigField[];
}

export type PersonalQrAuthKind =
  | "ONE_ONE_FIVE_DEVICE"
  | "ONE_ONE_FIVE_COOKIE"
  | "ALIYUN_DRIVE_TOKEN"
  | "QUARK_COOKIE"
  | "BAIDU_OAUTH_DEVICE"
  | "CHINA_MOBILE_AUTHORIZATION"
  | "CHINA_TELECOM_PC"
  | "GUANGYA_TOKEN"
  | "PAN123_TOKEN";

export interface PersonalQrAuthDescriptor {
  kind: PersonalQrAuthKind;
  title: string;
  description: string;
}

export interface CloudQrAuthStartResponse {
  sessionId: string;
  status: string;
  qrContent?: string;
  qrcodeUrl?: string;
  qrImageUrl?: string;
  userCode?: string;
  verificationUrl?: string;
  expiresAt?: string;
  pollIntervalMs?: number;
  [key: string]: unknown;
}

export interface CloudQrAuthPollResponse {
  status: "waiting" | "scanned" | "confirmed" | "expired" | "failed" | string;
  message?: string;
  credentials?: Record<string, string> | null;
  accountLabel?: string;
  driveId?: string;
  driveType?: string;
  [key: string]: unknown;
}

export interface GuangyaSmsSendResponse {
  sessionId: string;
  status: string;
  maskedPhone?: string;
  expiresAt?: string;
  maxAttempts?: number;
}

export interface GuangyaSmsVerifyResponse {
  status: "waiting" | "confirmed" | string;
  message?: string;
  credentials?: { accessToken?: string; refreshToken?: string } | null;
  accountId?: string;
}

export interface MyDriverAccountView {
  assetId: number;
  driverId: string;
  accountMask: string;
  accountName: string | null;
  status: string | null;
  healthStatus: string | null;
  statusText: string | null;
  lastCheckResult: string | null;
  lastCheckErrorCode: string | null;
  lastCheckMessage: string | null;
  isMyDefault: boolean | null;
  shared: boolean | null;
  sharedScope: string | null;
  allowServerProxy: boolean | null;
  allowBackgroundTransfer: boolean | null;
  allowCacheCleanup: boolean | null;
  cacheBudgetBytes: number | null;
  availableBytes: number | null;
  usedBytes: number | null;
  capacityTotalBytes: number | null;
  savedFileCount: number | null;
  activeSessions: number | null;
  maxConcurrentSessions: number | null;
  credentialConfigured: boolean | null;
  credentialExpiresAt: string | null;
  authMode: string | null;
  targetRootId: string | null;
  targetRootName: string | null;
  blockedReasons: string[] | null;
}

export interface MyDriverAccountsView {
  driverId: string;
  driverName: string;
  accounts: MyDriverAccountView[];
  maxAccountsPerUser: number | null;
}

export interface CreateMyCloudAccountInput {
  authMode: string;
  secrets: Record<string, string>;
  targetRootId?: string;
  targetRootPath?: string;
  externalAccountName?: string;
  asDefault?: boolean;
}

export interface UpdateMyCloudAccountInput {
  maxConcurrentSessions?: number;
  mode?: "keep" | "replace";
  secrets?: Record<string, string>;
  targetRootId?: string;
  targetRootPath?: string;
  authMode?: string;
}

export interface CloudDirectoryEntry {
  id: string;
  name: string;
  path: string;
  hasChildren: boolean | null;
}

export interface CloudAccountSession {
  sessionId: string;
  mediaTitle: string | null;
  clientName: string | null;
  startedAt: string | null;
  lastSeenAt: string | null;
  status: string | null;
}

export interface CloudPlaybackIssue {
  driverId: string | null;
  assetId: number | null;
  code: string | null;
  message: string;
  occurredAt: string | null;
}

// ── Native Web Player (Emby / Play Agent Protocol) ──────────────────────────

export interface EmbyPerson {
  Id?: string;
  Name?: string;
  Type?: string;
  Role?: string;
  PrimaryImageTag?: string;
}

export interface EmbyMediaStream {
  Index?: number;
  Type?: string;
  Codec?: string;
  Language?: string;
  DisplayTitle?: string;
  Title?: string;
  IsDefault?: boolean;
  IsForced?: boolean;
  IsExternal?: boolean;
  SupportsExternalStream?: boolean;
  DeliveryUrl?: string;
  DeliveryMethod?: string;
  Width?: number;
  Height?: number;
  BitRate?: number;
  Channels?: number;
  VideoRange?: string;
  VideoRangeType?: string;
  ColorTransfer?: string;
  Profile?: string;
}

export interface EmbyMediaSource {
  Id?: string;
  Name?: string;
  Container?: string;
  Path?: string;
  DirectStreamUrl?: string;
  RunTimeTicks?: number;
  Size?: number;
  Bitrate?: number;
  MediaStreams?: EmbyMediaStream[];
}

export interface EmbyItem {
  Id: string;
  Name?: string;
  OriginalTitle?: string;
  Type?: string;
  Overview?: string;
  ProductionYear?: number;
  RunTimeTicks?: number;
  CommunityRating?: number;
  OfficialRating?: string;
  ChildCount?: number;
  RecursiveItemCount?: number;
  PremiereDate?: string;
  DateCreated?: string;
  ParentId?: string;
  SeriesName?: string;
  SeriesId?: string;
  SeasonName?: string;
  SeasonNumber?: number;
  IndexNumber?: number;
  ParentIndexNumber?: number;
  ImageTags?: Record<string, string>;
  BackdropImageTags?: string[];
  ParentBackdropImageTags?: string[];
  ParentBackdropItemId?: string;
  SeriesPrimaryImageTag?: string;
  ParentThumbImageTag?: string;
  LogoImageTag?: string;
  UserData?: {
    PlaybackPositionTicks?: number;
    PlayedPercentage?: number;
    UnplayedItemCount?: number;
    Played?: boolean;
    IsFavorite?: boolean;
    LastPlayedDate?: string;
  };
  MediaSources?: EmbyMediaSource[];
  MediaStreams?: EmbyMediaStream[];
  Genres?: string[];
  Taglines?: string[];
  Studios?: Array<{ Name?: string }>;
  ProviderIds?: Record<string, string>;
  People?: EmbyPerson[];
}

export interface EmbyItemList {
  Items: EmbyItem[];
  TotalRecordCount?: number;
}

export interface EmbyView {
  Id: string;
  Name: string;
  CollectionType?: string;
  ImageTags?: Record<string, string>;
  BackdropImageTags?: string[];
}

export interface PlaybackInfo {
  MediaSources?: EmbyMediaSource[];
  PlaySessionId?: string;
}

export interface PlaybackReport {
  ItemId: string;
  PositionTicks: number;
  RunTimeTicks?: number;
  IsPaused?: boolean;
  PlaySessionId?: string;
  MediaSourceId?: string;
}

export type EmbySortBy = "DateCreated" | "PremiereDate" | "CommunityRating" | "SortName" | "Random";
export type EmbySortOrder = "Descending" | "Ascending";
export type EmbyFilterKey = "IsFavorite" | "IsUnplayed" | "IsPlayed";

export interface QueryItemsOptions {
  parentId?: string;
  startIndex?: number;
  limit?: number;
  sortBy?: EmbySortBy;
  sortOrder?: EmbySortOrder;
  filters?: EmbyFilterKey[];
  genres?: string[];
  personIds?: string[];
  includeItemTypes?: Array<"Movie" | "Series">;
  searchTerm?: string;
  signal?: AbortSignal;
}

export interface DeepLinkParams {
  inviteCode: string | null;
  tgBindToken: string | null;
}

export interface TokenStorage {
  getToken(): string | null;
  setToken(token: string | null): void;
  getUser(): PortalUser | null;
  setUser(user: PortalUser | null): void;
  clear(): void;
}
