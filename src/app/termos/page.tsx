import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Termos de uso" };

export default function Terms() {
  return (
    <LegalPage title="Termos de uso" updated="17/12/2026">
      <section>
        <h2>1. Aceitação</h2>
        <p>
          Ao criar uma conta ou usar o CINEBOX (site e aplicativo), você concorda com estes termos e com a{" "}
          <Link href="/privacidade" className="text-gold-400 underline">Política de Privacidade</Link>. Se não concordar, não use o serviço.
        </p>
      </section>
      <section>
        <h2>2. O serviço</h2>
        <p>
          O CINEBOX é uma plataforma de filmes e séries. O catálogo e os vídeos disponíveis são publicados pela administração e podem mudar a qualquer momento.
          Informações e imagens de catálogo (sinopses, pôsteres) podem vir do TMDB, que não endossa nem certifica o CINEBOX.
        </p>
      </section>
      <section>
        <h2>3. Conta</h2>
        <ul>
          <li>Você é responsável por manter sua senha em segurança e por tudo o que ocorre na sua conta.</li>
          <li>Cada conta pode ser usada em até 2 aparelhos ao mesmo tempo. A conta é pessoal; não a compartilhe nem a revenda.</li>
          <li>Os dados informados devem ser verdadeiros.</li>
        </ul>
      </section>
      <section>
        <h2>4. Plano Premium e pagamentos</h2>
        <ul>
          <li>O Premium libera o conteúdo exclusivo pelo período do plano escolhido.</li>
          <li>O pagamento é feito por Pix. O Premium é ativado após a confirmação do pagamento, de forma automática (Mercado Pago) ou manual pela administração.</li>
          <li>O acesso expira ao fim do período contratado; não há renovação automática.</li>
          <li>Pedidos de reembolso são analisados caso a caso, conforme a lei (incluindo o Código de Defesa do Consumidor).</li>
        </ul>
      </section>
      <section>
        <h2>5. Uso permitido</h2>
        <p>É proibido:</p>
        <ul>
          <li>copiar, baixar, gravar, redistribuir ou transmitir os vídeos fora do CINEBOX;</li>
          <li>burlar limites de aparelhos, pagamentos ou qualquer proteção do serviço;</li>
          <li>tentar acessar áreas administrativas ou dados de outras pessoas;</li>
          <li>usar o serviço para fins ilegais ou prejudicar o funcionamento da plataforma.</li>
        </ul>
      </section>
      <section>
        <h2>6. Suspensão e encerramento</h2>
        <p>
          A administração pode suspender ou encerrar contas que violem estes termos, com ou sem prazo, sem prejuízo de outras medidas cabíveis.
        </p>
      </section>
      <section>
        <h2>7. Disponibilidade</h2>
        <p>
          Buscamos manter o serviço sempre no ar, mas não garantimos funcionamento ininterrupto. Podem ocorrer manutenções, falhas de internet ou de terceiros.
        </p>
      </section>
      <section>
        <h2>8. Propriedade intelectual</h2>
        <p>
          Marca, layout e software do CINEBOX pertencem aos seus responsáveis. Os conteúdos exibidos pertencem aos respectivos titulares. Se você é titular de direitos e acredita que algum conteúdo foi publicado indevidamente, avise-nos pelo contato abaixo para análise e remoção.
        </p>
      </section>
      <section>
        <h2>9. Alterações</h2>
        <p>Estes termos podem ser atualizados. O uso continuado após a mudança indica concordância com a nova versão.</p>
      </section>
      <section>
        <h2>10. Contato</h2>
        <p>
          Dúvidas, pedidos ou denúncias: use o canal de suporte informado no aplicativo ou na página do Premium. Lei aplicável: legislação brasileira.
        </p>
      </section>
    </LegalPage>
  );
}
