export interface GitHubUser {
  login: string;
  avatar_url: string;
  name?: string;
}

export interface GitHubRepoSummary {
  full_name: string;
  name: string;
  owner: string;
  default_branch: string;
  private: boolean;
}

export interface GitHubCommitInfo {
  sha: string;
  message: string;
  date: string;
  author: string;
  url: string;
}

function ghHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

async function ghFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(body.message || `GitHub API error (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function verifyGitHubToken(token: string): Promise<GitHubUser> {
  return ghFetch<GitHubUser>('https://api.github.com/user', {
    headers: ghHeaders(token),
  });
}

export async function fetchUserRepos(token: string): Promise<GitHubRepoSummary[]> {
  const data = await ghFetch<
    Array<{
      full_name: string;
      name: string;
      owner: { login: string };
      default_branch: string;
      private: boolean;
    }>
  >('https://api.github.com/user/repos?per_page=100&sort=updated', {
    headers: ghHeaders(token),
  });
  return data.map((r) => ({
    full_name: r.full_name,
    name: r.name,
    owner: r.owner.login,
    default_branch: r.default_branch,
    private: r.private,
  }));
}

export async function fetchRepoBranches(
  token: string,
  owner: string,
  repo: string
): Promise<string[]> {
  const data = await ghFetch<Array<{ name: string }>>(
    `https://api.github.com/repos/${owner}/${repo}/branches?per_page=50`,
    { headers: ghHeaders(token) }
  );
  return data.map((b) => b.name);
}

export async function fetchRecentCommits(
  token: string,
  owner: string,
  repo: string,
  branch: string
): Promise<GitHubCommitInfo[]> {
  const data = await ghFetch<
    Array<{
      sha: string;
      html_url: string;
      commit: {
        message: string;
        author: { name: string; date: string };
      };
    }>
  >(
    `https://api.github.com/repos/${owner}/${repo}/commits?sha=${encodeURIComponent(
      branch
    )}&per_page=8`,
    { headers: ghHeaders(token) }
  );

  return data.map((c) => ({
    sha: c.sha,
    message: c.commit.message,
    date: c.commit.author.date,
    author: c.commit.author.name,
    url: c.html_url,
  }));
}

export async function commitAndPushFiles(params: {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  files: Record<string, string>;
  message: string;
}): Promise<{ sha: string; url: string }> {
  const { token, owner, repo, branch, files, message } = params;
  if (!token.trim()) {
    throw new Error('GitHub Personal Access Token required to commit & push.');
  }
  const headers = ghHeaders(token);
  const base = `https://api.github.com/repos/${owner}/${repo}`;

  // 1. Get latest ref
  const refData = await ghFetch<{ object: { sha: string } }>(
    `${base}/git/ref/heads/${encodeURIComponent(branch)}`,
    { headers }
  );
  const latestCommitSha = refData.object.sha;

  // 2. Get base commit tree
  const commitData = await ghFetch<{ tree: { sha: string } }>(
    `${base}/git/commits/${latestCommitSha}`,
    { headers }
  );

  // 3. Create blobs for all virtual files
  const treeEntries: Array<{ path: string; mode: string; type: string; sha: string }> = [];
  for (const [rawPath, content] of Object.entries(files)) {
    const cleanPath = rawPath.replace(/^\.?\//, '');
    if (!cleanPath) continue;
    const blob = await ghFetch<{ sha: string }>(`${base}/git/blobs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        content,
        encoding: 'utf-8',
      }),
    });
    treeEntries.push({
      path: cleanPath,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
  }

  // 4. Create new tree layered on base_tree
  const newTree = await ghFetch<{ sha: string }>(`${base}/git/trees`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      base_tree: commitData.tree.sha,
      tree: treeEntries,
    }),
  });

  // 5. Create commit
  const newCommit = await ghFetch<{ sha: string; html_url: string }>(`${base}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message,
      tree: newTree.sha,
      parents: [latestCommitSha],
    }),
  });

  // 6. Update branch ref
  await ghFetch(`${base}/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      sha: newCommit.sha,
      force: false,
    }),
  });

  return {
    sha: newCommit.sha,
    url: newCommit.html_url || `https://github.com/${owner}/${repo}/commit/${newCommit.sha}`,
  };
}

export async function pullFromGitHub(params: {
  token: string;
  owner: string;
  repo: string;
  branch: string;
}): Promise<{ sha: string; files: Record<string, string> }> {
  const { token, owner, repo, branch } = params;
  const headers = ghHeaders(token);
  const base = `https://api.github.com/repos/${owner}/${repo}`;

  const refData = await ghFetch<{ object: { sha: string } }>(
    `${base}/git/ref/heads/${encodeURIComponent(branch)}`,
    { headers }
  );
  const latestSha = refData.object.sha;

  const treeData = await ghFetch<{
    tree: Array<{ path: string; type: string; size?: number; sha: string }>;
  }>(`${base}/git/trees/${latestSha}?recursive=1`, { headers });

  const textExtRegex = /\.(tsx?|jsx?|css|html|json|md|yml|yaml|txt|gradle|xml|java|kt)$/i;
  const files: Record<string, string> = {};

  const targetNodes = treeData.tree.filter(
    (item) =>
      item.type === 'blob' &&
      !item.path.startsWith('node_modules/') &&
      !item.path.startsWith('dist/') &&
      (item.size || 0) < 250000 &&
      textExtRegex.test(item.path)
  );

  for (const node of targetNodes.slice(0, 40)) {
    const blob = await ghFetch<{ content: string; encoding: string }>(
      `${base}/git/blobs/${node.sha}`,
      { headers }
    );
    if (blob.encoding === 'base64') {
      const bin = atob(blob.content.replace(/\n/g, ''));
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      files[node.path] = new TextDecoder().decode(bytes);
    } else {
      files[node.path] = blob.content;
    }
  }

  return { sha: latestSha, files };
}
