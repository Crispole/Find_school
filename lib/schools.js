// Server-only data access. The JSON never reaches the browser bundle:
// pages and API routes call these helpers and return only what is needed.
import 'server-only';
import schoolsData from '../data/schools.json';
import { parseMinScore, scoreFieldFor } from '../utils/scores';

const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 100;
// Keeps cumulative requests from returning the whole dataset in one response
const MAX_CUMULATIVE_PAGES = 20;

// Lowercase and strip accents so "nunoa" matches "Ñuñoa"
const normalize = (str) =>
  (str || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const indexed = schoolsData
  .map((school) => ({
    school,
    searchName: normalize(school.name),
    searchKeywords: (school.keywords || []).map(normalize),
  }))
  .sort((a, b) => a.school.name.localeCompare(b.school.name, 'es'));

const byId = new Map(schoolsData.map((school) => [school.id, school]));

// Fields the cards and modals use (tuition_details stays on the server).
// A rating with no reviews behind it has no known source, so it is not sent.
const toPublic = ({ tuition_details, rating, ...school }) =>
  school.reviews?.length ? { ...school, rating } : school;

// Bounds on user input so a crafted request can't force expensive scans
const MAX_QUERY_LENGTH = 100;
const MAX_KEYWORDS = 10;

function filterSchools({ q = '', commune = '', dependency = '', keywords = [], scoreMetric = '', minScore = '' }) {
  const query = normalize(String(q).slice(0, MAX_QUERY_LENGTH));
  const targetKeywords = keywords.slice(0, MAX_KEYWORDS).map(normalize).filter(Boolean);
  // Both are validated against a whitelist, never used as arbitrary property names
  const scoreField = scoreFieldFor(scoreMetric);
  const scoreMin = parseMinScore(minScore);

  return indexed.filter(({ school, searchName, searchKeywords }) => {
    if (query && !searchName.includes(query)) return false;
    if (commune && school.commune !== commune) return false;
    if (dependency && school.dependency !== dependency) return false;
    // Schools without a score for that test are left out when a minimum is set
    if (scoreField && scoreMin && !(school[scoreField] >= scoreMin)) return false;
    if (targetKeywords.length > 0) {
      return targetKeywords.every((target) => searchKeywords.some((kw) => kw.includes(target)));
    }
    return true;
  });
}

// All schools of one commune for the map, split by whether they have coordinates.
// A commune has at most ~100 schools, so no pagination is needed here.
export function getMapSchools({ commune, dependency = '', keywords = [], scoreMetric = '', minScore = '' }) {
  const located = [];
  const withoutLocation = [];
  for (const { school } of filterSchools({ commune, dependency, keywords, scoreMetric, minScore })) {
    const target = Number.isFinite(school.lat) && Number.isFinite(school.lng) ? located : withoutLocation;
    target.push(toPublic(school));
  }
  return { located, withoutLocation, total: located.length + withoutLocation.length };
}

// `cumulative` returns every result from page 1 through `page` (used when a
// shared URL like ?pagina=3 is opened, so the list looks as it did when shared)
export function searchSchools({ q = '', commune = '', dependency = '', keywords = [], scoreMetric = '', minScore = '', page = 1, pageSize = DEFAULT_PAGE_SIZE, cumulative = false } = {}) {
  const size = Math.min(Math.max(1, pageSize), MAX_PAGE_SIZE);
  const matches = filterSchools({ q, commune, dependency, keywords, scoreMetric, minScore });

  const totalPages = Math.ceil(matches.length / size);
  const maxPage = cumulative ? Math.min(totalPages, MAX_CUMULATIVE_PAGES) : totalPages;
  const current = Math.min(Math.max(1, page), Math.max(1, maxPage));
  const start = cumulative ? 0 : (current - 1) * size;
  return {
    items: matches.slice(start, current * size).map(({ school }) => toPublic(school)),
    total: matches.length,
    page: current,
    pageSize: size,
    totalPages,
  };
}

export function getSchoolById(id) {
  const school = byId.get(Number(id));
  return school ? toPublic(school) : null;
}

// Communes grouped by region, for the commune <select>
export function getCommunesByRegion() {
  const regions = new Map();
  for (const { commune, region } of schoolsData) {
    if (!commune) continue;
    const key = region || 'Sin región';
    if (!regions.has(key)) regions.set(key, new Set());
    regions.get(key).add(commune);
  }
  return [...regions.entries()]
    .map(([region, communes]) => ({ region, communes: [...communes].sort((a, b) => a.localeCompare(b, 'es')) }))
    .sort((a, b) => a.region.localeCompare(b.region, 'es'));
}
