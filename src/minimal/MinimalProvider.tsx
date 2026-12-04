// minimal — obal celé aplikace: téma, čeština, dayjs, App (message, modal) a CSS doplňky.
import { useMemo, type ReactNode } from 'react';
import { App, ConfigProvider } from 'antd';
import csCZ from 'antd/locale/cs_CZ';
import dayjs from 'dayjs';
import 'dayjs/locale/cs';
import { minimalDarkTheme, minimalTheme } from './theme';
import { minimalCss } from './styles';
import { cssVariables, type ColorMode } from './tokens';

dayjs.locale('cs');

/**
 * <MinimalProvider> obalí celou aplikaci jednou, v kořeni.
 * Písma importuj v hlavním souboru aplikace (npm i @fontsource/ibm-plex-sans @fontsource/ibm-plex-mono):
 *   import '@fontsource/ibm-plex-sans/400.css'; …/500.css; …/600.css
 *   import '@fontsource/ibm-plex-mono/400.css';
 */
export function MinimalProvider({ mode = 'light', children }: { mode?: ColorMode; children: ReactNode }) {
  const css = useMemo(() => `${cssVariables(mode)}\n${minimalCss}`, [mode]);
  return (
    <ConfigProvider theme={mode === 'dark' ? minimalDarkTheme : minimalTheme} locale={csCZ} componentSize="middle">
      {/* dangerouslySetInnerHTML: React 18 při SSR escapuje uvozovky a > uvnitř <style>; CSS je naše konstanta. */}
      <style data-minimal="" dangerouslySetInnerHTML={{ __html: css }} />
      <App className="mn-root">{children}</App>
    </ConfigProvider>
  );
}
