import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  MAX_BANNER_ASSET_BYTES,
  MAX_CATALOG_COMBINED_BYTES,
  MAX_ICON_ASSET_BYTES,
  TUG_PREMIUM_PWA_ASSETS,
} from './assetsPwa';
import {TUG_PREMIUM_GAME_ID, type TugGameState} from './engine';
import {
  buildSessionQuestionReviewItems,
  deriveTugPodiumSummary,
  formatPodiumDurationMmSs,
} from './podiumSummary';

const PLUGIN_DIR = path.resolve(process.cwd(), 'src/plugins/tug-of-war-premium');

function makeMockFinishedState(
  overrides: Partial<TugGameState>,
): Pick<
  TugGameState,
  'winner' | 'position' | 'config' | 'stats' | 'elapsedMs' | 'activePlayerByTeam'
> {
  return {
    winner: 'left',
    position: -5,
    config: {
      teamSize: 4,
      leftTeamName: 'Harimau Merah',
      rightTeamName: 'Elang Biru',
      targetSteps: 5,
      turnMode: 'alternating',
      timerSeconds: 15,
      showExplanation: true,
      difficulty: 'pack',
    },
    stats: {
      leftCorrect: 7,
      rightCorrect: 2,
      correctCount: 9,
      incorrectCount: 1,
      timeoutCount: 0,
      questionsAnswered: 10,
    },
    elapsedMs: 125_000,
    activePlayerByTeam: {left: 3, right: 2},
    ...overrides,
  };
}

test('deriveTugPodiumSummary handles decisive win, early finish, and draw with formatted duration', () => {
  assert.equal(formatPodiumDurationMmSs(0), '00:00');
  assert.equal(formatPodiumDurationMmSs(272), '04:32');

  const leftDecisive = deriveTugPodiumSummary(makeMockFinishedState({}));
  assert.equal(leftDecisive.winner, 'left');
  assert.equal(leftDecisive.isDecisiveWin, true);
  assert.equal(leftDecisive.winnerRibbonLabel, 'SELEBRASI KEMENANGAN');
  assert.equal(leftDecisive.winnerHeading, 'JUARA 1: HARIMAU MERAH');
  assert.equal(leftDecisive.finalPositionLabel, '-5 (Harimau Merah)');
  assert.equal(leftDecisive.stepsDescriptor, '5 (Menang Telak)');
  assert.equal(leftDecisive.durationFormatted, '02:05');
  assert.equal(leftDecisive.mvpHighlightLabel, 'Peserta #3 (Harimau Merah)');

  const rightEarly = deriveTugPodiumSummary(
    makeMockFinishedState({
      winner: 'right',
      position: 2,
      elapsedMs: 400, // Clamped >= 1s
      stats: {
        leftCorrect: 1,
        rightCorrect: 3,
        correctCount: 4,
        incorrectCount: 1,
        timeoutCount: 1,
        questionsAnswered: 5,
      },
      activePlayerByTeam: {left: 2, right: 4},
    }),
  );
  assert.equal(rightEarly.isDecisiveWin, false);
  assert.equal(rightEarly.durationSeconds, 1);
  assert.equal(rightEarly.durationFormatted, '00:01');
  assert.equal(rightEarly.winnerHeading, 'JUARA 1: ELANG BIRU');
  assert.equal(rightEarly.finalPositionLabel, '+2 (Elang Biru)');
  assert.equal(rightEarly.mvpHighlightLabel, 'Peserta #4 (Elang Biru)');

  const drawState = deriveTugPodiumSummary(
    makeMockFinishedState({
      winner: 'draw',
      position: 0,
      stats: {
        leftCorrect: 4,
        rightCorrect: 4,
        correctCount: 8,
        incorrectCount: 0,
        timeoutCount: 0,
        questionsAnswered: 8,
      },
    }),
  );
  assert.equal(drawState.winner, 'draw');
  assert.equal(drawState.winnerRibbonLabel, 'SERI SPORTIF & KOMPAK');
  assert.equal(drawState.finalPositionLabel, '0 (Tengah)');
  assert.equal(drawState.mvpHighlightLabel, 'Semua Peserta Hebat');
});

