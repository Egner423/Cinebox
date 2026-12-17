import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Política de privacidade" };

export default function Privacy() {
  return (
    <LegalPage title="Política de privacidade" updated="17/12/2026">
      <section>
        <h2>1. Quem somos</h2>
        <p>
          O CINEBOX é o controlador dos dados tratados neste serviço, nos termos da Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).
          Veja também os <Link href="/termos" className="text-gold-400 underline">Termos de uso</Link>.
        </p>
      </section>
      <section>
        <h2>2. Dados que coletamos</h2>
        <ul>
          <li><b>Conta:</b> e-mail, nome de usuário e senha (a senha é guardada de forma protegida; nós não a vemos).</li>
          <li><b>Uso:</b> histórico do que você assistiu e onde parou, Minha lista, reações (👍/👎) e buscas recentes.</li>
          <li><b>Aparelhos:</b> nome/tipo do aparelho e data do último acesso, para aplicar o limite de 2 aparelhos.</li>
          <li><b>Pagamentos:</b> plano, valor, status e identificador do Pix. Dados do seu banco ou cartão <u>não</u> passam por nós; o Pix é processado pelo Mercado Pago.</li>
          <li><b>Técnicos:</b> endereço IP e registros de erro, para segurança e funcionamento.</li>
        </ul>
      </section>
      <section>
        <h2>3. Para que usamos</h2>
        <ul>
          <li>criar e manter sua conta e liberar o acesso ao conteúdo;</li>
          <li>confirmar pagamentos e ativar o Premium;</li>
          <li>continuar de onde você parou e recomendar títulos;</li>
          <li>prevenir fraudes, abusos e compartilhamento indevido da conta;</li>
          <li>cumprir obrigações legais.</li>
        </ul>
      </section>
      <section>
        <h2>4. Com quem compartilhamos</h2>
        <p>Não vendemos seus dados. Usamos prestadores que tratam dados apenas para operar o serviço:</p>
        <ul>
          <li>Supabase (banco de dados e login);</li>
          <li>Vercel (hospedagem do site);</li>
          <li>Bunny.net (entrega dos vídeos);</li>
          <li>Mercado Pago (processamento do Pix);</li>
          <li>TMDB (apenas imagens e informações de filmes; nenhum dado seu é enviado).</li>
        </ul>
        <p>Alguns desses prestadores podem armazenar dados fora do Brasil, com medidas de segurança adequadas.</p>
      </section>
      <section>
        <h2>5. Por quanto tempo guardamos</h2>
        <p>
          Enquanto sua conta existir. Ao excluí-la, removemos ou anonimizamos seus dados, exceto os que precisamos manter por obrigação legal (por exemplo, registros de pagamento).
        </p>
      </section>
      <section>
        <h2>6. Seus direitos</h2>
        <p>
          Você pode pedir: confirmação de que tratamos seus dados, acesso, correção, exclusão, portabilidade e informação sobre compartilhamento, além de revogar consentimentos.
          Para isso, use o canal de suporte informado no aplicativo.
        </p>
      </section>
      <section>
        <h2>7. Segurança</h2>
        <p>
          Usamos conexão criptografada (HTTPS), controle de acesso por conta e senhas protegidas. Nenhum sistema é 100% seguro, mas trabalhamos para proteger seus dados.
        </p>
      </section>
      <section>
        <h2>8. Cookies e armazenamento local</h2>
        <p>
          Usamos cookies e armazenamento do aparelho apenas para manter você conectado e lembrar preferências. Não usamos para publicidade de terceiros.
        </p>
      </section>
      <section>
        <h2>9. Crianças e adolescentes</h2>
        <p>O serviço não é direcionado a menores de 12 anos. Menores de 18 devem usá-lo com ciência de um responsável.</p>
      </section>
      <section>
        <h2>10. Mudanças</h2>
        <p>Podemos atualizar esta política. A data de atualização fica no topo desta página.</p>
      </section>
    </LegalPage>
  );
}
