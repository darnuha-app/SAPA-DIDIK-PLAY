import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {
  buildLicenseCodesCsv,
  computeStorageMeter,
  formatCodesForWhatsApp,
  generateLicenseCodeBatch,
} from './adminLogic';

describe('Stage 1D Root Admin Pure Logic (License Factory, CSV Safety, Storage Meter)', () => {
  it('generates unique SPD-XXXX-XXXX license codes without ambiguous O/0/I/1 characters', () => {
    const batch = generateLicenseCodeBatch({
      count: 25,
      existingCodes: ['SPD-AAAA-BBBB'],
    });
    assert.equal(batch.length, 25);
    assert.equal(new Set(batch).size, 25);
    for (const code of batch) {
      assert.match(code, /^SPD-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
      assert.notEqual(code, 'SPD-AAAA-BBBB');
    }
  });

  it('formats WhatsApp delivery list cleanly and neutralizes CSV formula injection for Mayar/Lynk.id export', () => {
    const sample = [
      {
        code: 'SPD-ABCD-2345',
        license_tier: 'pro' as const,
        plan_type: 'semester' as const,
        plan_label: 'PRO Semester',
        duration_days: 180,
        status: 'unused' as const,
        batch_label: '=SUM(A1:A2)',
      },
    ];

    const wa = formatCodesForWhatsApp(sample);
    assert.match(wa, /SPD-ABCD-2345/);
    assert.match(wa, /PRO · 180 hari/);

    const csv = buildLicenseCodesCsv(sample);
    assert.match(csv, /^code,tier,plan_type,plan_label,duration_days,status,batch_label/);
    assert.match(csv, /'=SUM\(A1:A2\)/);
  });

  it('computes audio storage meter accurately vs 1024 MB Supabase Free Tier quota', () => {
    const nominal = computeStorageMeter(100 * 1024 * 1024);
    assert.equal(nominal.usedMB, 100);
    assert.equal(nominal.quotaMB, 1024);
    assert.equal(nominal.status, 'nominal');

    const warning = computeStorageMeter(720 * 1024 * 1024);
    assert.equal(warning.status, 'warning');

    const critical = computeStorageMeter(920 * 1024 * 1024);
    assert.equal(critical.status, 'critical');
  });
});
