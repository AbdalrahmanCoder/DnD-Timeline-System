import type { CustomCalendar, Tag, TimelineEvent } from '../types';
import { toEpochTick } from './calendar';

export interface NestedEventNode {
  event: TimelineEvent;
  startTick: number;
  endTick: number;
  durationTicks: number;
  /** Child events visually contained inside this spanning event */
  children: NestedEventNode[];
  /** Relative 0..1 progress start position inside parent span (if nested) */
  relativeStart?: number;
  /** Relative 0..1 progress end position inside parent span (if nested) */
  relativeEnd?: number;
  /** True when event starts inside parent span but continues past parent's end date */
  extendsBeyondParent?: boolean;
  /** Whether nested via explicit parentEventId vs automatic temporal overlap */
  nestedReason?: 'explicit' | 'overlap';
}

/**
 * Organizes chronologically sorted events into a recursive span-nesting tree.
 * An event B is placed inside a spanning event A when:
 *   1. B.parentEventId === A.id (explicit parent link), OR
 *   2. A has an endDate with strictly longer duration than B, and B starts within [A.start, A.end].
 * When multiple spans contain B, the tightest (shortest-duration) enclosing span wins.
 */
export function buildNestedEventTree(
  sortedEvents: TimelineEvent[],
  calendar: CustomCalendar
): NestedEventNode[] {
  const nodes: NestedEventNode[] = sortedEvents.map((event) => {
    const startTick = toEpochTick(event.startDate, calendar);
    const rawEndTick = event.endDate ? toEpochTick(event.endDate, calendar) : startTick;
    const endTick = Math.max(startTick, rawEndTick);
    return {
      event,
      startTick,
      endTick,
      durationTicks: Math.max(0, endTick - startTick),
      children: [],
    };
  });

  const nodeById = new Map(nodes.map((n) => [n.event.id, n]));
  const assignedParent = new Map<string, string>();

  const createsCycle = (childId: string, candidateParentId: string): boolean => {
    if (childId === candidateParentId) return true;
    let cur: string | undefined = candidateParentId;
    const seen = new Set<string>([childId]);
    while (cur) {
      if (seen.has(cur)) return true;
      seen.add(cur);
      cur = assignedParent.get(cur);
    }
    return false;
  };

  for (const node of nodes) {
    let chosenParent: NestedEventNode | undefined;
    let reason: 'explicit' | 'overlap' | undefined;

    // 1. Explicit parentEventId if visible in current filtered list
    if (node.event.parentEventId) {
      const explicit = nodeById.get(node.event.parentEventId);
      if (explicit && !createsCycle(node.event.id, explicit.event.id)) {
        chosenParent = explicit;
        reason = 'explicit';
      }
    }

    // 2. Otherwise check automatic temporal overlap inside spanning events
    if (!chosenParent) {
      const enclosingSpans = nodes.filter((candidate) => {
        if (candidate.event.id === node.event.id) return false;
        if (!candidate.event.endDate || candidate.durationTicks <= 0) return false;
        // Must strictly outlast the child (or contain a point event) so two identical spans don't nest arbitrarily
        if (candidate.durationTicks <= node.durationTicks + 1e-6) return false;
        // Child starts within [candidate.startTick, candidate.endTick]
        const overlapsStart =
          node.startTick >= candidate.startTick - 1e-6 &&
          node.startTick <= candidate.endTick + 1e-6;
        if (!overlapsStart) return false;
        return !createsCycle(node.event.id, candidate.event.id);
      });

      if (enclosingSpans.length > 0) {
        // Pick tightest enclosing span (smallest duration, then earliest start)
        enclosingSpans.sort(
          (a, b) => a.durationTicks - b.durationTicks || a.startTick - b.startTick
        );
        chosenParent = enclosingSpans[0];
        reason = 'overlap';
      }
    }

    if (chosenParent) {
      assignedParent.set(node.event.id, chosenParent.event.id);
      if (chosenParent.durationTicks > 0) {
        const relStart = Math.min(
          1,
          Math.max(0, (node.startTick - chosenParent.startTick) / chosenParent.durationTicks)
        );
        const relEnd = Math.min(
          1,
          Math.max(relStart, (node.endTick - chosenParent.startTick) / chosenParent.durationTicks)
        );
        node.relativeStart = relStart;
        node.relativeEnd = relEnd;
        node.extendsBeyondParent = node.endTick > chosenParent.endTick + 1e-6;
      }
      node.nestedReason = reason;
      chosenParent.children.push(node);
    }
  }

  return nodes.filter((n) => !assignedParent.has(n.event.id));
}

/**
 * Returns true if setting `childTagId.parentTagId = targetParentId`
 * would form a cycle or self-reference.
 */
export function wouldCreateTagCycle(
  childTagId: string,
  targetParentId: string | undefined,
  allTags: Tag[]
): boolean {
  if (!targetParentId) return false;
  if (childTagId === targetParentId) return true;

  const map = new Map(allTags.map((t) => [t.id, t]));
  let current: string | undefined = targetParentId;
  const visited = new Set<string>([childTagId]);

  while (current) {
    if (visited.has(current)) return true;
    visited.add(current);
    current = map.get(current)?.parentTagId;
  }
  return false;
}

/**
 * Returns the ancestor chain of a tag from root down to its immediate parent.
 */
export function getTagAncestors(tagId: string, allTags: Tag[]): Tag[] {
  const map = new Map(allTags.map((t) => [t.id, t]));
  const chain: Tag[] = [];
  const seen = new Set<string>([tagId]);
  let parentId = map.get(tagId)?.parentTagId;

  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);
    const parent = map.get(parentId);
    if (!parent) break;
    chain.unshift(parent);
    parentId = parent.parentTagId;
  }
  return chain;
}

/**
 * Counts all direct and nested descendant tags inside a given tag.
 */
export function countDescendantTags(tagId: string, allTags: Tag[]): number {
  const childrenByParent = new Map<string, Tag[]>();
  for (const t of allTags) {
    if (!t.parentTagId) continue;
    const list = childrenByParent.get(t.parentTagId) ?? [];
    list.push(t);
    childrenByParent.set(t.parentTagId, list);
  }

  let count = 0;
  const stack = [...(childrenByParent.get(tagId) ?? [])];
  const seen = new Set<string>([tagId]);
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (seen.has(cur.id)) continue;
    seen.add(cur.id);
    count++;
    const kids = childrenByParent.get(cur.id);
    if (kids) stack.push(...kids);
  }
  return count;
}
