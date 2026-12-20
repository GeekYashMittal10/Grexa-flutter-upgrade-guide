import React, { useMemo, useState } from 'react';
import Layout from '@theme/Layout';
import yaml from 'js-yaml';
import styles from './package-checker.module.css';

type DepType = 'main' | 'dev' | 'transitive' | 'override';

type InputDep = {
  name: string;
  type: DepType;
  current: string | null;
  fromLock: boolean;
};

type Result = InputDep & {
  error?: string;
  latest?: string;
  published?: string;
  discontinued?: boolean;
  replacedBy?: string | null;
  sdkConstraint?: string;
  flutterConstraint?: string;
  points?: number;
  maxPoints?: number;
  likes?: number;
  downloads?: number;
  dart3?: boolean;
  versions?: { version: string; sdk?: string; flutter?: string }[];
  topics?: string[];
  favorite?: boolean;
  publisher?: string;
};

type Filter = 'attention' | 'mustUpdate' | 'all' | 'discontinued' | 'major' | 'blocked' | 'old';

const OLD_DAYS = 730;

const OFFICIAL_PUBLISHERS = ['flutter.dev', 'dart.dev', 'google.dev', 'firebase.google.com', 'tools.dart.dev', 'labs.dart.dev', 'material.io'];

type Ver = { nums: number[]; pre: string };

function parseVer(v: string): Ver | null {
  const m = v.trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/);
  if (!m) return null;
  return { nums: [+m[1], +m[2], +m[3]], pre: m[4] ?? '' };
}

function cmp(a: Ver, b: Ver): number {
  for (let i = 0; i < 3; i++) {
    if (a.nums[i] !== b.nums[i]) return a.nums[i] - b.nums[i];
  }
  if (a.pre === b.pre) return 0;
  if (!a.pre) return 1;
  if (!b.pre) return -1;
  return a.pre < b.pre ? -1 : 1;
}

function caretUpper(v: Ver): Ver {
  if (v.nums[0] > 0) return { nums: [v.nums[0] + 1, 0, 0], pre: '' };
  return { nums: [0, v.nums[1] + 1, 0], pre: '' };
}

type Range = { min?: Ver; minInc: boolean; max?: Ver; maxInc: boolean };

function parseConstraint(c: string): Range | null {
  const s = c.trim();
  if (!s || s === 'any') return { minInc: true, maxInc: false };
  if (s.startsWith('^')) {
    const v = parseVer(s.slice(1));
    if (!v) return null;
    return { min: v, minInc: true, max: caretUpper(v), maxInc: false };
  }
  const exact = parseVer(s);
  if (exact) return { min: exact, minInc: true, max: exact, maxInc: true };
  const range: Range = { minInc: true, maxInc: false };
  const parts = s.match(/(>=|<=|>|<)\s*[^\s<>=]+/g);
  if (!parts) return null;
  for (const part of parts) {
    const m = part.match(/^(>=|<=|>|<)\s*(.+)$/);
    if (!m) return null;
    const v = parseVer(m[2]);
    if (!v) return null;
    if (m[1] === '>=' || m[1] === '>') {
      range.min = v;
      range.minInc = m[1] === '>=';
    } else {
      range.max = v;
      range.maxInc = m[1] === '<=';
    }
  }
  return range;
}

function satisfies(version: Ver, range: Range): boolean {
  if (range.min) {
    const d = cmp(version, range.min);
    if (d < 0 || (d === 0 && !range.minInc)) return false;
  }
  if (range.max) {
    const d = cmp(version, range.max);
    if (d > 0 || (d === 0 && !range.maxInc)) return false;
  }
  return true;
}

// Dart 3 reads an SDK constraint like ">=2.12.0 <3.0.0" as "<4.0.0".
function dartRange(constraint: string): Range | null {
  const r = parseConstraint(constraint);
  if (!r) return null;
  const twoTwelve = parseVer('2.12.0')!;
  const three = parseVer('3.0.0')!;
  if (r.min && cmp(r.min, twoTwelve) >= 0 && r.max && cmp(r.max, three) === 0 && !r.maxInc) {
    return { ...r, max: parseVer('4.0.0')! };
  }
  return r;
}

