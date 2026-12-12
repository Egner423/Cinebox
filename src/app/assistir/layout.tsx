/** O player ocupa a tela inteira, por cima do cabeçalho, do menu e do rodapé. */
export default function WatchLayout({ children }: LayoutProps<"/assistir">) {
  return <div className="fixed inset-0 z-[60] bg-black">{children}</div>;
}
