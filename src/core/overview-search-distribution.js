import { aiAgentName } from "./ai-core.js";
import {
  AI_PROJ_OTHER_KEY,
  dayAiProjectList,
  dayVisibleAiPts,
  dayVisibleAiTasks,
  extractAiProjectName,
  normalizeAiProjectName,
} from "./overview.js";
import {
  extractLabelTags,
  matchesAllSearchTerms,
  parseOverviewSearchQuery,
} from "./overview-search-query.js";
import { isoWeekFromDayStr, unionMin } from "./time.js";

function buildAgentCandidates(agentIds, catalog) {
  const out = [];
  const seen = new Set();
  const push = (val) => {
    const low = String(val || "").trim().toLowerCase();
    if (low && !seen.has(low)) {
      seen.add(low);
      out.push(low);
    }
  };
  for (const id of agentIds || []) {
    if (!id) continue;
    push(id);
    push(aiAgentName(id, catalog));
    if (catalog?.[id]?.name) push(catalog[id].name);
    if (catalog?.[id]?.short) push(catalog[id].short);
  }
  return out;
}

function buildModelCandidates(rawKey) {
  const s = String(rawKey || "").trim().toLowerCase();
  if (!s) return [];
  const spaced = s.replace(/[-_/]+/g, " ");
  return spaced !== s ? [s, spaced] : [s];
}

function isOverlap(a1, b1, a2, b2) {
  return Math.min(b1, b2) > Math.max(a1, a2);
}

/**
 * Look up per-day search match details by `dayIdx` (`day.i`).
 * @param {Record<string, any> | null | undefined} searchResult
 * @param {number} dayIdx
 */
export function getDaySearchMatch(searchResult, dayIdx) {
  if (!searchResult?.active || !searchResult.byDayIdx) return null;
  return searchResult.byDayIdx.get(dayIdx) || null;
}

/**
 * Evaluate a parsed or raw overview query across all history days (for 400d timeline dimming)
 * while computing readout KPIs (`matchedDays`, `totalMatchedMin`, `peakWeek`) over the active view scope.
 * @param {Array<Record<string, any>>} [days]
 * @param {string | { raw: string, active: boolean, terms: any[] }} [rawOrParsedQuery]
 * @param {{ catalog?: Record<string, any> | null, rangeStart?: number, rangeEnd?: number, cycleSlots?: Array<{ d?: any }> | null }} [opts]
 */
