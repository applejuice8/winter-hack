/**
 * The team's server, which holds the shared AI key (see docs/SHARED_KEY.md). It is used when the
 * user has no key of their own. Empty means there is no server. The address is public, the key is not.
 */
export const HOSTED_URL: string = import.meta.env.VITE_HOSTED_AI_URL ?? "https://permissionlens-ai.vercel.app/api/ai";
