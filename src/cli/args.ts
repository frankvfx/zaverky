/** Minimalistický parser argumentů: pozice + --prepinac [hodnota]. */
export function parseArgs(argv = process.argv.slice(2), flagsWithValue: string[] = []) {
  const positional: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith("--")) {
      const name = a.slice(2);
      if (flagsWithValue.includes(name)) {
        const v = argv[++i];
        if (v === undefined) die(`Přepínač --${name} potřebuje hodnotu.`);
        flags[name] = v;
      } else flags[name] = true;
    } else positional.push(a);
  }
  return { positional, flags };
}

export function die(msg: string): never {
  console.error(`Chyba: ${msg}`);
  process.exit(1);
}
