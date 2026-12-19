import { setTimeout as sleep } from 'node:timers/promises';

const API = 'https://api.github.com';
const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
const DAY = 86_400_000;
const date = (ms) => new Date(ms).toISOString().slice(0, 10);
const compare = (a, b) => a.localeCompare(b, 'en');

function nextLink(response, relation) {
  return (response.headers.get('link') || '').match(new RegExp(`<([^>]+)>; rel="${relation}"`))?.[1];
}

async function request(url, { token, query, variables, emptyRepository } = {}) {
  if (new URL(url).origin !== API) throw new Error('Unexpected GitHub API origin');
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'commit-grid-profile' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (query) headers['Content-Type'] = 'application/json';
  else headers['X-GitHub-Api-Version'] = '2022-11-28';

  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await fetch(url, {
        method: query ? 'POST' : 'GET', headers, redirect: 'error',
        signal: AbortSignal.timeout(15_000),
        body: query ? JSON.stringify({ query, variables }) : undefined,
      });
    } catch {
      if (attempt === 2) throw new Error(`Network request failed for ${new URL(url).pathname}`);
      await sleep(1000 * 2 ** attempt);
      continue;
    }
    if (response.ok) return { response, value: await response.json() };
    if (emptyRepository && response.status === 409) return { response, value: [] };

    const retryAfter = response.headers.get('retry-after');
    const limited = response.status === 429 || (response.status === 403
      && (retryAfter || response.headers.get('x-ratelimit-remaining') === '0'));
    const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000 - Date.now();
    const wait = retryAfter ? (/^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now())
      : (limited ? (reset > 0 ? reset + 1000 : 60_000) : 1000 * 2 ** attempt);
    await response.body?.cancel();
    if (attempt < 2 && (limited || response.status >= 500) && wait <= 30_000) {
      await sleep(Math.max(1000, wait));
      continue;
    }
    throw new Error(`GitHub HTTP ${response.status} for ${new URL(url).pathname}${limited ? ' (rate limit; retry after GitHub resets it)' : ''}`);
  }
}

const counts = (value) => Number.isInteger(value) && value >= 0;
const repoOrder = (a, b) => compare(b.pushed_at || '', a.pushed_at || '') || compare(a.full_name, b.full_name);
const profileRepo = (repo, username) => repo.full_name.toLowerCase() === `${username}/${username}`.toLowerCase();

function repository(rest) {
  return {
    full_name: rest.full_name, name: rest.name, html_url: rest.html_url,
    description: rest.description, language: rest.language, fork: rest.fork,
    stargazers_count: rest.stargazers_count, pushed_at: rest.pushed_at,
  };
}

function calendar(collection, yearly, now) {
  if (!collection?.contributionCalendar) return null;
  const today = date(now);
  const { weeks } = collection.contributionCalendar;
  const days = weeks.flatMap((week) => week.contributionDays).filter((day) => day.date <= today)
    .map((day) => ({
      date: day.date, count: day.contributionCount, level: LEVELS.indexOf(day.contributionLevel),
    })).sort((a, b) => compare(a.date, b.date));
  if (!days.length || days.some((day) => !counts(day.count) || day.level < 0)) return null;
  return {
    days,
    commitContributions: counts(collection.totalCommitContributions) ? collection.totalCommitContributions : null,
    years: yearly.filter(([, total]) => counts(total)),
  };
}

async function graphData(username, created, token) {
  if (!token) throw new Error('GitHub GraphQL requires an authenticated token');
  const now = Date.now(), year = Number(date(now).slice(0, 4));
  const years = Array.from({ length: 5 }, (_, i) => year - 4 + i)
    .filter((y) => y >= Number(created.slice(0, 4)));
  const annualFields = years.map((y) => {
    const start = `${y}-01-01T00:00:00Z`;
    const end = y === year ? new Date(now).toISOString() : `${y}-12-31T23:59:59Z`;
    return `y${y}: contributionsCollection(from: "${start}", to: "${end}") {
      contributionCalendar { totalContributions }
    }`;
  }).join('\n');
  const query = `query Profile($login: String!) {
    user(login: $login) {
      pinnedItems(first: 6, types: [REPOSITORY]) {
        nodes { ... on Repository { nameWithOwner visibility } }
      }
      contributionsCollection {
        totalCommitContributions
        contributionCalendar {
          weeks { contributionDays { date contributionCount contributionLevel } }
        }
      }
      ${annualFields}
    }
  }`;
  const { value } = await request(`${API}/graphql`, { token, query, variables: { login: username } });
  const user = value.data?.user;
  if (!user) throw new Error('GitHub GraphQL did not return the profile');
  if (value.errors?.length) console.warn('GitHub GraphQL returned partial results. Available fields will be used.');
  return {
    calendar: calendar(user.contributionsCollection,
      years.map((y) => [String(y), user[`y${y}`]?.contributionCalendar?.totalContributions]), now),
    pins: user.pinnedItems?.nodes?.filter((repo) => repo?.visibility === 'PUBLIC').map((repo) => repo.nameWithOwner) ?? null,
  };
}

