// Access-control policy for stored objects.
// The policy is kept in the object's own S3 metadata (x-amz-meta-acl-policy),
// so every file carries its owner and visibility with it.

export enum ObjectPermission {
  READ = "read",
  WRITE = "write",
}

export interface ObjectAclPolicy {
  owner: string;
  visibility: "public" | "private";
}

export const ACL_POLICY_METADATA_KEY = "acl-policy";

export function parseAclPolicy(
  metadata: Record<string, string> | undefined,
): ObjectAclPolicy | null {
  const raw = metadata?.[ACL_POLICY_METADATA_KEY];
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed?.owner === "string" && (parsed.visibility === "public" || parsed.visibility === "private")) {
      return { owner: parsed.owner, visibility: parsed.visibility };
    }
  } catch {
    // fall through
  }
  return null;
}

export function serializeAclPolicy(policy: ObjectAclPolicy): Record<string, string> {
  return { [ACL_POLICY_METADATA_KEY]: JSON.stringify(policy) };
}

export function canAccessObject({
  userId,
  aclPolicy,
  requestedPermission,
}: {
  userId?: string;
  aclPolicy: ObjectAclPolicy | null;
  requestedPermission: ObjectPermission;
}): boolean {
  // Objects without a policy are never readable: fail closed.
  if (!aclPolicy) return false;

  if (aclPolicy.visibility === "public" && requestedPermission === ObjectPermission.READ) {
    return true;
  }
  return !!userId && aclPolicy.owner === userId;
}
