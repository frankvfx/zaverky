// minimal — téma pro Ant Design (v5 / v6).
// Použití: <ConfigProvider theme={franksTheme} locale={csCZ}> … </ConfigProvider>
// Hustotu nastavujeme přímo tokeny (ne compactAlgorithm), aby čísla seděla přesně:
// tělo 14 px, tabulka 13 px, ovládací prvky 32 px, řádek tabulky (size="small") cca 28 px.

import { createElement } from 'react';
import { theme, type ThemeConfig } from 'antd';

const font = '"IBM Plex Sans", "Segoe UI", system-ui, sans-serif';
const mono = '"IBM Plex Mono", ui-monospace, Consolas, monospace';

export const franksTheme: ThemeConfig = {
  algorithm: theme.defaultAlgorithm,
  token: {
    // Barvy: černá na bílé, jedna akcentová barva, stavové barvy jen pro stav
    colorPrimary: '#1d4ed8',
    colorInfo: '#1d4ed8',
    colorLink: '#1d4ed8',
    colorSuccess: '#157030',
    colorWarning: '#8a5a00',
    colorError: '#b42318',
    colorTextBase: '#111111',
    colorBgBase: '#ffffff',
    colorText: '#111111',
    colorTextSecondary: '#4f4f4f',
    colorTextTertiary: '#666666',
    colorBorder: '#8a8a8a',          // okraje polí a tlačítek (≥ 3:1)
    colorBorderSecondary: '#dcdcd8', // vlasové čáry mezi řádky
    colorBgLayout: '#ffffff',        // žádné šedé pozadí aplikace
    colorFillAlter: '#f5f5f3',

    // Písmo
    fontFamily: font,
    fontFamilyCode: mono,
    fontSize: 14,

    // Tvar a rozměry
    borderRadius: 2,
    borderRadiusSM: 2,
    borderRadiusLG: 4,
    controlHeight: 32,

    // Žádné stíny, žádné animace navíc
    boxShadow: 'none',
    boxShadowSecondary: '0 2px 8px rgba(0,0,0,0.12)', // jen vyskakovací nabídky
    boxShadowTertiary: 'none',
    wireframe: true,
    motion: false,
  },
  components: {
    Table: {
      headerBg: '#f5f5f3',
      headerColor: '#4f4f4f',
      headerSplitColor: 'transparent', // bez svislých čar v záhlaví
      headerBorderRadius: 0,
      borderColor: '#dcdcd8',
      rowHoverBg: '#f2f4f7',
      rowSelectedBg: '#e6ecfa',
      rowSelectedHoverBg: '#dbe4f8',
      footerBg: '#f5f5f3',
      footerColor: '#111111',
      bodySortBg: '#ffffff',           // seřazený sloupec nepodbarvujeme
      cellFontSizeSM: 13,
      cellPaddingBlockSM: 4,
      cellPaddingInlineSM: 8,
    },
    Button: {
      primaryShadow: 'none',
      defaultShadow: 'none',
      dangerShadow: 'none',
      fontWeight: 500,
    },
    Card: { boxShadowTertiary: 'none' },
  },
};

export const franksDarkTheme: ThemeConfig = {
  ...franksTheme,
  algorithm: theme.darkAlgorithm,
  token: {
    ...franksTheme.token,
    colorPrimary: '#8aaeff',
    colorInfo: '#8aaeff',
    colorLink: '#8aaeff',
    colorSuccess: '#6bcf8a',
    colorWarning: '#e2b14a',
    colorError: '#ff8f85',
    colorTextBase: '#ececec',
    colorBgBase: '#141414',
    colorText: '#ececec',
    colorTextSecondary: '#b0b0b0',
    colorTextTertiary: '#949494',
    colorBorder: '#6e6e6e',
    colorBorderSecondary: '#303030',
    colorBgLayout: '#141414',
    colorFillAlter: '#1b1b1b',
  },
  components: {
    ...franksTheme.components,
    Table: {
      ...franksTheme.components!.Table,
      headerBg: '#1b1b1b',
      headerColor: '#b0b0b0',
      borderColor: '#303030',
      rowHoverBg: '#1f2228',
      rowSelectedBg: '#1c2947',
      rowSelectedHoverBg: '#22325a',
      footerBg: '#1b1b1b',
      footerColor: '#ececec',
      bodySortBg: '#141414',
    },
  },
};

// ---- České formáty čísel a dat ----

const num = new Intl.NumberFormat('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 12450 → "12 450,00"; −1250 → "−1 250,00" (pravé minus, nezlomitelná mezera) */
export function formatAmount(value: number | null | undefined): string {
  if (value == null) return '–';
  return num.format(value).replace(/^-/, '−');
}

/** "2026-12-04" nebo Date → "04.12.2026" (stejná šířka v tabulce) */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '–';
  const d = typeof value === 'string' ? new Date(value) : value;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}

/** Výchozí nastavení číselného sloupce tabulky: vpravo, tabular-nums, záporné červeně */
export const amountColumn = {
  align: 'right' as const,
  render: (v: number | null) =>
    createElement(
      'span',
      { style: { color: v != null && v < 0 ? 'var(--ant-color-error, #b42318)' : undefined } },
      formatAmount(v),
    ),
  onCell: () => ({ style: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' as const } }),
};
