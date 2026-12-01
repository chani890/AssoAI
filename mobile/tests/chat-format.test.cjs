const { test } = require('node:test'); // ✅ 수정
const assert = require('node:assert/strict'); // ✅ 수정
const fs = require('node:fs'); // ✅ 수정
const vm = require('node:vm'); // ✅ 수정
const path = require('node:path'); // ✅ 수정
const ts = require('typescript'); // ✅ 수정
const jsx = (type, props) => ({ type, props }); // ✅ 수정
const box = { exports: {}, require(name) { // ✅ 수정
  if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx, Fragment: 'Fragment' }; // ✅ 수정
  if (name === 'react-native') return { Text: 'Text', View: 'View', ScrollView: 'ScrollView', Pressable: 'Pressable', StyleSheet: { create: value => value } }; // ✅ 수정
  if (name === '@/constants/theme') return { colors: { primary: 'green' }, radius: {} }; // ✅ 수정
  return {}; // ✅ 수정
} }; // ✅ 수정
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../components/ChatBubble.tsx'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText, box); // ✅ 수정
const parse = value => JSON.parse(JSON.stringify(box.parseAssistantBlocks(value))); // ✅ 수정
test('headings, bullets and dividers become styled blocks without literal markers', () => { // ✅ 수정
  assert.deepEqual(parse('### 1학기 행사\n- **졸업식**: 2월 20일\n- MT: 4월 4~5일\n\n---\n## 2학기 행사\n* 졸업작품전시회'), [ // ✅ 수정
    { type: 'heading', text: '1학기 행사' }, { type: 'bullets', items: ['**졸업식**: 2월 20일', 'MT: 4월 4~5일'] }, { type: 'divider' }, { type: 'heading', text: '2학기 행사' }, { type: 'bullets', items: ['졸업작품전시회'] } // ✅ 수정
  ]); // ✅ 수정
  const heading = box.StructuredAiContent({ text: '## 행사 준비', onOpenSource() {} }).props.children[0]; // ✅ 수정
  assert.equal(heading.props.children, '행사 준비'); assert.equal(heading.props.style.color, 'green'); // ✅ 수정
}); // ✅ 수정
test('tables, clickable sources and numbered preparations keep their structured rendering', () => { // ✅ 수정
  assert.deepEqual(parse('| 항목 | 금액 |\n| --- | ---: |\n| MT | 4,000,000원 |\n\n1. 장소 예약\n2. 물품 확인\n\n출처: 운영계획.txt, 준비회의록.txt'), [ // ✅ 수정
    { type: 'table', headers: ['항목', '금액'], rows: [['MT', '4,000,000원']] }, { type: 'steps', items: ['장소 예약', '물품 확인'] }, { type: 'sources', items: ['운영계획.txt', '준비회의록.txt'] } // ✅ 수정
  ]); // ✅ 수정
}); // ✅ 수정
test('paragraphs have spacing while dates and negative balances remain intact', () => { // ✅ 수정
  assert.deepEqual(parse('2026-04-04 ~ 2026-04-05\n\n잔액 -50,000원'), [{ type: 'text', text: '2026-04-04 ~ 2026-04-05' }, { type: 'text', text: '잔액 -50,000원' }]); // ✅ 수정
}); // ✅ 수정
test('inline emphasis displays styled text without asterisks or backticks', () => { // ✅ 수정
  const parts = box.InlineAiText({ text: '**MT 예산**은 `4,000,000원`입니다.' }).props.children; // ✅ 수정
  assert.equal(parts[1].props.children, 'MT 예산'); assert.equal(parts[1].props.style.fontWeight, '700'); assert.equal(parts[3].props.children, '4,000,000원'); // ✅ 수정
}); // ✅ 수정
