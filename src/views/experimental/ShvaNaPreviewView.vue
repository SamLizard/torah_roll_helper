<template>
  <v-container class="shva-preview py-6" :class="`font-${fontKey}`">
    <h1 class="text-h5 mb-1">
      Shva Na preview (experimental, dev only)
    </h1>
    <p class="text-body-2 text-medium-emphasis mb-4">
      U+05C8 annotations generated from MAM-basics SDS. The original JSON is used unless
      the annotation switch is enabled. This page is registered only in development.
    </p>

    <v-row class="align-center mb-4" dense>
      <v-col cols="12" sm="3">
        <v-select
          v-model="layoutKey"
          :items="layoutOptions"
          label="Layout"
          density="compact"
          hide-details
        />
      </v-col>
      <v-col cols="6" sm="2">
        <v-text-field
          v-model.number="page"
          type="number"
          :min="1"
          :max="pageCount"
          label="Page"
          density="compact"
          hide-details
          @blur="clampPage"
        />
      </v-col>
      <v-col cols="6" sm="3" class="d-flex ga-2">
        <v-btn variant="tonal" :disabled="page <= 1" @click="page -= 1">
          Previous
        </v-btn>
        <v-btn variant="tonal" :disabled="page >= pageCount" @click="page += 1">
          Next
        </v-btn>
      </v-col>
      <v-col cols="12" sm="4">
        <v-switch
          v-model="annotationsEnabled"
          color="primary"
          label="Show U+05C8 annotations"
          hide-details
        />
      </v-col>
      <v-col cols="12" sm="4">
        <v-select
          v-model="fontKey"
          :items="fontOptions"
          label="Font"
          density="compact"
          hide-details
        />
      </v-col>
    </v-row>

    <div class="text-caption text-medium-emphasis mb-2">
      Page {{ page }} / {{ pageCount }}
      <span v-if="pageRef">
        — real_db ref: {{ pageRef.book }}:{{ pageRef.chapter }}:{{ pageRef.verse }}
      </span>
      — U+05C8 in annotated page: {{ annotatedMarks }}
    </div>

    <v-row>
      <v-col cols="12" md="6">
        <h2 class="text-subtitle-1 mb-2">Original ({{ fontLabel }})</h2>
        <TikkunPreviewLine
          :active="true"
          :columns="originalColumns"
          :is-petucha="isPetucha"
          :uses-regular-box-width="usesRegularBoxWidth"
        />
      </v-col>
      <v-col cols="12" md="6">
        <h2 class="text-subtitle-1 mb-2">
          {{ annotationsEnabled ? `Annotated (U+05C8, ${fontLabel})` : 'Annotations off — original' }}
        </h2>
        <TikkunPreviewLine
          :active="true"
          :columns="previewColumns"
          :is-petucha="isPetucha"
          :uses-regular-box-width="usesRegularBoxWidth"
        />
      </v-col>
    </v-row>

    <v-expansion-panels class="mt-4">
      <v-expansion-panel title="Unicode inspection (first word)">
        <v-expansion-panel-text>
          <div class="text-body-2 mb-2">
            <strong>Original:</strong> {{ firstWord.original }}
          </div>
          <code class="d-block mb-3 unicode-line">{{ firstWord.originalCodePoints }}</code>
          <div class="text-body-2 mb-2">
            <strong>Annotated:</strong> {{ firstWord.annotated }}
          </div>
          <code class="d-block unicode-line">{{ firstWord.annotatedCodePoints }}</code>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>
  </v-container>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import TikkunPreviewLine from '@/components/TikkunPreviewLine.vue';
import { toPreviewColumns } from '@/composables/firstLineSearch';
import { stripShvaNa } from '@/composables/utils';
import original226 from '@/data/226/page_first_lines.json';
import original245 from '@/data/245/page_first_lines.json';
import original248 from '@/data/248/page_first_lines.json';
import realDb226 from '@/data/226/real_db.json';
import realDb245 from '@/data/245/real_db.json';
import realDb248 from '@/data/248/real_db.json';
import annotated226 from '@/data/226/page_first_lines.json';
import annotated245 from '@/data/245/page_first_lines.json';
import annotated248 from '@/data/248/page_first_lines.json';
import type { RealDb } from '@/types';

type PageFirstLine = string[][];

const generatedData: Record<string, PageFirstLine[]> = {
  '226': annotated226 as PageFirstLine[],
  '245': annotated245 as PageFirstLine[],
  '248': annotated248 as PageFirstLine[],
};
const originalData: Record<string, PageFirstLine[]> = {
  '226': (annotated226 as PageFirstLine[]).map((page) =>
    page.map((column) => column.map(stripShvaNa))),
  '245': (annotated245 as PageFirstLine[]).map((page) =>
    page.map((column) => column.map(stripShvaNa))),
  '248': (annotated248 as PageFirstLine[]).map((page) =>
    page.map((column) => column.map(stripShvaNa))),
};
const realDbs: Record<string, RealDb> = {
  '226': realDb226 as RealDb,
  '245': realDb245 as RealDb,
  '248': realDb248 as RealDb,
};

