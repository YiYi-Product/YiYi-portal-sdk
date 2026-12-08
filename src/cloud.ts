import type {
  CloudAccountSession,
  CloudDirectoryEntry,
  CloudPlaybackIssue,
  DriverAuthModeDescriptor,
  DriverConfigField,
  DriverDescriptor,
  DriverFieldGroup,
  DriverFieldOption,
  DriverFieldType,
  DriverPlaybackCapability,
  DriverVerificationStatus,
  MyDriverAccountView,
  MyDriverAccountsView,
  PersonalQrAuthDescriptor,
  PersonalQrAuthKind,
} from "./types.js";

const FORBIDDEN_IDENTITY_FIELDS = ["userId", "ownerUserId", "owner_user_id", "user_id"] as const;

/** Strips any caller-supplied identity fields so server session remains the single source of truth. */
export function stripIdentityFields(body: object): Record<string, unknown> {
  const clone: Record<string, unknown> = { ...(body as Record<string, unknown>) };
  for (const key of FORBIDDEN_IDENTITY_FIELDS) {
    delete clone[key];
  }
  return clone;
}

const DRIVER_AUTH_MODE_OVERRIDES: Readonly<Record<string, readonly string[]>> = {
  ONE_ONE_FIVE: ["OPEN_API", "COOKIE"],
  BAIDU: ["OAUTH"],
  CHINA_TELECOM: ["TOKEN"],
};

const PERSONAL_BINDABLE_AUTH_MODES: readonly string[] = [
  "COOKIE",
  "TOKEN",
  "AUTHORIZATION",
  "QRCODE",
  "QR_CODE",
];

export function personalBindableAuthModesFor(driverId: string): readonly string[] {
  return DRIVER_AUTH_MODE_OVERRIDES[driverId] ?? PERSONAL_BINDABLE_AUTH_MODES;
}

export function personalSelectableAuthModes(
  driver:
    | { driverId: string; authModes: readonly { mode: string; verification: string }[] }
    | null
    | undefined,
): string[] {
  if (!driver) return [];
  const allowed = personalBindableAuthModesFor(driver.driverId);
  return driver.authModes
    .filter((mode) => allowed.includes(mode.mode))
    .filter((mode) => mode.verification !== "UNSUPPORTED")
    .map((mode) => mode.mode);
}

export function resolveFieldOptions(field: {
  options: readonly string[];
  optionLabels?: readonly string[];
}): DriverFieldOption[] {
  const labels = field.optionLabels ?? [];
  const usable = labels.length === field.options.length;
  return field.options.map((value, index) => ({
    value,
    label: usable ? labels[index] || value : value,
  }));
}

export function visibleDriverFieldsInGroup(
  driver: Pick<DriverDescriptor, "fields"> | null | undefined,
  group: DriverFieldGroup,
  authMode?: string,
): DriverConfigField[] {
  if (!driver || !Array.isArray(driver.fields)) return [];
  return driver.fields.filter((field) => {
    if (field.group !== group) return false;
    if (!field.visibleInAuthModes || field.visibleInAuthModes.length === 0) return true;
    if (!authMode) return true;
    return field.visibleInAuthModes.includes(authMode);
  });
}

export interface ResolvedSecretField {
  key: string;
  label: string;
  placeholder: string;
  help: string;
  required: boolean;
  secret: boolean;
  type: DriverFieldType;
  options: string[];
  optionLabels: string[];
}

export function resolveSecretFields(
  driver: DriverDescriptor | null | undefined,
  authMode: string,
  authModeSecretKeys: readonly string[],
): ResolvedSecretField[] {
  if (!driver) return [];
  const described = visibleDriverFieldsInGroup(driver, "AUTH", authMode).filter(
    (field) => authModeSecretKeys.includes(field.key) || field.type === "COMBO",
  );
  const covered = new Set(described.map((f) => f.key));
  const bare: ResolvedSecretField[] = authModeSecretKeys
    .filter((key) => !covered.has(key))
    .map((key) => ({
      key,
      label: key,
      placeholder: "",
      help: "",
      required: true,
      secret: true,
      type: "PASSWORD" as DriverFieldType,
      options: [],
      optionLabels: [],
    }));
  return [
    ...described.map((field) => ({
      key: field.key,
      label: field.label,
      placeholder: field.placeholder,
      help: field.help,
      required:
        field.required ||
        (driver.driverId === "ONE_ONE_FIVE" && authMode === "COOKIE" && field.key === "recyclePassword"),
      secret: field.secret,
      type: field.type,
      options: field.options,
      optionLabels: field.optionLabels ?? [],
    })),
    ...bare,
  ];
}

