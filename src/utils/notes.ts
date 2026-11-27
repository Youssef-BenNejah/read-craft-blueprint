// Ticket notes are free text, but they follow a few recurring shapes across the
// projects (markdown headings, "--- Title ---" blocks, "- [ ]" checkboxes,
// "AC:" / "Q:" inline markers, JSON blobs for data model and endpoints).
// parseNotes turns any of those into a structured object so exports, searches
// and any later tooling can read acceptance criteria without parsing text again.

export type NoteKey =
  | 'overview'
  | 'subtasks'
  | 'acceptanceCriteria'
  | 'rejectionCriteria'
  | 'testScenarios'
  | 'dataModel'
  | 'apiEndpoints'
  | 'referenceNotes'
  | 'verification'
  | 'openQuestions'
  | 'dependencies'
  | 'other';

export interface NoteItem {
  text: string;
  done?: boolean;
  data?: unknown;
}

export interface NoteSection {
  title: string;
  key: NoteKey;
  items: NoteItem[];
}

export interface ParsedNotes {
  overview: string[];
  meta: Record<string, string>;
  labels: string[];
  sections: NoteSection[];
  subtasks: { text: string; done: boolean }[];
  acceptanceCriteria: string[];
  rejectionCriteria: string[];
  testScenarios: string[];
  dataModel: unknown[];
  apiEndpoints: unknown[];
  referenceNotes: string[];
  verification: string[];
  openQuestions: string[];
  checklist: { total: number; done: number; remaining: number };
}

const KNOWN_META = [
  'priority', 'complexity', 'area', 'type', 'points', 'depends', 'dependency',
  'dependencies', 'sprint', 'day', 'estimation', 'estimate', 'hours', 'owner',
  'module', 'epic', 'story', 'version', 'branch', 'repo', 'repository',
  'reference', 'ref', 'verification', 'status', 'severity', 'platform',
  'scope', 'p-level', 'category', 'screen', 'endpoint',
];

function normalizeKey(title: string): NoteKey {
  const t = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (/^(sub ?tasks|tasks|checklist|work ?items)\b/.test(t)) return 'subtasks';
  if (/rejection/.test(t)) return 'rejectionCriteria';
  if (/acceptance/.test(t)) return 'acceptanceCriteria';
  if (/\btest(ing)?\b|\btests?\b|scenario/.test(t)) return 'testScenarios';
  if (/data ?model|^model$|entities|schema/.test(t)) return 'dataModel';
  if (/api|endpoint/.test(t)) return 'apiEndpoints';
  if (/reference|^refs?$|^notes$|documentation|read first/.test(t)) return 'referenceNotes';
  if (/verification|verified/.test(t)) return 'verification';
  if (/open ?questions?/.test(t)) return 'openQuestions';
  if (/dependenc|depends/.test(t)) return 'dependencies';
  if (/^(overview|summary|context|intro)\b/.test(t)) return 'overview';
  return 'other';
}

function headingOf(line: string): string | null {
  const md = line.match(/^#{1,6}\s+(.+)$/);
  if (md) return md[1].trim();
  const dash = line.match(/^-{3,}\s*(\S.*?)\s*-{3,}$/);
  if (dash) return dash[1].trim();
  const bold = line.match(/^\*\*([^*]{1,60}?)\*\*:?\s*$/);
  if (bold) return bold[1].trim();
  return null;
}

function stripNumbering(text: string): string {
  return text.replace(/^\d+[.)]\s+/, '').trim();
}