export async function fetchProfile(username, previous, { token, graphToken } = {}) {
  const { value: account } = await request(`${API}/users/${username}`, { token });
  if (account.login?.toLowerCase() !== username.toLowerCase()
    || !['public_repos', 'followers', 'following'].every((key) => counts(account[key]))) {
    throw new Error('GitHub REST returned an unexpected profile');
  }
  const user = Object.fromEntries(['login', 'name', 'location', 'created_at', 'public_repos', 'followers', 'following']
    .map((key) => [key, account[key]]));

  const repos = [];
  for (let url = `${API}/users/${username}/repos?per_page=100&type=owner&sort=full_name`; url;) {
    const { response, value } = await request(url, { token });
    repos.push(...value.filter((r) => r.visibility === 'public').map(repository));
    url = nextLink(response, 'next');
  }
  repos.sort((a, b) => compare(a.full_name, b.full_name));
  // Keep the automation's own pushes from changing the next snapshot.
  const self = repos.find((repo) => profileRepo(repo, username));
  if (self) self.pushed_at = null;

  const graph = await graphData(username, user.created_at, graphToken || token).catch((error) => {
    console.warn(`${error.message}. Using the saved calendar when available and selecting featured projects from REST.`);
    return null;
  });
  const owned = repos.filter((repo) => !repo.fork && !profileRepo(repo, username));
  const ranked = [...owned].sort((a, b) => b.stargazers_count - a.stargazers_count || repoOrder(a, b));
  const catalog = new Map(repos.map((repo) => [repo.full_name.toLowerCase(), repo]));
  const pinned = [];
  for (const name of graph?.pins || []) {
    let repo = catalog.get(name.toLowerCase());
    if (!repo) {
      const { value } = await request(repoApi(name), { token }).catch((error) => {
        console.warn(`Pinned repository ${name}: ${error.message}`);
        return {};
      });
      if (value?.visibility === 'public') repo = repository(value);
    }
    if (repo && !pinned.some((item) => item.full_name === repo.full_name)) pinned.push(repo);
  }
  const featured = pinned.length ? pinned : ranked.slice(0, 6);
  const activity = [...owned].sort(repoOrder).slice(0, 5);

  for (const repo of new Set([...owned, ...featured])) {
    const { value } = await request(`${repoApi(repo.full_name)}/languages`, { token });
    repo.langs = Object.fromEntries(Object.entries(value).filter(([, bytes]) => counts(bytes) && bytes > 0)
      .sort(([a], [b]) => compare(a, b)));
  }
  for (const repo of activity) {
    try {
      const { response, value } = await request(`${repoApi(repo.full_name)}/commits?per_page=1`, { token, emptyRepository: true });
      const last = nextLink(response, 'last');
      repo.commits = last ? Number(new URL(last).searchParams.get('page'))
        : nextLink(response, 'next') ? null : value.length;
    } catch (error) {
      console.warn(`Commit history for ${repo.full_name}: ${error.message}`);
      repo.commits = previous?.repositories.find((saved) => saved.full_name === repo.full_name
        && saved.pushed_at === repo.pushed_at)?.commits ?? null;
    }
  }
  return {
    user, repositories: repos,
    featured: featured.map((repo) => catalog.get(repo.full_name.toLowerCase()) || repo)
      .map(({ commits, ...repo }) => repo),
    featuredSource: pinned.length ? 'pinned' : 'featured',
    contributionCalendar: graph?.calendar ?? previous?.contributionCalendar ?? null,
  };
}

function repoApi(fullName) {
  return `${API}/repos/${fullName.split('/').map(encodeURIComponent).join('/')}`;
}

export function renderData(snapshot) {
  const repos = snapshot.repositories.filter((repo) => !repo.fork && !profileRepo(repo, snapshot.user.login));
  const langTotals = {};
  for (const repo of repos) {
    for (const [name, bytes] of Object.entries(repo.langs)) langTotals[name] = (langTotals[name] || 0) + bytes;
  }
  const c = snapshot.contributionCalendar;
  const data = {
    user: snapshot.user, repos, featured: snapshot.featured, featuredSource: snapshot.featuredSource,
    langTotals, stars: repos.reduce((sum, repo) => sum + repo.stargazers_count, 0),
    commits: c?.commitContributions ?? null, years: c?.years || [],
    weeks: [], lastYear: null,
  };
  if (!c) return data;

  const first = Date.parse(c.days[0].date);
  const sunday = first - new Date(first).getUTCDay() * DAY;
  const today = c.days.at(-1).date;
  let run = { len: 0 }, longest = run, current = run;
  const weeks = [];
  for (const day of c.days) {
    const i = Math.round((Date.parse(day.date) - sunday) / DAY);
    const column = Math.floor(i / 7);
    weeks[column] ??= Array(7).fill(null);
    weeks[column][i % 7] = day;
    run = day.count ? { start: run.len ? run.start : day.date, end: day.date, len: run.len + 1 } : { len: 0 };
    if (run.len > longest.len) longest = run;
    if (day.count || day.date !== today) current = run;
  }
  return {
    ...data, weeks, current, longest, today,
    lastYear: c.days.reduce((sum, day) => sum + day.count, 0),
  };
}
