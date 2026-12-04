// minimal — ESLint pravidla design systému (flat config, ESLint 9+).
// Použití v eslint.config.js projektu:
//   import minimal from './src/minimal/eslint/index.mjs';
//   export default [...ostatní, ...minimal()];
// Výjimku povol jen komentářem se zdůvodněním:
//   // eslint-disable-next-line no-restricted-imports -- Progress: skladník podle něj vidí, kolik zbývá naskladnit
import tseslint from 'typescript-eslint';
import plugin from './plugin.mjs';

const why = {
  table: 'Použij DataTable z @/minimal – drží styl, stránkování a součty z celé sady dat.',
  stats: 'Statistika/graf jen když zadání jmenuje, kdo se na číslo dívá a co podle něj udělá. Pak eslint-disable-next-line se zdůvodněním.',
  card: 'Oddíl dělá Section z @/minimal (nadpis a čára), ne Card.',
  tag: 'Stav je text: StatusText z @/minimal. Barevné štítky v tabulce křičí.',
  tooltip: 'Co je důležité, je vidět: napiš to jako text (popisek, nápověda pod polem, důvod vedle tlačítka).',
  noTask: 'Ve finanční aplikaci nemá úkol.',
  steps: 'Formulář, který se vejde na obrazovku, nedělíme do kroků. Průvodce jen se zdůvodněním (eslint-disable).',
};

export default function minimal({ files = ['src/**/*.{ts,tsx,js,jsx}'], ignores = ['src/minimal/**'] } = {}) {
  return [
    {
      files,
      ignores,
      languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
      plugins: { minimal: plugin },
      rules: {
        'minimal/one-primary-button': 'error',
        'no-restricted-imports': ['error', {
          paths: [
            { name: 'antd', importNames: ['Table'], message: why.table },
            { name: 'antd', importNames: ['Statistic', 'Progress'], message: why.stats },
            { name: 'antd', importNames: ['Card'], message: why.card },
            { name: 'antd', importNames: ['Tag', 'Badge'], message: why.tag },
            { name: 'antd', importNames: ['Tooltip'], message: why.tooltip },
            { name: 'antd', importNames: ['Avatar', 'Carousel', 'Tour', 'FloatButton', 'Watermark', 'Timeline', 'Rate'], message: why.noTask },
            { name: 'antd', importNames: ['Steps'], message: why.steps },
          ],
          patterns: [
            { group: ['@ant-design/charts', '@ant-design/plots', 'recharts', 'chart.js', 'echarts', 'echarts-for-react'], message: why.stats },
            { group: ['@ant-design/pro-*'], message: 'ProComponents startují s dashboardem, který nikdo nechtěl. Skládej z @/minimal a antd.' },
          ],
        }],
        'no-restricted-syntax': ['error',
          { selector: "JSXAttribute[name.name='bordered']", message: 'bordered nepoužívat: žádná svislá mřížka ani rámečky. Oddělení dělá vodorovná čára.' },
          { selector: "JSXElement[openingElement.name.name=/^(Modal|Drawer)$/] JSXElement[openingElement.name.name='DataTable']", message: 'Tabulka dostává celou šířku stránky – nikdy do Modal ani Drawer.' },
          { selector: "JSXAttribute[name.name='style'] Property[key.name=/^(color|background|backgroundColor|fontSize|fontWeight|fontFamily|lineHeight|boxShadow|borderRadius)$/]", message: 'Barvy, písmo, stíny a rohy nastavuje téma minimal. Inline je nepřepisuj (šířka a rozložení jsou v pořádku).' },
          { selector: "NewExpression[callee.name='Date'][arguments.length=1]", message: "Datum parsuj přes dayjs: new Date('2026-12-04') je půlnoc UTC a v části světa ukáže předchozí den." },
          { selector: "CallExpression[callee.name='parseFloat'], CallExpression[callee.object.name='Number'][callee.property.name='parseFloat']", message: 'Částky nepřeváděj na float. Počítej přes sumAmounts / multiplyAmount / vatBreakdown z @/minimal.' },
          { selector: "CallExpression[callee.property.name=/^(toFixed|toLocaleString|toLocaleDateString)$/]", message: 'Formátuj přes formatAmount / formatMoney / formatDate z @/minimal (česká pravidla, pravé minus, nezlomitelné mezery).' },
        ],
      },
    },
  ];
}