function parseItem(raw: string): NoteItem {
  const line = raw.trim();

  const checkbox =
    line.match(/^[-*+]\s*\[([ xX])\]\s*(.*)$/) || line.match(/^\[([ xX])\]\s*(.*)$/);
  if (checkbox) {
    return { text: stripNumbering(checkbox[2]), done: checkbox[1].toLowerCase() === 'x' };
  }

  let text = line;
  const bullet = line.match(/^[-*+]\s+(.*)$/);
  if (bullet) text = bullet[1].trim();
  text = stripNumbering(text);

  if (/^[[{]/.test(text)) {
    try {
      return { text, data: JSON.parse(text) };
    } catch {
      // not valid JSON after all — keep it as plain text
    }
  }

  return { text };
}

function splitMarkers(line: string): { plain: string; ac: string[]; q: string[] } {
  const marker = /(?:^|\s)(AC|Q)\s*:\s*/gi;
  const hits: { key: string; start: number; body: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = marker.exec(line))) {
    hits.push({ key: m[1].toUpperCase(), start: m.index, body: marker.lastIndex });
  }
  if (hits.length === 0) return { plain: line, ac: [], q: [] };

  const ac: string[] = [];
  const q: string[] = [];
  const plainParts: string[] = [];
  hits.forEach((hit, i) => {
    if (i === 0) {
      const before = line.slice(0, hit.start).trim();
      if (before) plainParts.push(before);
    }
    const end = i + 1 < hits.length ? hits[i + 1].start : line.length;
    const body = line.slice(hit.body, end).trim();
    if (!body) return;
    if (hit.key === 'AC') ac.push(body);
    else q.push(body);
  });

  return { plain: plainParts.join(' ').trim(), ac, q };
}

function parseMetaLine(text: string): { meta: Record<string, string>; labels: string[] } {
  const meta: Record<string, string> = {};
  const labels: string[] = [];
  const chunks = text.split(/[·•|]/).map(c => c.trim()).filter(Boolean);
  if (chunks.length === 0) return { meta, labels };

  for (const chunk of chunks) {
    const colon = chunk.match(/^([^:{}[\]]{1,28}):\s*(.+)$/);
    if (colon) {
      const key = colon[1].trim();
      const known = KNOWN_META.includes(key.toLowerCase());
      if (known || chunks.length > 1) {
        meta[key] = colon[2].trim();
        continue;
      }
    }
    const spaced = chunk.match(/^([A-Za-z][A-Za-z -]{1,20})\s+(\S.*)$/);
    if (spaced && KNOWN_META.includes(spaced[1].trim().toLowerCase())) {
      meta[spaced[1].trim()] = spaced[2].trim();
      continue;
    }
    labels.push(chunk);
  }

  return { meta, labels };
}

export function parseNotes(notes?: string | null): ParsedNotes {
  const result: ParsedNotes = {
    overview: [],
    meta: {},
    labels: [],
    sections: [],
    subtasks: [],
    acceptanceCriteria: [],
    rejectionCriteria: [],
    testScenarios: [],
    dataModel: [],
    apiEndpoints: [],
    referenceNotes: [],
    verification: [],
    openQuestions: [],
    checklist: { total: 0, done: 0, remaining: 0 },
  };

  if (!notes || !notes.trim()) return result;

  let current: NoteSection | null = null;

  for (const raw of notes.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/^(-{3,}|_{3,}|\*{3,})$/.test(line)) continue;

    const title = headingOf(line);
    if (title) {
      current = { title, key: normalizeKey(title), items: [] };
      result.sections.push(current);
      continue;
    }

    if (!current) {
      const { plain, ac, q } = splitMarkers(line);
      result.acceptanceCriteria.push(...ac);
      result.openQuestions.push(...q);
      const text = plain.trim();
      if (!text) continue;
      result.overview.push(text);
      const { meta, labels } = parseMetaLine(text);
      Object.assign(result.meta, meta);
      result.labels.push(...labels);
      continue;
    }

    current.items.push(parseItem(line));
  }

  for (const section of result.sections) {
    switch (section.key) {
      case 'overview':
        for (const item of section.items) {
          result.overview.push(item.text);
          const { meta, labels } = parseMetaLine(item.text);
          Object.assign(result.meta, meta);
          result.labels.push(...labels);
        }
        break;
      case 'subtasks':
        result.subtasks.push(...section.items.map(i => ({ text: i.text, done: !!i.done })));
        break;
      case 'acceptanceCriteria':
        result.acceptanceCriteria.push(...section.items.map(i => i.text));
        break;
      case 'rejectionCriteria':
        result.rejectionCriteria.push(...section.items.map(i => i.text));
        break;
      case 'testScenarios':
        result.testScenarios.push(...section.items.map(i => i.text));
        break;
      case 'dataModel':
        result.dataModel.push(...section.items.map(i => i.data ?? i.text));
        break;
      case 'apiEndpoints':
        result.apiEndpoints.push(...section.items.map(i => i.data ?? i.text));
        break;
      case 'referenceNotes':
        result.referenceNotes.push(...section.items.map(i => i.text));
        break;
      case 'verification':
        result.verification.push(...section.items.map(i => i.text));
        break;
      case 'openQuestions':
        result.openQuestions.push(...section.items.map(i => i.text));
        break;
      default:
        break;
    }
  }

  const checkable = result.sections.flatMap(s => s.items).filter(i => i.done !== undefined);
  result.checklist = {
    total: checkable.length,
    done: checkable.filter(i => i.done).length,
    remaining: checkable.filter(i => !i.done).length,
  };

  return result;
}