export const PERSONAL_QR_AUTH_ENDPOINTS: Readonly<
  Record<PersonalQrAuthKind, { start: string; poll: string; cancel: string }>
> = {
  ONE_ONE_FIVE_DEVICE: {
    start: "/api/storage/115/device-auth/start",
    poll: "/api/storage/115/device-auth/poll",
    cancel: "/api/storage/115/device-auth/cancel",
  },
  ONE_ONE_FIVE_COOKIE: {
    start: "/api/storage/115/cookie-auth/start",
    poll: "/api/storage/115/cookie-auth/poll",
    cancel: "/api/storage/115/cookie-auth/cancel",
  },
  ALIYUN_DRIVE_TOKEN: {
    start: "/api/storage/aliyun/qr-auth/start",
    poll: "/api/storage/aliyun/qr-auth/poll",
    cancel: "/api/storage/aliyun/qr-auth/cancel",
  },
  QUARK_COOKIE: {
    start: "/api/storage/quark/qr-auth/start",
    poll: "/api/storage/quark/qr-auth/poll",
    cancel: "/api/storage/quark/qr-auth/cancel",
  },
  BAIDU_OAUTH_DEVICE: {
    start: "/api/storage/baidu/oauth-device/start",
    poll: "/api/storage/baidu/oauth-device/poll",
    cancel: "/api/storage/baidu/oauth-device/cancel",
  },
  CHINA_MOBILE_AUTHORIZATION: {
    start: "/api/storage/chinamobile/qr-auth/start",
    poll: "/api/storage/chinamobile/qr-auth/poll",
    cancel: "/api/storage/chinamobile/qr-auth/cancel",
  },
  CHINA_TELECOM_PC: {
    start: "/api/storage/chinatelecom/qr-auth/start",
    poll: "/api/storage/chinatelecom/qr-auth/poll",
    cancel: "/api/storage/chinatelecom/qr-auth/cancel",
  },
  GUANGYA_TOKEN: {
    start: "/api/storage/guangya/qr-auth/start",
    poll: "/api/storage/guangya/qr-auth/poll",
    cancel: "/api/storage/guangya/qr-auth/cancel",
  },
  PAN123_TOKEN: {
    start: "/api/storage/pan123/qr-auth/start",
    poll: "/api/storage/pan123/qr-auth/poll",
    cancel: "/api/storage/pan123/qr-auth/cancel",
  },
};

const QR_AUTH_DESCRIPTORS: Readonly<Record<string, PersonalQrAuthDescriptor>> = {
  "ONE_ONE_FIVE:COOKIE": {
    kind: "ONE_ONE_FIVE_COOKIE",
    title: "用 115 手机 App 扫码",
    description: "扫码取得 Cookie 后，请填写六位数字的回收站清理密码（115 安全密钥）。",
  },
  "ONE_ONE_FIVE:OPEN_API": {
    kind: "ONE_ONE_FIVE_DEVICE",
    title: "用 115 手机 App 扫码授权",
    description: "走 115 开放平台设备码授权，扫出 accessToken / refreshToken 并自动轮换续期。请先选择或填写应用 ID。",
  },
  "ALIYUN_DRIVE:TOKEN": {
    kind: "ALIYUN_DRIVE_TOKEN",
    title: "用阿里云盘 App 扫码",
    description: "扫码获取阿里云盘网页版 refreshToken，自动填入表单。",
  },
  "QUARK:COOKIE": {
    kind: "QUARK_COOKIE",
    title: "用夸克 App 扫码",
    description: "在夸克 App 内确认登录，完成后继续选择缓存文件夹。",
  },
  "BAIDU:OAUTH": {
    kind: "BAIDU_OAUTH_DEVICE",
    title: "用百度账号扫码授权（自有应用）",
    description: "先填写同一应用的 Client ID / Client Secret，再发起授权取回 Refresh Token。",
  },
  "CHINA_MOBILE:AUTHORIZATION": {
    kind: "CHINA_MOBILE_AUTHORIZATION",
    title: "用中国移动云盘 App 扫码",
    description: "扫码获取移动云盘 Authorization 令牌并自动填入表单。",
  },
  "CHINA_TELECOM:TOKEN": {
    kind: "CHINA_TELECOM_PC",
    title: "用天翼云盘 App 扫码授权 PC 客户端",
    description: "在天翼云盘 App 中确认登录，系统自动保存并续期授权。",
  },
  "GUANGYA:TOKEN": {
    kind: "GUANGYA_TOKEN",
    title: "用光鸭 App 扫码（设备码授权）",
    description: "扫码确认后换回 accessToken / refreshToken；也可使用光鸭短信验证码登录。",
  },
  "PAN123:TOKEN": {
    kind: "PAN123_TOKEN",
    title: "用 123 云盘 App 扫码",
    description: "扫码获取 123 云盘网页登录 Token，请使用 123 云盘 App 而非微信扫码。",
  },
};