function lowerBound(constraint: string | null): Ver | null {
  if (!constraint) return null;
  const r = parseConstraint(constraint);
  return r?.min ?? null;
}

type Jump = 'major' | 'minor' | 'patch' | 'none' | 'unknown';

function jumpOf(current: string | null, latest: string | undefined, fromLock: boolean): Jump {
  if (!latest) return 'unknown';
  const cur = fromLock ? (current ? parseVer(current) : null) : lowerBound(current);
  const lat = parseVer(latest);
  if (!cur || !lat) return 'unknown';
  if (cmp(lat, cur) <= 0) return 'none';
  if (lat.nums[0] !== cur.nums[0]) return 'major';
  if (cur.nums[0] === 0 && lat.nums[1] !== cur.nums[1]) return 'major';
  if (lat.nums[1] !== cur.nums[1]) return 'minor';
  return 'patch';
}

function parseInput(text: string): { deps: InputDep[]; kind: 'lock' | 'pubspec' } {
  const doc = yaml.load(text) as Record<string, unknown> | null;
  if (!doc || typeof doc !== 'object') throw new Error('This is not valid YAML.');

  if (doc.packages && typeof doc.packages === 'object') {
    const deps: InputDep[] = [];
    for (const [name, raw] of Object.entries(doc.packages as Record<string, any>)) {
      if (!raw || raw.source !== 'hosted') continue;
      const d: string = raw.dependency ?? '';
      const type: DepType = d === 'direct main' ? 'main' : d === 'direct dev' ? 'dev' : d === 'direct overridden' ? 'override' : 'transitive';
      deps.push({ name, type, current: raw.version ?? null, fromLock: true });
    }
    return { deps, kind: 'lock' };
  }

  const deps: InputDep[] = [];
  const add = (block: unknown, type: DepType) => {
    if (!block || typeof block !== 'object') return;
    for (const [name, raw] of Object.entries(block as Record<string, any>)) {
      if (raw === null || raw === undefined) {
        deps.push({ name, type, current: null, fromLock: false });
      } else if (typeof raw === 'string' || typeof raw === 'number') {
        deps.push({ name, type, current: String(raw), fromLock: false });
      } else if (typeof raw === 'object' && !raw.sdk && !raw.path && !raw.git) {
        deps.push({ name, type, current: raw.version ? String(raw.version) : null, fromLock: false });
      }
    }
  };
  add(doc.dependencies, 'main');
  add(doc.dev_dependencies, 'dev');
  if (deps.length === 0) throw new Error('No dependencies found. Paste a pubspec.yaml or pubspec.lock.');
  return { deps, kind: 'pubspec' };
}

async function fetchPackage(dep: InputDep): Promise<Result> {
  try {
    const [infoRes, scoreRes] = await Promise.all([
      fetch(`https://pub.dev/api/packages/${encodeURIComponent(dep.name)}`),
      fetch(`https://pub.dev/api/packages/${encodeURIComponent(dep.name)}/score`),
    ]);
    if (infoRes.status === 404) return { ...dep, error: 'Not on pub.dev' };
    if (!infoRes.ok) return { ...dep, error: `pub.dev error ${infoRes.status}` };
    const info = await infoRes.json();
    const score = scoreRes.ok ? await scoreRes.json() : null;
    const env = info.latest?.pubspec?.environment ?? {};
    const tags: string[] = score?.tags ?? [];
    return {
      ...dep,
      latest: info.latest?.version,
      published: info.latest?.published,
      discontinued: !!info.isDiscontinued,
      replacedBy: info.replacedBy ?? null,
      sdkConstraint: env.sdk,
      flutterConstraint: env.flutter,
      points: score?.grantedPoints,
      maxPoints: score?.maxPoints,
      likes: score?.likeCount,
      downloads: score?.downloadCount30Days ?? undefined,
      dart3: tags.includes('is:dart3-compatible'),
      favorite: tags.includes('is:flutter-favorite'),
      publisher: tags.find((t) => t.startsWith('publisher:'))?.slice('publisher:'.length),
      topics: info.latest?.pubspec?.topics ?? [],
      versions: (info.versions ?? []).map((v: any) => ({
        version: v.version,
        sdk: v.pubspec?.environment?.sdk,
        flutter: v.pubspec?.environment?.flutter,
      })),
    };
  } catch {
    return { ...dep, error: 'Network error' };
  }
}

