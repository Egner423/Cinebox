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
