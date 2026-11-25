import { SERVICE_EQUIVALENCE, type TeacherHoursRow } from '@unilim-edt/shared';

export interface TeacherHoursDataByYear {
  yearId: number;
  yearName: string;
  rows: TeacherHoursRow[];
}

export interface BuildTeacherHoursCsvOptions {
  filteredWeekNumbers?: number[];
}

export interface BuildTeacherHoursCsvResult {
  headers: string[];
  rows: string[][];
  csvContent: string;
  filename: string;
  totalHoursRows: number;
}

/**
 * Agrège les heures de cours des enseignants par semaine (et par année si multi-années)
 * et génère le contenu CSV formaté pour Excel France (point-virgule et virgule décimale).
 */
export function buildTeacherHoursCsv(
  dataByYear: TeacherHoursDataByYear[],
  options?: BuildTeacherHoursCsvOptions,
): BuildTeacherHoursCsvResult {
  const isMultiYear = dataByYear.length > 1;

  const summary: Record<
    string,
    {
      yearName: string;
      teacher: string;
      week: string;
      cm: number;
      td: number;
      tp: number;
      total: number;
      totalEqTD: number;
    }
  > = {};

  let totalHoursRows = 0;

  for (const yearData of dataByYear) {
    const { yearId, yearName, rows } = yearData;
    for (const ligne of rows) {
      const hours = ligne.durationMinutes / 60;
      if (hours <= 0) continue;

      totalHoursRows++;
      const key = isMultiYear
        ? `${yearId}__${ligne.acronym}__W${ligne.weekNumber}`
        : `${ligne.acronym}__W${ligne.weekNumber}`;

      summary[key] ??= {
        yearName,
        teacher: ligne.acronym,
        week: `S${ligne.weekNumber}`,
        cm: 0,
        td: 0,
        tp: 0,
        total: 0,
        totalEqTD: 0,
      };

      // Équivalent TD (règle de la page Service). Calculé, pas encore écrit dans le CSV.
      if (ligne.courseType === 'CM') {
        summary[key].cm += hours;
        summary[key].totalEqTD += hours * SERVICE_EQUIVALENCE.CM;
      } else if (ligne.courseType === 'TD') {
        summary[key].td += hours;
        summary[key].totalEqTD += hours * SERVICE_EQUIVALENCE.TD;
      } else {
        summary[key].tp += hours;
        summary[key].totalEqTD += hours * SERVICE_EQUIVALENCE[ligne.courseType];
      }

      summary[key].total += hours;
    }
  }

  const headers = isMultiYear
    ? ['Année', 'Enseignant', 'Semaine', 'Heures CM', 'Heures TD', 'Heures TP', 'Total Heures Dues']
    : ['Enseignant', 'Semaine', 'Heures CM', 'Heures TD', 'Heures TP', 'Total Heures Dues'];

  const rows = Object.values(summary).map((item) => {
    const baseRow = [
      `"${item.teacher.replaceAll('"', '""')}"`,
      `"${item.week}"`,
      item.cm.toFixed(2).replace('.', ','),
      item.td.toFixed(2).replace('.', ','),
      item.tp.toFixed(2).replace('.', ','),
      item.total.toFixed(2).replace('.', ','),
    ];
    if (isMultiYear) {
      return [`"${item.yearName.replaceAll('"', '""')}"`, ...baseRow];
    }
    return baseRow;
  });

  const csvContent =
    rows.length > 0
      ? '\uFEFF' + [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\r\n')
      : '';

  let filename = 'heures_enseignants';
  if (isMultiYear) {
    filename += '_multi_annees';
  } else if (dataByYear.length === 1) {
    const cleanYearName = dataByYear[0].yearName.replaceAll(/[^a-zA-Z0-9_-]/g, '_');
    if (cleanYearName) {
      filename += `_${cleanYearName}`;
    }
    if (options?.filteredWeekNumbers && options.filteredWeekNumbers.length > 0) {
      for (const num of options.filteredWeekNumbers) {
        filename += `_S${num}`;
      }
    }
  }
  filename += '.csv';

  return {
    headers,
    rows,
    csvContent,
    filename,
    totalHoursRows,
  };
}