async function runPool<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>, onDone: () => void): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await worker(items[i]);
      onDone();
    }
  });
  await Promise.all(runners);
  return out;
}

function ageDays(iso?: string): number | null {
  if (!iso) return null;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

function ageLabel(days: number | null): string {
  if (days === null) return '—';
  if (days < 31) return `${days} days ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  const years = days / 365;
  return `${years.toFixed(1)} years ago`;
}

type Row = Result & {
  jump: Jump;
  blocked: string[];
  old: boolean;
  attention: boolean;
  mustUpdate: boolean;
  currentNeeds: string[];
  fixVersion: string | null;
  olderVersion: string | null;
  needsAlternative: boolean;
};

function buildRows(results: Result[], flutterVersion: string, dartVersion: string): Row[] {
    const fv = parseVer(flutterVersion);
    const dv = parseVer(dartVersion);
    return results.map((r) => {
      const blocked: string[] = [];
      if (r.sdkConstraint && dv) {
        const range = dartRange(r.sdkConstraint);
        if (range && !satisfies(dv, range)) blocked.push(`Dart ${r.sdkConstraint}`);
      }
      if (r.flutterConstraint && fv) {
        const range = parseConstraint(r.flutterConstraint);
        if (range && !satisfies(fv, range)) blocked.push(`Flutter ${r.flutterConstraint}`);
      }
      const days = ageDays(r.published);
      const old = days !== null && days > OLD_DAYS;
      const jump = jumpOf(r.current, r.latest, r.fromLock);
      const attention = !!r.error || !!r.discontinued || jump === 'major' || blocked.length > 0 || old || r.dart3 === false;
      const sdkProblems = (v: { sdk?: string; flutter?: string }): string[] => {
        const out: string[] = [];
        if (v.sdk && dv) {
          const range = dartRange(v.sdk);
          if (range && !satisfies(dv, range)) out.push(`Dart ${v.sdk}`);
        }
        if (v.flutter && fv) {
          const range = parseConstraint(v.flutter);
          if (range && !satisfies(fv, range)) out.push(`Flutter ${v.flutter}`);
        }
        return out;
      };
      const stable = (r.versions ?? [])
        .map((v) => ({ ...v, parsed: parseVer(v.version) }))
        .filter((v) => v.parsed && !v.parsed.pre)
        .sort((a, b) => cmp(a.parsed!, b.parsed!));
      let currentNeeds: string[] = [];
      let fixVersion: string | null = null;
      let olderVersion: string | null = null;
      if (r.fromLock && r.current) {
        const cur = parseVer(r.current);
        const entry = (r.versions ?? []).find((v) => v.version === r.current);
        if (entry) currentNeeds = sdkProblems(entry);
        if (currentNeeds.length && cur) {
          fixVersion = stable.find((v) => cmp(v.parsed!, cur) > 0 && sdkProblems(v).length === 0)?.version ?? null;
          if (!fixVersion) {
            olderVersion = [...stable].reverse().find((v) => cmp(v.parsed!, cur) < 0 && sdkProblems(v).length === 0)?.version ?? null;
          }
        }
      } else if (!r.fromLock && stable.length) {
        const range = r.current ? parseConstraint(r.current) : parseConstraint('any');
        const allowed = range ? stable.filter((v) => satisfies(v.parsed!, range)) : [];
        if (allowed.length && !allowed.some((v) => sdkProblems(v).length === 0)) {
          currentNeeds = sdkProblems(allowed[allowed.length - 1]);
          const low = lowerBound(r.current);
          fixVersion = stable.find((v) => (!low || cmp(v.parsed!, low) > 0) && sdkProblems(v).length === 0)?.version ?? null;
          if (!fixVersion && low) {
            olderVersion = [...stable].reverse().find((v) => cmp(v.parsed!, low) < 0 && sdkProblems(v).length === 0)?.version ?? null;
          }
        }
      }
      const mustUpdate = currentNeeds.length > 0 || !!r.discontinued;
      const needsAlternative = !!r.discontinued || old || r.dart3 === false || (currentNeeds.length > 0 && !fixVersion);
      return { ...r, jump, blocked, old, attention: attention || mustUpdate, mustUpdate, currentNeeds, fixVersion, olderVersion, needsAlternative };
    });
}

export default function PackageChecker(): React.ReactElement {
  const [text, setText] = useState('');
  const [flutterVersion, setFlutterVersion] = useState('3.50.0');
  const [dartVersion, setDartVersion] = useState('3.14.0');
  const [results, setResults] = useState<Result[] | null>(null);
  const [kind, setKind] = useState<'lock' | 'pubspec' | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState<Filter>('attention');
  const [showTransitive, setShowTransitive] = useState(false);

  const check = async () => {
    setError('');
    setResults(null);
    let parsed;
    try {
      parsed = parseInput(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    setKind(parsed.kind);
    setLoading(true);
    setDone(0);
    setTotal(parsed.deps.length);
    const res = await runPool(parsed.deps, 8, fetchPackage, () => setDone((d) => d + 1));
    setResults(res);
    setLoading(false);
  };

  const rows: Row[] = useMemo(() => (results ? buildRows(results, flutterVersion, dartVersion) : []), [results, flutterVersion, dartVersion]);

  const visibleBase = rows.filter((r) => showTransitive || r.type !== 'transitive');
  const counts = {
    attention: visibleBase.filter((r) => r.attention).length,
    mustUpdate: visibleBase.filter((r) => r.mustUpdate).length,
    all: visibleBase.length,
    discontinued: visibleBase.filter((r) => r.discontinued).length,
    major: visibleBase.filter((r) => r.jump === 'major').length,
    blocked: visibleBase.filter((r) => r.blocked.length > 0).length,
    old: visibleBase.filter((r) => r.old).length,
  };
  const visible = visibleBase
    .filter((r) => {
      switch (filter) {
        case 'attention':
          return r.attention;
        case 'mustUpdate':
          return r.mustUpdate;
        case 'discontinued':
          return r.discontinued;
        case 'major':
          return r.jump === 'major';
        case 'blocked':
          return r.blocked.length > 0;
        case 'old':
          return r.old;
        default:
          return true;
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const filters: { key: Filter; label: string }[] = [
    { key: 'attention', label: 'Needs attention' },
    { key: 'mustUpdate', label: 'Must update now' },
    { key: 'discontinued', label: 'Discontinued' },
    { key: 'major', label: 'Major update' },
    { key: 'blocked', label: 'Latest needs newer SDK' },
    { key: 'old', label: 'Not updated in 2+ years' },
    { key: 'all', label: 'All' },
  ];

  return (
    <Layout title="Package checker" description="Paste pubspec.yaml or pubspec.lock and see which Flutter packages need attention.">
      <main className={styles.page}>
        <h1>Package checker</h1>
        <p className={styles.lead}>
          Paste your <code>pubspec.yaml</code> or <code>pubspec.lock</code>. For every package it shows the newest version on pub.dev, whether it is
          discontinued, whether the newest version works with your Flutter and Dart, and when it was last updated.
        </p>

        <div className={styles.inputs}>
          <textarea
            className={styles.textarea}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'dependencies:\n  flutter:\n    sdk: flutter\n  dio: ^5.4.0\n  …\n\nor paste the whole pubspec.lock'}
            spellCheck={false}
          />
          <div className={styles.controls}>
            <label className={styles.field}>
              Your Flutter
              <input value={flutterVersion} onChange={(e) => setFlutterVersion(e.target.value)} />
            </label>
            <label className={styles.field}>
              Your Dart
              <input value={dartVersion} onChange={(e) => setDartVersion(e.target.value)} />
            </label>
            <button className="button button--primary" onClick={check} disabled={loading || !text.trim()}>
              {loading ? `Checking ${done}/${total}…` : 'Check packages'}
            </button>
          </div>
          <p className={styles.note}>
            Runs in your browser. The file is not uploaded; only package names are sent to pub.dev. Flutter 3.50.0 ships Dart 3.14.0.
          </p>
        </div>

        {error && <div className="alert alert--danger">{error}</div>}

        {results && (
          <>
            <div className={styles.toolbar}>
              <div className={styles.chips}>
                {filters.map((f) => (
                  <button
                    key={f.key}
                    className={`${styles.chip} ${filter === f.key ? styles.chipActive : ''}`}
                    onClick={() => setFilter(f.key)}
                  >
                    {f.label} <span className={styles.count}>{counts[f.key]}</span>
                  </button>
                ))}
              </div>
              {kind === 'lock' && (
                <label className={styles.toggle}>
                  <input type="checkbox" checked={showTransitive} onChange={(e) => setShowTransitive(e.target.checked)} />
                  Show transitive packages
                </label>
              )}
            </div>

            {visible.length === 0 ? (
              <p className={styles.empty}>Nothing in this filter.</p>
            ) : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Package</th>
                      <th>{kind === 'lock' ? 'You have' : 'Your constraint'}</th>
                      <th>Latest</th>
                      <th>Latest needs</th>
                      <th>Last update</th>
                      <th>Points</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => (
                      <tr key={r.name}>
                        <td>
                          <a href={`https://pub.dev/packages/${r.name}`} target="_blank" rel="noreferrer">
                            {r.name}
                          </a>
                          <div className={styles.sub}>{r.type}</div>
                        </td>
                        <td>
                          <code>{r.current ?? 'any'}</code>
                        </td>
                        <td>
                          {r.latest ? <code>{r.latest}</code> : '—'}
                          {r.jump !== 'none' && r.jump !== 'unknown' && (
                            <div className={`${styles.sub} ${r.jump === 'major' ? styles.warn : ''}`}>{r.jump} update</div>
                          )}
                        </td>
                        <td className={styles.small}>
                          {r.sdkConstraint && <div>Dart {r.sdkConstraint}</div>}
                          {r.flutterConstraint && <div>Flutter {r.flutterConstraint}</div>}
                        </td>
                        <td className={`${styles.small} ${r.old ? styles.warn : ''}`}>{ageLabel(ageDays(r.published))}</td>
                        <td className={styles.small}>
                          {r.points !== undefined ? `${r.points}/${r.maxPoints}` : '—'}
                          {r.likes !== undefined && <div className={styles.sub}>{r.likes} likes</div>}
                          {r.downloads !== undefined && <div className={styles.sub}>{r.downloads.toLocaleString()} downloads / 30 days</div>}
                        </td>
                        <td>
                          <div className={styles.badges}>
                            {r.error && <span className={`${styles.badge} ${styles.bad}`}>{r.error}</span>}
                            {r.discontinued && (
                              <span className={`${styles.badge} ${styles.bad}`}>
                                Discontinued{r.replacedBy ? ` → use ${r.replacedBy}` : ''}
                              </span>
                            )}
                            {r.blocked.length > 0 && (
                              <span className={`${styles.badge} ${styles.bad}`}>Latest needs {r.blocked.join(', ')}</span>
                            )}
                            {r.jump === 'major' && <span className={`${styles.badge} ${styles.warnBadge}`}>Major: read changelog</span>}
                            {r.old && <span className={`${styles.badge} ${styles.warnBadge}`}>No release in 2+ years</span>}
                            {r.dart3 === false && !r.error && <span className={`${styles.badge} ${styles.warnBadge}`}>Not Dart 3 ready</span>}
                            {r.currentNeeds.length > 0 && (
                              <span className={`${styles.badge} ${styles.bad}`}>
                                Your version needs {r.currentNeeds.join(', ')}
                                {r.fixVersion
                                  ? ` → update to ${r.fixVersion}`
                                  : r.olderVersion
                                    ? ` → no newer version fixes it; upgrade Flutter or use ${r.olderVersion}`
                                    : ' → no version works, replace it'}
                              </span>
                            )}
                            {r.favorite && <span className={`${styles.badge} ${styles.ok}`}>Flutter Favorite</span>}
                            {r.publisher && OFFICIAL_PUBLISHERS.includes(r.publisher) && (
                              <span className={`${styles.badge} ${styles.ok}`}>Official: {r.publisher}</span>
                            )}
                            {!r.attention && <span className={`${styles.badge} ${styles.ok}`}>OK</span>}
                          </div>
                          {r.needsAlternative && (
                            <div className={styles.alts}>
                              Better options:{' '}
                              {r.replacedBy && (
                                <a href={`https://pub.dev/packages/${r.replacedBy}`} target="_blank" rel="noreferrer">
                                  {r.replacedBy} (suggested by the author)
                                </a>
                              )}
                              {(r.topics ?? []).slice(0, 2).map((topic) => (
                                <React.Fragment key={topic}>
                                  {' '}
                                  <a
                                    href={`https://pub.dev/packages?q=topic%3A${encodeURIComponent(topic)}+is%3Aflutter-favorite`}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    Flutter Favorites: {topic}
                                  </a>{' '}
                                  <a
                                    href={`https://pub.dev/packages?q=topic%3A${encodeURIComponent(topic)}&sort=like`}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    Most liked: {topic}
                                  </a>
                                </React.Fragment>
                              ))}
                              {!r.replacedBy && (r.topics ?? []).length === 0 && (
                                <a href={`https://pub.dev/packages?q=${encodeURIComponent(r.name)}&sort=like`} target="_blank" rel="noreferrer">
                                  Search similar on pub.dev
                                </a>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className={styles.help}>
              <h2>How to read this</h2>
              <ul>
                <li>
                  <b>Major update:</b> the first number changed (or the second, for 0.x packages). Major versions can have breaking changes, so read the
                  package's changelog before upgrading.
                </li>
                <li>
                  <b>Must update now:</b> the version you have does not work with your Flutter or Dart, so <code>pub get</code> or the build will fail,
                  or the package is discontinued. The note shows the lowest version that works with your Flutter and Dart.
                </li>
                <li>
                  <b>Latest needs newer SDK:</b> the newest version needs a newer Dart or Flutter than yours. You can only take it after upgrading Flutter.
                </li>
                <li>
                  <b>Discontinued:</b> the author stopped the package. Move to the replacement they suggest.
                </li>
                <li>
                  <b>No release in 2+ years:</b> not always broken, but a risk worth checking.
                </li>
                <li>
                  <b>Better options:</b> shown for discontinued, old or broken packages. The first link is the replacement the package's own author set on
                  pub.dev. The others search pub.dev by the package's topic: <b>Flutter Favorites</b> are packages picked by the Flutter team (
                  <a href="https://docs.flutter.dev/packages-and-plugins/favorites" target="_blank" rel="noreferrer">
                    Flutter Favorite program
                  </a>
                  ), and <b>Most liked</b> sorts by community likes. <b>Official</b> means the publisher is Google, Flutter, Dart or Firebase.
                </li>
                <li>
                  It cannot check Android build settings like a plugin's <code>compileSdk</code> or AGP support. Those are not on pub.dev; see the
                  compileSdk topic in the docs.
                </li>
              </ul>
            </div>
          </>
        )}
      </main>
    </Layout>
  );
}
