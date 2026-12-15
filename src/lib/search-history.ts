// Histórico de buscas: fica só no aparelho (localStorage), nada vai para o servidor.
const KEY = "cinebox:buscas";
const MAX = 8;

export function readSearches(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function addSearch(q: string) {
  const term = q.trim().slice(0, 80);
  if (term.length < 2) return;
  try {
    const rest = readSearches().filter((x) => x.toLowerCase() !== term.toLowerCase());
    localStorage.setItem(KEY, JSON.stringify([term, ...rest].slice(0, MAX)));
  } catch {
    /* sem armazenamento: ignora */
  }
}

export function clearSearches() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignora */
  }
}