export function evaluateOverviewSearch(days = [], rawOrParsedQuery = "", opts = {}) {
  const list = Array.isArray(days) ? days : [];
  const query = typeof rawOrParsedQuery === "string"
    ? parseOverviewSearchQuery(rawOrParsedQuery)
    : (rawOrParsedQuery && typeof rawOrParsedQuery === "object"
      ? rawOrParsedQuery
      : parseOverviewSearchQuery(""));

  const n = list.length;
  const dayMatchedMask = new Uint8Array(n);
  const byDayIdx = new Map();

  if (!query.active || !n) {
    return {
      active: false,
      query,
      dayMatchedMask,
      byDayIdx,
      matchedDays: 0,
      totalMatchedMin: 0,
      peakWeek: null,
      scopeDayCount: 0,
    };
  }

  const { catalog = null, rangeStart = 0, rangeEnd = n - 1, cycleSlots = null } = opts || {};
  const terms = query.terms;
  const hasOnlyAnyTerms = terms.every((tm) => tm.field === "any");
  const hasOnlyAgentTerms = terms.every((tm) => tm.field === "agent");

  for (let idx = 0; idx < n; idx++) {
    const d = list[idx];
    const dayIdx = Number.isFinite(d?.i) ? d.i : idx;
    const segs = Array.isArray(d?.segs) ? d.segs : [];
    const pts = Array.isArray(d?.pts) ? d.pts : [];
    const open = Array.isArray(d?.open) ? d.open : [];
    const aiProjList = dayAiProjectList(d);
    const aiSegsList = Array.isArray(d?.aiSegs) ? d.aiSegs : [];
    const aiTaskList = dayVisibleAiTasks(d);
    const aiPtList = dayVisibleAiPts(d);
    const dayAgentIds = Object.keys(d?.aiAgents || {});
    const dayAgentsLower = buildAgentCandidates(dayAgentIds, catalog);

    const segMask = new Uint8Array(segs.length);
    const ptMask = new Uint8Array(pts.length);
    const aiProjMask = new Uint8Array(aiProjList.length);
    const aiSegMask = new Uint8Array(aiSegsList.length);
    const aiTaskMask = new Uint8Array(aiTaskList.length);
    const aiPtMask = new Uint8Array(aiPtList.length);
    const openMask = new Uint8Array(open.length);

    const matchedIntervals = [];
    const matchedAgents = new Set();
    const matchedProjects = new Set();
    const matchedKinds = new Set();
    const matchedModels = new Set();
    let matchedPointOnly = 0;
    let hitCount = 0;

    for (let j = 0; j < segs.length; j++) {
      const sg = segs[j];
      const title = String(sg?.l || "");
      const proj = normalizeAiProjectName(sg?.p || extractAiProjectName(title));
      const ok = matchesAllSearchTerms(terms, {
        titleLower: title.toLowerCase(),
        tags: extractLabelTags(title),
        projectLower: proj.toLowerCase(),
        agentsLower: [],
      });
      if (ok) {
        segMask[j] = 1;
        hitCount++;
        if (sg.k) matchedKinds.add(sg.k);
        if (proj) matchedProjects.add(proj);
        if (Number.isFinite(sg.a) && Number.isFinite(sg.b) && sg.b > sg.a) matchedIntervals.push([sg.a, sg.b]);
      }
    }

    for (let j = 0; j < pts.length; j++) {
      const p = pts[j];
      const title = String(p?.l || "");
      const proj = normalizeAiProjectName(p?.p || extractAiProjectName(title));
      const ok = matchesAllSearchTerms(terms, {
        titleLower: title.toLowerCase(),
        tags: extractLabelTags(title),
        projectLower: proj.toLowerCase(),
        agentsLower: [],
      });
      if (ok) {
        ptMask[j] = 1;
        hitCount++;
        matchedKinds.add(p.k === "mainDone" ? "main" : "done");
        if (!p.hasSeg) matchedPointOnly++;
      }
    }

    if (aiSegsList.length) {
      for (let j = 0; j < aiSegsList.length; j++) {
        const sg = aiSegsList[j];
        const proj = normalizeAiProjectName(sg?.p);
        const title = String(sg?.t || "");
        const agIds = sg?.ag ? [sg.ag] : dayAgentIds;
        const ok = matchesAllSearchTerms(terms, {
          titleLower: title.toLowerCase(),
          tags: extractLabelTags(title),
          projectLower: proj.toLowerCase(),
          agentsLower: buildAgentCandidates(agIds, catalog),
        });
        if (ok) {
          aiSegMask[j] = 1;
          hitCount++;
          matchedKinds.add("ai");
          matchedProjects.add(proj || AI_PROJ_OTHER_KEY);
          for (const ag of agIds) matchedAgents.add(ag);
          if (Number.isFinite(sg.a) && Number.isFinite(sg.b) && sg.b > sg.a) matchedIntervals.push([sg.a, sg.b]);
        }
      }
      for (let j = 0; j < aiProjList.length; j++) {
        const ap = aiProjList[j];
        const pNorm = normalizeAiProjectName(ap?.p);
        let sawOverlappingSeg = false;
        let matchedSeg = false;
        for (let k = 0; k < aiSegsList.length; k++) {
          const sg = aiSegsList[k];
          if (normalizeAiProjectName(sg?.p) !== pNorm) continue;
          if (!isOverlap(ap.a, ap.b, sg.a, sg.b)) continue;
          sawOverlappingSeg = true;
          if (aiSegMask[k]) {
            matchedSeg = true;
            break;
          }
        }
        if (matchedSeg) {
          aiProjMask[j] = 1;
        } else if (!sawOverlappingSeg) {
          const ok = matchesAllSearchTerms(terms, {
            titleLower: "",
            tags: [],
            projectLower: pNorm.toLowerCase(),
            agentsLower: dayAgentsLower,
          });
          if (ok) {
            aiProjMask[j] = 1;
            hitCount++;
            matchedKinds.add("ai");
            matchedProjects.add(pNorm || AI_PROJ_OTHER_KEY);
            for (const ag of dayAgentIds) matchedAgents.add(ag);
            if (Number.isFinite(ap.a) && Number.isFinite(ap.b) && ap.b > ap.a) matchedIntervals.push([ap.a, ap.b]);
          }
        }
      }
    } else {
      for (let j = 0; j < aiProjList.length; j++) {
        const ap = aiProjList[j];
        const pNorm = normalizeAiProjectName(ap?.p);
        const ok = matchesAllSearchTerms(terms, {
          titleLower: "",
          tags: [],
          projectLower: pNorm.toLowerCase(),
          agentsLower: dayAgentsLower,
        });
        if (ok) {
          aiProjMask[j] = 1;
          hitCount++;
          matchedKinds.add("ai");
          matchedProjects.add(pNorm || AI_PROJ_OTHER_KEY);
          for (const ag of dayAgentIds) {
            if (matchesAllSearchTerms(terms, {
              titleLower: "",
              tags: [],
              projectLower: pNorm.toLowerCase(),
              agentsLower: buildAgentCandidates([ag], catalog),
            })) {
              matchedAgents.add(ag);
            }
          }
          if (Number.isFinite(ap.a) && Number.isFinite(ap.b) && ap.b > ap.a) matchedIntervals.push([ap.a, ap.b]);
        }
      }
    }

    for (let j = 0; j < aiTaskList.length; j++) {
      const sg = aiTaskList[j];
      const title = String(sg?.l || "");
      const proj = normalizeAiProjectName(sg?.p ?? extractAiProjectName(title));
      const agIds = sg?.ag ? [sg.ag] : dayAgentIds;
      const ok = matchesAllSearchTerms(terms, {
        titleLower: title.toLowerCase(),
        tags: extractLabelTags(title),
        projectLower: proj.toLowerCase(),
        agentsLower: buildAgentCandidates(agIds, catalog),
      });
      if (ok) {
        aiTaskMask[j] = 1;
        hitCount++;
        matchedKinds.add("ai");
        matchedProjects.add(proj || AI_PROJ_OTHER_KEY);
        for (const ag of agIds) matchedAgents.add(ag);
        if (Number.isFinite(sg.a) && Number.isFinite(sg.b) && sg.b > sg.a) matchedIntervals.push([sg.a, sg.b]);
      }
    }

    for (let j = 0; j < aiPtList.length; j++) {
      const p = aiPtList[j];
      const title = String(p?.l || "");
      const proj = normalizeAiProjectName(p?.p ?? extractAiProjectName(title));
      const agIds = p?.ag ? [p.ag] : dayAgentIds;
      const ok = matchesAllSearchTerms(terms, {
        titleLower: title.toLowerCase(),
        tags: extractLabelTags(title),
        projectLower: proj.toLowerCase(),
        agentsLower: buildAgentCandidates(agIds, catalog),
      });
      if (ok) {
        aiPtMask[j] = 1;
        hitCount++;
        matchedKinds.add("ai");
        matchedProjects.add(proj || AI_PROJ_OTHER_KEY);
        for (const ag of agIds) matchedAgents.add(ag);
      }
    }

    for (let j = 0; j < open.length; j++) {
      const o = open[j];
      const title = String(o?.l || "");
      const proj = normalizeAiProjectName(extractAiProjectName(title));
      const ok = matchesAllSearchTerms(terms, {
        titleLower: title.toLowerCase(),
        tags: extractLabelTags(title),
        projectLower: proj.toLowerCase(),
        agentsLower: [],
      });
      if (ok) {
        openMask[j] = 1;
        hitCount++;
      }
    }

    // Fallback day-level model match for bare queries (e.g. "opus", "gemini") & agent-only days without segs
    let fallbackAiMin = 0;
    if (hasOnlyAnyTerms && d?.aiModels && typeof d.aiModels === "object") {
      for (const [mKey, tok] of Object.entries(d.aiModels)) {
        if (!(Number(tok) > 0)) continue;
        if (matchesAllSearchTerms(terms, { modelsLower: buildModelCandidates(mKey) })) {
          matchedModels.add(mKey);
          matchedKinds.add("ai");
        }
      }
      if (matchedModels.size && !hitCount) {
        hitCount++;
        fallbackAiMin = Math.round(Number(d?.aiMin) || 0);
      }
    }
    if ((hasOnlyAgentTerms || hasOnlyAnyTerms) && dayAgentIds.length) {
      let agentWall = 0;
      for (const ag of dayAgentIds) {
        if (matchesAllSearchTerms(terms, { agentsLower: buildAgentCandidates([ag], catalog) })) {
          matchedAgents.add(ag);
          matchedKinds.add("ai");
          agentWall += Number(d.aiAgents[ag]) || 0;
        }
      }
      if (agentWall > 0 && !hitCount) {
        hitCount++;
        fallbackAiMin = Math.max(fallbackAiMin, Math.round(agentWall));
      }
    }

    const matched = hitCount > 0;
    const intervalMin = Math.round(unionMin(matchedIntervals));
    const matchedMin = matched
      ? (intervalMin + matchedPointOnly * 15 || fallbackAiMin)
      : 0;

    if (matched) dayMatchedMask[idx] = 1;
    byDayIdx.set(dayIdx, {
      dayIdx,
      matched,
      matchedMin,
      segMask,
      ptMask,
      aiProjMask,
      aiSegMask,
      aiTaskMask,
      aiPtMask,
      openMask,
      matchedAgents,
      matchedProjects,
      matchedKinds,
      matchedModels,
    });
  }

  let scopeDays;
  if (Array.isArray(cycleSlots)) {
    scopeDays = cycleSlots.map((sl) => sl?.d).filter(Boolean);
  } else {
    const r0 = Math.max(0, Math.min(n - 1, Math.floor(Number(rangeStart) || 0)));
    const rawEnd = rangeEnd != null && Number.isFinite(Number(rangeEnd)) ? Number(rangeEnd) : (n - 1);
    const r1 = Math.max(r0, Math.min(n - 1, Math.floor(rawEnd)));
    scopeDays = list.slice(r0, r1 + 1);
  }

  let matchedDays = 0;
  let totalMatchedMin = 0;
  const weekTotals = new Map();
  for (const d of scopeDays) {
    const dm = byDayIdx.get(d.i);
    if (!dm?.matched) continue;
    matchedDays++;
    totalMatchedMin += dm.matchedMin;
    const wk = isoWeekFromDayStr(d.date);
    if (wk && wk !== "—") {
      const cur = weekTotals.get(wk) || { weekKey: wk, min: 0, days: 0 };
      cur.min += dm.matchedMin;
      cur.days += 1;
      weekTotals.set(wk, cur);
    }
  }

  let peakWeek = null;
  for (const entry of weekTotals.values()) {
    if (
      !peakWeek
      || entry.min > peakWeek.min
      || (entry.min === peakWeek.min && entry.days > peakWeek.days)
      || (entry.min === peakWeek.min && entry.days === peakWeek.days && entry.weekKey > peakWeek.weekKey)
    ) {
      peakWeek = {
        ...entry,
        label: entry.weekKey.includes("-W") ? entry.weekKey.slice(entry.weekKey.indexOf("W")) : entry.weekKey,
      };
    }
  }

  return {
    active: true,
    query,
    dayMatchedMask,
    byDayIdx,
    matchedDays,
    totalMatchedMin,
    peakWeek,
    scopeDayCount: scopeDays.length,
  };
}

