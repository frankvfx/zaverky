// minimal — kostra obrazovky. Oddíly dělá nadpis a čára, ne Card.
import type { ReactNode } from 'react';
import { Alert, Button, Form, version, type FormProps } from 'antd';

/** Nadpis hlášení: antd 6 má `title`, antd 5 `message`. Použij `{...alertTitle('…')}` u každého Alert. */
export function alertTitle(text: ReactNode): { title?: ReactNode; message?: ReactNode } {
  return parseInt(version, 10) >= 6 ? { title: text } : { message: text };
}

/**
 * Obrazovka: název (jeden na stránku), volitelně stav dokladu, akce vpravo, pod tím bloky.
 * Okraj 16 px, mezi bloky 24 px.
 */
export function Page({ title, status, actions, children }: {
  title: ReactNode;
  /** Stav dokladu vedle názvu, např. <StatusText …/> */
  status?: ReactNode;
  /** Akce obrazovky vpravo od názvu (u seznamu „Nová faktura“). */
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mn-page">
      <header className="mn-page-head">
        <h1 className="mn-page-title">{title}</h1>
        {status}
        {actions && <div className="mn-page-actions">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

/** Oddíl uvnitř obrazovky: nadpis 15 px s vlasovou čarou. */
export function Section({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="mn-section">
      <h2 className="mn-section-title">{title}</h2>
      {children}
    </section>
  );
}

/** Řada tlačítek: primární první, pak sekundární, Zrušit jako odkaz. */
export function Actions({ children }: { children: ReactNode }) {
  return <div className="mn-actions">{children}</div>;
}

/** Řada polí formuláře: mezera 12 px, zalamuje se. Pole bez spodního okraje Form.Item. */
export function Fields({ children }: { children: ReactNode }) {
  return <div className="mn-fields">{children}</div>;
}

/** Panel filtrů nad tabulkou (paper-sunken). Jen filtry, které se opravdu používají. */
export function FilterBar<V = unknown>({ children, className, ...props }: Omit<FormProps<V>, 'children' | 'layout'> & { children: ReactNode }) {
  return (
    <Form layout="inline" colon={false} {...(props as Omit<FormProps, 'children'>)} className={`mn-filters ${className ?? ''}`}>
      {children}
    </Form>
  );
}

/** Chyba načtení: co se stalo, co dělat, a tlačítko pro nový pokus. */
export function LoadError({ what, detail, onRetry }: {
  /** Co se nenačetlo: „Faktury se nepodařilo načíst.“ */
  what: string;
  /** Technická příčina, pokud je srozumitelná. */
  detail?: string;
  onRetry: () => void;
}) {
  return (
    <Alert
      type="error"
      showIcon
      {...alertTitle(what)}
      description={`${detail ? detail + ' ' : ''}Zkontrolujte připojení a zkuste to znovu. Pokud chyba trvá, kontaktujte správce.`}
      action={<Button onClick={onRetry}>Zkusit znovu</Button>}
    />
  );
}
