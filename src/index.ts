export { connect } from "./connection.ts";
export type {
  ConnectOptions,
  Connection,
  ConnectionWithDrafts,
  ConnectionWithLabels,
  ConnectionWithLinkAdditions,
  RelationshipSections,
} from "./connection.ts";
export { detectPlatform } from "./detect.ts";
export type { PlatformName, RepositoryIdentity } from "./detect.ts";
export { PlatformError, platformErrorReasons } from "./errors.ts";
export type { PlatformErrorOptions, PlatformErrorReason } from "./errors.ts";
export { capabilityFlags } from "./ports.ts";
export type {
  Access,
  AccessWithPages,
  AccessCapabilities,
  Account,
  CheckResult,
  Comment,
  Issue,
  IssueEvent,
  IssueEventKind,
  IssueFilter,
  IssueReference,
  IssueState,
  IssueTracker,
  IssueTrackerWithLabels,
  IssueTrackerWithLinkAdditions,
  IssueTrackerCapabilities,
  Label,
  LabelChange,
  PlatformEvent,
  PullRequest,
  PullRequestState,
  PullRequestWithDraft,
  PullRequests,
  PullRequestsCapabilities,
  PullRequestsWithDrafts,
  Release,
  ReleaseSource,
  ReleaseSourceCapabilities,
  Review,
  ReviewThread,
  SquashMerge,
  SubIssueLinkAddition,
  TransportRequest,
  TransportResponse,
} from "./ports.ts";
export type { CredentialSource } from "./secrets.ts";