export function resolvePersonalQrAuth(
  driverId: string | null | undefined,
  authMode: string | null | undefined,
): PersonalQrAuthDescriptor | null {
  if (!driverId || !authMode) return null;
  return QR_AUTH_DESCRIPTORS[`${driverId}:${authMode}`] ?? null;
}

/** Filters QR/SMS auth output strictly to the secret keys declared by the selected authMode. */
export function pickDeclaredSecrets(
  candidates: Record<string, string | null | undefined>,
  secretFields: readonly string[],
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const key of secretFields) {
    const val = (candidates[key] ?? "").trim();
    if (val) result[key] = val;
  }
  return result;
}

// ── Normalizers (missing values stay null, never collapsed to 0/false/[]) ────

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function pickString(source: Record<string, unknown>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const val = source[key];
    if (typeof val === "string" && val.trim()) return val.trim();
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
  }
  return null;
}

function pickNumber(source: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const key of keys) {
    const val = source[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() && Number.isFinite(Number(val))) return Number(val);
  }
  return null;
}

function pickNonNegativeNumber(source: Record<string, unknown>, keys: readonly string[]): number | null {
  const val = pickNumber(source, keys);
  return val !== null && val >= 0 ? val : null;
}

function pickBoolean(source: Record<string, unknown>, keys: readonly string[]): boolean | null {
  for (const key of keys) {
    const val = source[key];
    if (typeof val === "boolean") return val;
  }
  return null;
}

function pickStringArray(source: Record<string, unknown>, keys: readonly string[]): string[] | null {
  for (const key of keys) {
    const val = source[key];
    if (!Array.isArray(val)) continue;
    return val
      .filter((item): item is string => typeof item === "string" && item.trim() !== "")
      .map((item) => item.trim());
  }
  return null;
}

function unwrapObject(raw: unknown): unknown {
  const rec = asRecord(raw);
  if (!rec) return raw;
  for (const key of ["data", "item", "result"]) {
    const inner = rec[key];
    if (inner != null && typeof inner === "object" && !Array.isArray(inner)) return inner;
  }
  return raw;
}

function extractArray(raw: unknown, keys: readonly string[]): unknown[] | null {
  if (Array.isArray(raw)) return raw;
  const rec = asRecord(raw);
  if (!rec) return null;
  for (const key of keys) {
    if (Array.isArray(rec[key])) return rec[key] as unknown[];
  }
  return null;
}

export function normalizeMyDriverAccount(
  raw: unknown,
  fallbackDriverId = "",
): MyDriverAccountView | null {
  const source = asRecord(unwrapObject(raw));
  if (!source) return null;
  const assetId = pickNumber(source, ["assetId", "assetID", "id"]);
  if (assetId === null) return null;
  const accountName = pickString(source, ["accountName", "externalAccountName", "remark"]);
  const accountMask =
    pickString(source, [
      "accountMasked",
      "accountMask",
      "externalAccountIdMasked",
      "maskedAccount",
      "externalAccountName",
      "accountName",
    ]) ?? "账号名未返回";

  return {
    assetId,
    driverId: pickString(source, ["driverId", "providerCode", "driver"]) ?? fallbackDriverId,
    accountMask,
    accountName: accountName && accountName !== accountMask ? accountName : null,
    status: pickString(source, ["status", "assetStatus"]),
    healthStatus: pickString(source, ["healthStatus", "health"]),
    statusText: pickString(source, ["statusText"]),
    lastCheckResult: pickString(source, ["lastCheckResult"]),
    lastCheckErrorCode: pickString(source, ["lastCheckErrorCode"]),
    lastCheckMessage: pickString(source, ["lastCheckMessage"]),
    isMyDefault: pickBoolean(source, ["isMyDefault", "myDefault", "personalDefault"]),
    shared: pickBoolean(source, ["shared", "isShared"]),
    sharedScope: pickString(source, ["sharedScope", "grantScope", "scope"]),
    allowServerProxy: pickBoolean(source, ["allowServerProxy"]),
    allowBackgroundTransfer: pickBoolean(source, ["allowBackgroundTransfer"]),
    allowCacheCleanup: pickBoolean(source, ["allowCacheCleanup"]),
    cacheBudgetBytes: pickNonNegativeNumber(source, ["cacheBudgetBytes", "cacheBudget"]),
    availableBytes: pickNonNegativeNumber(source, [
      "availableBytes",
      "capacityAvailableBytes",
      "availableSpaceBytes",
    ]),
    usedBytes: pickNonNegativeNumber(source, ["usedBytes", "capacityUsedBytes", "usedSpaceBytes"]),
    capacityTotalBytes: pickNonNegativeNumber(source, [
      "capacityTotalBytes",
      "totalBytes",
      "capacityTotal",
    ]),
    savedFileCount: pickNonNegativeNumber(source, ["savedFileCount", "fileCount"]),
    activeSessions: pickNonNegativeNumber(source, ["activeSessions", "activeSessionCount"]),
    maxConcurrentSessions: pickNonNegativeNumber(source, ["maxConcurrentSessions", "maxConcurrency"]),
    credentialConfigured: pickBoolean(source, ["credentialConfigured", "hasCredential"]),
    credentialExpiresAt: pickString(source, ["credentialExpiresAt"]),
    authMode: pickString(source, ["authMode", "credentialAuthMode"]),
    targetRootId: pickString(source, ["targetRootId", "rootDirId"]),
    targetRootName: pickString(source, ["targetRootName", "targetRootPath", "rootDirPath"]),
    blockedReasons: pickStringArray(source, ["blockedReasons"]),
  };
}

