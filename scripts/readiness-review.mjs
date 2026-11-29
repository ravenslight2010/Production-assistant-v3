// Never accept an environment boolean as proof of independent review.
export async function hasIndependentReview(context, { env = process.env, fetchImpl = fetch } = {}) {
  if (!env.GITHUB_TOKEN || env.GITHUB_ACTIONS !== "true") return false;
  const root = `https://api.github.com/repos/${context.repository}`;
  async function get(route) {
    const r = await fetchImpl(root + route, {
      headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(30000), redirect: "error",
    });
    if (!r.ok) throw new Error("review-unavailable");
    return r.json();
  }
  try {
    const pulls = await get(`/commits/${context.commit}/pulls?per_page=100`);
    if (!Array.isArray(pulls) || pulls.length === 100) return false;
    const relevant = pulls.filter((p) => p.base?.ref === "main"
      && (p.merge_commit_sha === context.commit || p.head?.sha === context.commit
        || p.merge_commit_sha === context.merge)
      && p.head?.repo?.full_name === context.repository);
    if (relevant.length !== 1) return false;
    const pr = relevant[0];
    const reviews = await get(`/pulls/${pr.number}/reviews?per_page=100`);
    if (!Array.isArray(reviews) || reviews.length === 100) return false;
    const latest = new Map();
    for (const r of reviews) if (r.state !== "COMMENTED") latest.set(r.user?.login, r);
    for (const r of latest.values()) {
      if (r.state !== "APPROVED" || r.commit_id !== pr.head.sha || r.user?.type !== "User"
        || r.user.login === pr.user?.login || !/^[a-zA-Z0-9-]+$/u.test(r.user.login)) continue;
      const permission = await get(`/collaborators/${encodeURIComponent(r.user.login)}/permission`);
      if (["admin", "maintain", "write"].includes(permission.permission)) return true;
    }
  } catch { /* unavailable or ambiguous review is not approval */ }
  return false;
}
