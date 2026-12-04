// minimal — vlastní ESLint pravidla, která nejdou zapsat přes no-restricted-*.

/** Nejvýš jedno <Button type="primary"> v souboru (jedna obrazovka = jeden soubor). */
const onePrimaryButton = {
  meta: {
    type: 'problem',
    docs: { description: 'Jedna primární akce na obrazovku.' },
    messages: {
      tooMany:
        'Druhé type="primary" v souboru. Na obrazovce je jedna hlavní akce; ostatní tlačítka jsou výchozí <Button>, Zrušit je type="link".',
    },
    schema: [],
  },
  create(context) {
    let seen = 0;
    return {
      JSXOpeningElement(node) {
        const n = node.name;
        const name = n.type === 'JSXIdentifier' ? n.name : n.type === 'JSXMemberExpression' ? n.property.name : '';
        if (name !== 'Button') return;
        const isPrimary = node.attributes.some(
          (a) => a.type === 'JSXAttribute' && a.name.name === 'type' && a.value?.type === 'Literal' && a.value.value === 'primary',
        );
        if (isPrimary && ++seen > 1) context.report({ node, messageId: 'tooMany' });
      },
    };
  },
};

export default {
  meta: { name: 'eslint-plugin-minimal', version: '2.0.0' },
  rules: { 'one-primary-button': onePrimaryButton },
};