const layoutOptions = [
  { title: '226 pages', value: '226' },
  { title: '245 pages', value: '245' },
  { title: '248 pages', value: '248' },
];
const fontOptions = [
  { title: 'Taamey D', value: 'taamey' },
  { title: 'ShlomosemiStam (regular app font)', value: 'regular' },
  { title: 'Torah Roll Shlomo SemiStam (production)', value: 'production' },
];

const layoutKey = ref('245');
const fontKey = ref('taamey');
const page = ref(1);
const annotationsEnabled = ref(false);

const fontLabel = computed(() => {
  if (fontKey.value === 'taamey') return 'Taamey D';
  if (fontKey.value === 'production') return 'Torah Roll Shlomo SemiStam';
  return 'ShlomosemiStam';
});
const pageCount = computed(() => originalData[layoutKey.value].length);
const originalRecord = computed(() => originalData[layoutKey.value][page.value - 1] ?? []);
const annotatedRecord = computed(() =>
  annotationsEnabled.value
    ? generatedData[layoutKey.value][page.value - 1] ?? []
    : originalRecord.value
);

const pageRef = computed(() => {
  const books = realDbs[layoutKey.value];
  for (let bookIndex = 0; bookIndex < books.length; bookIndex += 1) {
    const entry = books[bookIndex].find(([, , entryPage]) => entryPage === page.value);
    if (entry) return { book: bookIndex + 1, chapter: entry[0], verse: entry[1] };
  }
  return null;
});

const annotatedMarks = computed(() =>
  annotatedRecord.value.flat(2).join('').split('\u05C8').length - 1
);

const isPetucha = computed(() =>
  originalRecord.value.some((column) => column.some((fragment) => fragment.includes('#(פ)')))
);
const usesRegularBoxWidth = computed(() =>
  originalRecord.value.some((column) => column.length > 1)
);

// Same display transformations as PagePreviewDialog (annotated/with-nikud path).
const NUN_HAFUCHA = '׆';
const ketiv = (text: string) =>
  text
    .replace('#(פ)', '')
    .replace(`(${NUN_HAFUCHA})#`, `${NUN_HAFUCHA} `)
    .replace(`#(${NUN_HAFUCHA})`, ` ${NUN_HAFUCHA}`)
    .split(' ')
    .map((maqafSeparatedWord) =>
      maqafSeparatedWord
        .split('־')
        .map((word) => {
          const parts = word.split('#');
          return parts.length <= 1 ? parts[0] : parts.slice(1).join('־');
        })
        .join('־')
    )
    .join(' ')
    .replace(/\[/g, '{')
    .replace(/\]/g, '}');

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatFragment = (text: string) =>
  escapeHtml(ketiv(text))
    .replace(/[{]/g, '<span class="ktiv-kri">')
    .replace(/[}]/g, '</span>')
    .trim();

const formatRecord = (record: PageFirstLine) =>
  toPreviewColumns(record).map((column) => column.map((fragment) => formatFragment(fragment)));

const originalColumns = computed(() => formatRecord(originalRecord.value));
const previewColumns = computed(() => formatRecord(annotatedRecord.value));

const codePoints = (text: string) =>
  Array.from(text)
    .map((char) => `U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`)
    .join(' ');

const firstWordOf = (record: PageFirstLine) =>
  record.flat(2).join(' ').trim().split(/\s+/u)[0] ?? '';

const firstWord = computed(() => {
  const original = firstWordOf(originalRecord.value);
  const annotated = firstWordOf(annotatedRecord.value);
  return {
    original,
    annotated,
    originalCodePoints: codePoints(original),
    annotatedCodePoints: codePoints(annotated),
  };
});

const clampPage = () => {
  if (!Number.isFinite(page.value)) page.value = 1;
  page.value = Math.min(pageCount.value, Math.max(1, Math.round(page.value)));
};

watch(layoutKey, () => {
  page.value = 1;
});
</script>

<style>
@font-face {
  font-family: 'TaameyD';
  src: url('../../assets/fonts/Taamey_D.woff2') format('woff2');
  font-display: swap;
}

@font-face {
  font-family: 'ShlomosemiStam';
  src: url('../../assets/fonts/ShlomosemiStam.ttf') format('truetype');
  font-display: swap;
}
</style>

<style scoped>
.shva-preview.font-taamey :deep(.tikkun-preview-line-content) {
  font-family: 'TaameyD', serif !important;
}

.shva-preview.font-regular :deep(.tikkun-preview-line-content) {
  font-family: 'ShlomosemiStam', serif !important;
}

.shva-preview.font-production :deep(.tikkun-preview-line-content) {
  font-family: 'Torah Roll Shlomo SemiStam', serif !important;
}

.unicode-line {
  white-space: pre-wrap;
  word-break: break-word;
  direction: ltr;
  text-align: left;
}
</style>
