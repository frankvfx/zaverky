// minimal — téma pro Ant Design 5 i 6. Hodnoty bere z tokens.ts (generováno z tokens.json).
// Hustotu nastavujeme přímo tokeny (ne compactAlgorithm): tělo 14 px, tabulka 13 px,
// ovládací prvky 32 px, řádek tabulky (size="small") cca 28 px.
// Co tokeny Antu neumí (silné čáry, 12px záhlaví, značka stavu), dodává styles.ts přes MinimalProvider.
import { theme, type ThemeConfig } from 'antd';
import { colors, fontFamily, textStyles, type ColorMode } from './tokens';

function makeTheme(mode: ColorMode): ThemeConfig {
  const c = colors[mode];
  return {
    algorithm: mode === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      // Barvy: ink na paper, jediný akcent action, stavové barvy jen pro stav
      colorPrimary: c.action,
      colorInfo: c.action,
      colorLink: c.action,
      colorSuccess: c.positive,
      colorWarning: c.warning,
      colorError: c.negative,
      colorTextBase: c.ink,
      colorBgBase: c.paper,
      colorText: c.ink,
      colorTextHeading: c.ink,
      colorTextSecondary: c['ink-muted'],
      colorTextTertiary: c['ink-subtle'],
      colorTextDescription: c['ink-subtle'],
      colorBorder: c['control-border'],
      colorBorderSecondary: c.rule,
      colorSplit: c.rule,
      colorBgLayout: c.paper,
      colorBgContainer: c.paper,
      colorFillAlter: c['paper-sunken'],
      colorErrorBg: c['negative-soft'],
      colorSuccessBg: c['positive-soft'],
      colorWarningBg: c['warning-soft'],
      colorInfoBg: c['row-selected'],

      // Písmo
      fontFamily: fontFamily.sans,
      fontFamilyCode: fontFamily.mono,
      fontSize: textStyles.body.fontSize,
      fontSizeHeading1: textStyles.title.fontSize,
      fontSizeHeading2: textStyles.heading.fontSize,
      fontSizeHeading3: textStyles.heading.fontSize,
      fontSizeHeading4: textStyles.body.fontSize,
      fontSizeHeading5: textStyles.body.fontSize,

      // Tvar a rozměry
      borderRadius: 2,
      borderRadiusXS: 2,
      borderRadiusSM: 2,
      borderRadiusLG: 4,
      controlHeight: 32,

      // Žádné stíny (kromě vyskakovacích nabídek), žádné animace
      boxShadow: 'none',
      boxShadowSecondary: mode === 'dark' ? '0 2px 8px rgba(0,0,0,0.6)' : '0 2px 8px rgba(0,0,0,0.12)',
      boxShadowTertiary: 'none',
      motion: false,
    },
    components: {
      Table: {
        headerBg: c['paper-sunken'],
        headerColor: c['ink-muted'],
        headerSplitColor: 'transparent', // bez svislých čar v záhlaví
        headerBorderRadius: 0,
        borderColor: c.rule,
        rowHoverBg: c['row-hover'],
        rowSelectedBg: c['row-selected'],
        rowSelectedHoverBg: c['row-selected'],
        footerBg: c['paper-sunken'],
        footerColor: c.ink,
        bodySortBg: c.paper, // seřazený sloupec nepodbarvujeme
        cellFontSize: textStyles.cell.fontSize,
        cellFontSizeSM: textStyles.cell.fontSize,
        cellPaddingBlockSM: 4,
        cellPaddingInlineSM: 8,
        cellPaddingBlockMD: 8,
        cellPaddingInlineMD: 8,
      },
      Button: {
        primaryShadow: 'none',
        defaultShadow: 'none',
        dangerShadow: 'none',
        fontWeight: 500,
      },
    },
  };
}

export const minimalTheme = makeTheme('light');
export const minimalDarkTheme = makeTheme('dark');
