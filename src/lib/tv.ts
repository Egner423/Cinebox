/**
 * Modo TV: o app Android avisa que está numa TV (Android TV / Google TV / Fire TV) acrescentando "CineboxTV"
 * ao identificador do navegador. Também vale abrir o site com ?tv=1 (teste) e ?tv=0 (desligar).
 * No celular nada muda: sem a marca, o site se comporta como sempre.
 * Este script roda antes da primeira pintura da tela, para não "piscar" o layout errado.
 */
export const TV_INIT_SCRIPT = `(function(){try{var q=location.search,s=localStorage;var off=/[?&]tv=0(&|$)/.test(q);if(off){s.removeItem('cinebox:tv');return}var on=/CineboxTV/i.test(navigator.userAgent)||/[?&]tv=1(&|$)/.test(q)||s.getItem('cinebox:tv')==='1';if(on){s.setItem('cinebox:tv','1');document.documentElement.setAttribute('data-tv','1')}}catch(e){}})();`;

export function isTvMode(): boolean {
  return typeof document !== "undefined" && document.documentElement.hasAttribute("data-tv");
}

/**
 * Navegação por controle remoto dentro de uma área (ex.: os botões do player):
 * move o foco para o botão mais próximo na direção da seta. Se não houver nenhum, não faz nada (nunca "prende" o foco).
 */
export function moveFocus(root: HTMLElement, dir: "up" | "down" | "left" | "right"): boolean {
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || cur === root || !root.contains(cur)) return false;
  const c = cur.getBoundingClientRect();
  const cx = c.left + c.width / 2;
  const cy = c.top + c.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('button, input, a[href], [tabindex="0"]'))) {
    if (el === cur || el === root || (el as HTMLButtonElement).disabled) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
    const dx = r.left + r.width / 2 - cx;
    const dy = r.top + r.height / 2 - cy;
    const ahead = dir === "down" ? dy > 4 : dir === "up" ? dy < -4 : dir === "right" ? dx > 4 : dx < -4;
    if (!ahead) continue;
    if ((dir === "left" || dir === "right") && Math.abs(dy) > 30) continue; // esquerda/direita ficam na mesma linha
    const score = dir === "up" || dir === "down" ? Math.abs(dy) + 2 * Math.abs(dx) : Math.abs(dx) + 2 * Math.abs(dy);
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  if (!best) return false;
  best.focus();
  return true;
}