export function normalizeMyDriverAccounts(raw: unknown): MyDriverAccountsView[] | null {
  const list = extractArray(raw, ["items", "rows", "list", "records", "content", "drivers", "groups"]);
  if (list === null) return null;
  const groups: MyDriverAccountsView[] = [];
  for (const item of list) {
    const rec = asRecord(item);
    if (!rec) continue;
    const driverId = pickString(rec, ["driverId", "providerCode", "driver"]);
    if (!driverId) continue;
    const rawAccounts = extractArray(rec.accounts ?? rec.items ?? [], ["items"]) ?? [];
    const accounts: MyDriverAccountView[] = [];
    for (const acc of rawAccounts) {
      const normalized = normalizeMyDriverAccount(acc, driverId);
      if (normalized) accounts.push(normalized);
    }
    groups.push({
      driverId,
      driverName: pickString(rec, ["driverName", "displayName"]) ?? driverId,
      accounts,
      maxAccountsPerUser: pickNonNegativeNumber(rec, ["maxAccountsPerUser", "accountLimit"]),
    });
  }
  return groups;
}

export function normalizeDirectoryEntries(raw: unknown): CloudDirectoryEntry[] | null {
  const list = extractArray(raw, ["entries", "items", "directories", "children", "list"]);
  if (list === null) return null;
  const entries: CloudDirectoryEntry[] = [];
  for (const item of list) {
    const rec = asRecord(item);
    if (!rec) continue;
    const id = pickString(rec, ["id", "fileId", "dirId", "path"]);
    const name = pickString(rec, ["name", "title", "label"]) ?? id;
    if (!id || !name) continue;
    entries.push({
      id,
      name,
      path: pickString(rec, ["path", "fullPath"]) ?? id,
      hasChildren: pickBoolean(rec, ["hasChildren", "hasSubDirs"]),
    });
  }
  return entries;
}

