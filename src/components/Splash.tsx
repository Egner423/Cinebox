/** Abertura do app: logo com brilho dourado. Aparece uma vez por abertura (o script no <head> liga a classe). */
export function Splash() {
  return (
    <div className="cb-splash" aria-hidden="true">
      <div className="cb-splash-logo font-display font-semibold tracking-[0.22em]">
        <span className="text-white">CINE</span>
        <span className="gold-text">BOX</span>
      </div>
    </div>
  );
}

export const SPLASH_SCRIPT = `try{var u=navigator.userAgent,f=/[?&]splash=1/.test(location.search);if((/CineboxApp\\//.test(u)||f)&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&(f||!sessionStorage.getItem('cb:splash'))){sessionStorage.setItem('cb:splash','1');document.documentElement.classList.add('cb-splash-on')}}catch(e){}`;