/**
 * Resolve matched Streamgraph series keys and active-slice day mask from an OverviewSearchResult.
 * Keeps Streamgraph geometry & Galaxy particle cache untouched while dimming non-matching ribbons.
 * @param {Record<string, any> | null | undefined} searchResult
 * @param {"projects" | "models" | "agents" | "energy"} facet
 * @param {Array<{ key: string, label: string, raw: ArrayLike<number> }>} [series]
 * @param {Array<Record<string, any>>} [scopeDays]
 * @param {Record<string, any> | null} [catalog]
 * @returns {{ matchedKeys: Set<string> | null, matchedDayMask: Uint8Array | null }}
 */
export function resolveStreamMatchedKeys(searchResult, facet, series = [], scopeDays = [], catalog = null) {
  if (!searchResult?.active) {
    return { matchedKeys: null, matchedDayMask: null };
  }
  const days = Array.isArray(scopeDays) ? scopeDays : [];
  const matchedDayMask = new Uint8Array(days.length);
  for (let i = 0; i < days.length; i++) {
    const dm = getDaySearchMatch(searchResult, days[i]?.i);
    if (dm?.matched) matchedDayMask[i] = 1;
  }

  const matchedKeys = new Set();
  const topKeys = new Set((series || []).filter((s) => s.key !== AI_PROJ_OTHER_KEY).map((s) => s.key));
  const terms = searchResult.query?.terms || [];

  if (facet === "models") {
    const directHits = new Set();
    for (const s of series || []) {
      const candidates = [...buildModelCandidates(s.key), ...buildModelCandidates(s.label)];
      if (matchesAllSearchTerms(terms, { titleLower: s.label.toLowerCase(), modelsLower: candidates })) {
        directHits.add(s.key);
      }
    }
    if (directHits.size) {
      for (const k of directHits) matchedKeys.add(k);
      return { matchedKeys, matchedDayMask };
    }
  }

  for (const s of series || []) {
    let hit = false;
    for (let i = 0; i < days.length; i++) {
      if (!(Number(s.raw?.[i]) > 0)) continue;
      const dm = getDaySearchMatch(searchResult, days[i]?.i);
      if (!dm?.matched) continue;

      if (facet === "projects") {
        if (s.key === AI_PROJ_OTHER_KEY) {
          if (dm.matchedProjects.has(AI_PROJ_OTHER_KEY)) {
            hit = true;
            break;
          }
          for (const p of dm.matchedProjects) {
            if (!topKeys.has(p)) {
              hit = true;
              break;
            }
          }
        } else if (dm.matchedProjects.has(s.key)) {
          hit = true;
          break;
        }
      } else if (facet === "agents") {
        if (dm.matchedAgents.has(s.key)) {
          hit = true;
          break;
        }
        const cand = buildAgentCandidates([s.key], catalog);
        if (matchesAllSearchTerms(terms, { agentsLower: cand, titleLower: s.label.toLowerCase() })) {
          hit = true;
          break;
        }
      } else if (facet === "energy") {
        if (dm.matchedKinds.has(s.key)) {
          hit = true;
          break;
        }
      } else if (facet === "models") {
        hit = true;
        break;
      }
    }
    if (hit) matchedKeys.add(s.key);
  }

  return { matchedKeys, matchedDayMask };
}