export function normalizeDriverDescriptors(raw: unknown): DriverDescriptor[] {
  const list = extractArray(raw, ["drivers", "items", "list"]) ?? [];
  const FIELD_TYPES: DriverFieldType[] = [
    "TEXT",
    "PASSWORD",
    "TEXTAREA",
    "NUMBER",
    "BOOLEAN",
    "SELECT",
    "COMBO",
  ];
  const result: DriverDescriptor[] = [];
  for (const item of list) {
    const rec = asRecord(item);
    if (!rec) continue;
    const driverId = pickString(rec, ["driverId", "id"]);
    if (!driverId) continue;
    const rawModes = Array.isArray(rec.authModes) ? rec.authModes : [];
    const authModes: DriverAuthModeDescriptor[] = [];
    for (const m of rawModes) {
      const mr = asRecord(m);
      if (!mr) continue;
      const mode = pickString(mr, ["mode"]);
      if (!mode) continue;
      const ver = pickString(mr, ["verification"]) ?? "UNVERIFIED";
      const verification: DriverVerificationStatus =
        ver === "VERIFIED" || ver === "UNVERIFIED" || ver === "UNSUPPORTED" ? ver : "UNVERIFIED";
      authModes.push({
        mode,
        displayName: pickString(mr, ["displayName"]) ?? mode,
        description: pickString(mr, ["description"]) ?? "",
        flows: pickStringArray(mr, ["flows"]) ?? [],
        secretFields: pickStringArray(mr, ["secretFields"]) ?? [],
        verification,
        limitation: pickString(mr, ["limitation"]) ?? "",
      });
    }
    const rawFields = Array.isArray(rec.fields) ? rec.fields : [];
    const fields: DriverConfigField[] = [];
    for (const f of rawFields) {
      const fr = asRecord(f);
      if (!fr) continue;
      const key = pickString(fr, ["key"]);
      if (!key) continue;
      const rawType = (pickString(fr, ["type"]) ?? "TEXT").toUpperCase() as DriverFieldType;
      const rawGroup = (pickString(fr, ["group"]) ?? "AUTH").toUpperCase();
      fields.push({
        key,
        label: pickString(fr, ["label"]) ?? key,
        type: FIELD_TYPES.includes(rawType) ? rawType : "TEXT",
        group: rawGroup === "BASIC" ? "BASIC" : "AUTH",
        required: fr.required === true,
        secret: fr.secret === true,
        placeholder: pickString(fr, ["placeholder"]) ?? "",
        help: pickString(fr, ["help"]) ?? "",
        options: pickStringArray(fr, ["options"]) ?? [],
        optionLabels: pickStringArray(fr, ["optionLabels"]) ?? undefined,
        defaultValue: pickString(fr, ["defaultValue"]) ?? "",
        visibleInAuthModes: pickStringArray(fr, ["visibleInAuthModes"]) ?? undefined,
      });
    }
    const rawCap = pickString(rec, ["playbackCapability"]) ?? "UNVERIFIED";
    const playbackCapability: DriverPlaybackCapability =
      rawCap === "ORIGINAL_REDIRECT" || rawCap === "PROXY_ONLY" || rawCap === "UNVERIFIED"
        ? rawCap
        : "UNVERIFIED";

    result.push({
      driverId,
      displayName: pickString(rec, ["displayName"]) ?? driverId,
      description: pickString(rec, ["description"]) ?? "",
      configVersion: pickNumber(rec, ["configVersion"]) ?? 1,
      capabilities: pickStringArray(rec, ["capabilities"]) ?? [],
      authModes,
      playbackCapability,
      playbackLimitation: pickString(rec, ["playbackLimitation"]) ?? "",
      requiresRootPath: rec.requiresRootPath === true,
      requiresConfig: rec.requiresConfig !== false,
      supportsRealtimeWatch: rec.supportsRealtimeWatch === true,
      syncCredentialsToMediaByDefault: rec.syncCredentialsToMediaByDefault === true,
      fields,
    });
  }
  return result;
}

export function normalizeCloudAccountSessions(raw: unknown): CloudAccountSession[] {
  const list = extractArray(raw, ["items", "sessions", "list", "rows"]) ?? [];
  const result: CloudAccountSession[] = [];
  for (const item of list) {
    const rec = asRecord(item);
    if (!rec) continue;
    const id = pickString(rec, ["sessionId", "id"]) ?? String(result.length);
    result.push({
      sessionId: id,
      mediaTitle: pickString(rec, ["mediaTitle", "title", "itemName"]),
      clientName: pickString(rec, ["clientName", "deviceName"]),
      startedAt: pickString(rec, ["startedAt", "createdAt"]),
      lastSeenAt: pickString(rec, ["lastSeenAt", "updatedAt"]),
      status: pickString(rec, ["status", "state"]),
    });
  }
  return result;
}

export function normalizeCloudPlaybackIssues(raw: unknown): CloudPlaybackIssue[] {
  const list = extractArray(raw, ["items", "issues", "list"]) ?? [];
  const result: CloudPlaybackIssue[] = [];
  for (const item of list) {
    const rec = asRecord(item);
    if (!rec) continue;
    result.push({
      driverId: pickString(rec, ["driverId", "providerCode"]),
      assetId: pickNumber(rec, ["assetId", "accountId"]),
      code: pickString(rec, ["code", "errorCode"]),
      message: pickString(rec, ["message", "reason", "detail"]) ?? "",
      occurredAt: pickString(rec, ["occurredAt", "createdAt", "timestamp"]),
    });
  }
  return result.filter((i) => i.message.length > 0);
}
