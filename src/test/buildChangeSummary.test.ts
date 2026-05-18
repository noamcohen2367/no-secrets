import { describe, it, expect } from 'vitest';
import { buildChangeSummary } from '../utils/buildChangeSummary';

describe('buildChangeSummary', () => {
  it('רשימה ריקה — מחזיר string ריק', () => {
    expect(buildChangeSummary([])).toBe('');
  });

  it('שינוי בודד — מחזיר string ישיר', () => {
    expect(buildChangeSummary([{ label: 'סטטוס', value: 'תוחקר' }])).toBe('עודכן סטטוס - תוחקר');
  });

  it('שני שינויים — מופרדים ב-ו ללא פסיק', () => {
    const result = buildChangeSummary([
      { label: 'סטטוס', value: 'תוחקר' },
      { label: 'גורם מטפל', value: 'שב"כ' },
    ]);
    expect(result).toBe('עודכן סטטוס - תוחקר ועודכן גורם מטפל - שב"כ');
  });

  it('שלושה שינויים — פסיק בין הראשונים, ו לפני האחרון', () => {
    const result = buildChangeSummary([
      { label: 'סטטוס', value: 'תוחקר' },
      { label: 'גורם מטפל', value: 'שב"כ' },
      { label: 'תאריך ראיון', value: '01/06/2025' },
    ]);
    expect(result).toBe('עודכן סטטוס - תוחקר, עודכן גורם מטפל - שב"כ ועודכן תאריך ראיון - 01/06/2025');
  });

  it('ערך עם מרכאות — נכנס כמו שהוא', () => {
    const result = buildChangeSummary([{ label: 'גורם מטפל', value: 'דסק צה"ל' }]);
    expect(result).toBe('עודכן גורם מטפל - דסק צה"ל');
  });
});
