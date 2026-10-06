const fs = require('fs');
const file = 'apps/web/src/features/timetable/HorizontalTimetableGrid.vue';
let content = fs.readFileSync(file, 'utf8');

// Replace getVerticalLaneForEvent
const getVerticalRegex = /const getVerticalLaneForEvent = \([\s\S]*?(?=const buildDisplayEvents)/m;

const newGetVertical = `const leafGroupRows = computed(() => {
  if (!props.groupRows || props.groupRows.length === 0) return [];
  const leaves = props.groupRows.filter((r) => {
    if (r.type === 'subgroup') return true;
    if (r.type === 'group') {
      const hasSubgroups = props.groupRows!.some(
        (child) => child.type === 'subgroup' && child.name.startsWith(r.name),
      );
      return !hasSubgroups;
    }
    return false;
  });
  if (leaves.length === 0) {
    leaves.push(...props.groupRows.filter((r) => r.type === 'group'));
  }
  return leaves;
});

const getVerticalLaneForEvent = (
  event: EdtEvent,
  allGroupRows: GroupRow[],
): { lane: number; totalLanes: number } => {
  if (!props.groupRows || props.groupRows.length === 0) {
    return { lane: 0, totalLanes: 1 };
  }

  const leaves = leafGroupRows.value;
  const totalLanes = leaves.length;

  const promoRow = props.groupRows.find((r) => r.type === 'promotion');
  if (promoRow && event.cible.includes(promoRow.name)) {
    return { lane: 0, totalLanes };
  }

  let firstMatchIndex = -1;
  let matchCount = 0;
  for (let i = 0; i < leaves.length; i++) {
    const leaf = leaves[i];
    const isMatch = event.cible.some((c) => leaf.name === c || leaf.name.startsWith(c));
    if (isMatch) {
      if (firstMatchIndex === -1) firstMatchIndex = i;
      matchCount++;
    }
  }

  if (firstMatchIndex !== -1) {
    return { lane: firstMatchIndex, totalLanes: matchCount };
  }

  // Fallback
  if (!event.group_id && !event.subgroup_id) {
    return { lane: 0, totalLanes };
  }

  return { lane: 0, totalLanes: 1 };
};

`;

content = content.replace(getVerticalRegex, newGetVertical);
fs.writeFileSync(file, content);