test('buildSessionQuestionReviewItems preserves letter, label, and KaTeX explanation', () => {
  const items = buildSessionQuestionReviewItems([
    {
      id: 'q1',
      tipe: 'pilihan_ganda',
      pertanyaan: 'Hasil dari $12 \\times 5 + 40$ adalah?',
      options: [
        {letter: 'A', label: '90', value: '90'},
        {letter: 'B', label: '100', value: '100'},
      ],
      correctValue: '100',
      pembahasan: 'Perkalian dihitung dulu: $60 + 40 = 100$.',
      visualType: 'none',
      visualContent: '',
      audioType: 'tts',
      audioContent: '',
      enableTts: true,
    },
    {
      id: 'q2',
      tipe: 'boolean',
      pertanyaan: 'Air membeku pada suhu 0°C.',
      options: [
        {letter: 'A', label: 'Benar', value: 'true'},
        {letter: 'B', label: 'Salah', value: 'false'},
      ],
      correctValue: 'true',
      pembahasan: '',
      visualType: 'none',
      visualContent: '',
      audioType: 'tts',
      audioContent: '',
      enableTts: true,
    },
  ]);

  assert.equal(items.length, 2);
  assert.equal(items[0].correctLetter, 'B');
  assert.equal(items[0].correctLabel, '100');
  assert.match(items[0].pembahasan, /60 \+ 40 = 100/);
  assert.equal(items[1].typeLabel, 'Benar / Salah');
  assert.equal(items[1].correctLetter, 'A');
  assert.equal(items[1].correctLabel, 'Benar');
});

test('Bundled assets-pwa WebP files exist and strictly obey < 50 KB / < 150 KB / < 200 KB budgets', () => {
  let cardPlusBannerBytes = 0;

  for (const spec of TUG_PREMIUM_PWA_ASSETS) {
    const absPath = path.resolve(process.cwd(), spec.relativePath);
    assert.equal(
      fs.existsSync(absPath),
      true,
      `Missing PWA asset file: ${spec.relativePath}`,
    );
    const sizeBytes = fs.statSync(absPath).size;
    assert.ok(sizeBytes > 1024, `${spec.fileName} unexpectedly tiny (${sizeBytes}B)`);
    assert.ok(
      sizeBytes <= spec.maxBytes,
      `${spec.fileName} (${sizeBytes}B) exceeds budget (${spec.maxBytes}B)`,
    );

    if (spec.id === 'thumb_card') {
      assert.ok(sizeBytes <= MAX_ICON_ASSET_BYTES);
      cardPlusBannerBytes += sizeBytes;
    }
    if (spec.id === 'thumb_banner') {
      assert.ok(sizeBytes <= MAX_BANNER_ASSET_BYTES);
      cardPlusBannerBytes += sizeBytes;
    }
  }

  assert.ok(
    cardPlusBannerBytes <= MAX_CATALOG_COMBINED_BYTES,
    `Combined card + banner (${cardPlusBannerBytes}B) exceeds 200 KB budget`,
  );
});

test('Plugin module passes final QA: zero backdrop-blur, zero TODOs, and strict game_id isolation', () => {
  const entries = fs.readdirSync(PLUGIN_DIR);
  const codeFiles = entries.filter(
    (name) => (name.endsWith('.ts') || name.endsWith('.tsx')) && !name.endsWith('.test.ts'),
  );

  assert.ok(codeFiles.length >= 12);

  for (const file of codeFiles) {
    const content = fs.readFileSync(path.join(PLUGIN_DIR, file), 'utf8');
    const codeOnly = content
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    assert.equal(
      /backdrop-blur|backdrop-filter/i.test(codeOnly),
      false,
      `${file} must never use backdrop-blur/backdrop-filter`,
    );
    assert.equal(
      /\/\/\s*TODO\b/i.test(content),
      false,
      `${file} must not contain TODO placeholders`,
    );
    assert.equal(
      /'tug_of_war'|"tug_of_war"/.test(codeOnly),
      false,
      `${file} must stay strictly isolated from free 'tug_of_war' ID`,
    );
  }

  assert.equal(TUG_PREMIUM_GAME_ID, 'tug_of_war_premium');
});
