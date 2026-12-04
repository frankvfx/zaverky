// minimal — potvrzení nevratné akce (vystavit, odeslat, stornovat, smazat, zaúčtovat).
import type { ReactNode } from 'react';
import { App } from 'antd';

export interface ConfirmOptions {
  /** Otázka se slovesem a předmětem: „Vystavit fakturu 2026-000312?“ */
  title: string;
  /** Co se stane, s částkou nebo počtem: „Odběratel dostane fakturu na 15 064,50 Kč e-mailem.“ */
  content?: ReactNode;
  /** Sloveso akce, stejné jako na tlačítku: „Vystavit fakturu“. Nikdy „OK“. */
  okText: string;
  /** Storno a mazání: červené tlačítko a výchozí fokus na Zrušit. */
  danger?: boolean;
}

/** `const confirm = useConfirm(); if (await confirm({...})) …` — vyžaduje <MinimalProvider>. */
export function useConfirm() {
  const { modal } = App.useApp();
  return (o: ConfirmOptions) =>
    new Promise<boolean>((resolve) => {
      modal.confirm({
        title: o.title,
        content: o.content,
        okText: o.okText,
        cancelText: 'Zrušit',
        icon: null,
        okButtonProps: { danger: o.danger },
        autoFocusButton: o.danger ? 'cancel' : 'ok',
        onOk: () => resolve(true),
        onCancel: () => resolve(false),
      });
    });
}
