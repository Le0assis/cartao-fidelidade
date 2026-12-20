# Cartão Fidelidade · Piloto (versão 3)

Cartão fidelidade de carimbos que fica na carteira do celular. Feito para o piloto com 3 a 5 lojas, usando só planos gratuitos: **Vercel** (site), **Supabase** (banco) e **Google Wallet** (carteira).

## Testar no computador (sem conta nenhuma)

Precisa só do Node.js 20 ou mais novo (nodejs.org, versão LTS).

```bash
npm install
npm run dev
```

Abra **http://localhost:3000/admin**. Sem configurar nada, o app usa um banco local na pasta `.dados-local`. Pra zerar tudo, pare o app e apague essa pasta. **Se você testou a versão 1, apague a pasta `.dados-local` antes**: o banco mudou.

Na área do administrador (`/admin`):
1. Veja **todas as lojas**, o total, quanto entra de **mensalidade** no mês, o que está **em atraso** e quais lojas estão **bloqueadas**.
2. **Nova loja**: nome, responsável, prêmio, carimbos, cor, PIN do dono, 1º atendente e mensalidade (os PINs padrão são 1234).
3. Em cada loja: aba **Dados** (editar a loja e trocar o PIN do dono), aba **Mensalidade** (valor, vencimento, marcar pago) e aba **Links e testes** (links com QR, clientes de teste, + carimbo e entregar presentes sem câmera).
4. **Bloquear** a loja: cadastro, cartão dos clientes e app do caixa param até desbloquear. O dono ainda entra no portal e vê o aviso.
5. **Rodar agora** a rotina diária (aniversário e quem sumiu).

A mensalidade de cada mês é criada sozinha (no dia em que o admin é aberto) para as lojas com valor definido. O pagamento é marcado à mão; a tabela `mensalidades` já tem colunas pra um gateway (Asaas, Mercado Pago) no futuro.

Os limites antifraude começam ligados (2 carimbos por cliente por dia, 5 minutos entre carimbos). Pra testar várias vezes seguidas pelo caixa, mude em Portal → Cartão → Alerta de fraude.

## Endereços de cada loja

| Endereço | Quem usa | O que faz |
|---|---|---|
| `/l/<loja>` | Cliente (NFC/QR do balcão) | Quem já tem cartão neste celular vai direto pro cartão; quem não tem vai pro cadastro. |
| `/l/<loja>/cadastro` | Cliente | Nome, celular, CPF (se a loja pedir) e aniversário. Botões **Salvar** e **Salvar e adicionar à carteira**. |
| `/c/<código>` | Cliente | Cartão web com QR, carimbos, presentes, último aviso, indicação, Instagram e site da loja (se ela preencher) e botão da Google Carteira. |
| `/caixa/<loja>` | Atendente | Escolhe o nome, digita o PIN, lê o QR, informa o valor e confirma. Entrega presentes. |
| `/portal/<loja>` | Dono | Início, Clientes, Cartão (regras e automações), Avisos e Equipe. |

Com `BASE_DOMAIN=suamarca.com.br` e um domínio curinga (`*.suamarca.com.br`) apontado pra Vercel, cada loja abre em `loja.suamarca.com.br` (portal), `/caixa` (app do atendente) e `/entrar` (link da etiqueta NFC).

## Regras de negócio

- **Um cartão por pessoa**: celular único por loja e, se a loja pedir, CPF único. O CPF não é guardado, só um hash. Se alguém tenta cadastrar um celular ou CPF que já tem cartão, o app reabre o cartão existente.
- **O cartão nasce no cadastro**: pelo NFC/QR (o próprio cliente) ou no balcão (o atendente digita nome e celular no app do caixa ou no portal, e o cliente lê o QR do cartão pra salvar; o link também pode ir por WhatsApp).
- **Ficha do cliente** no portal (clique no nome): linha de carimbos, visitas, gasto, quem indicou e quem ele indicou, separando quem já comprou de quem ainda falta.
- **1ª compra**: carimbos extras ou um presente, uma vez por pessoa, só depois do cadastro.
- **Presentes** (prêmio da cartela, aniversário, indicação, 1ª compra, benefício de volta) são de uso único e têm validade. Ao completar a cartela, os carimbos viram um prêmio e a cartela recomeça.
- **Indicação**: quem indica ganha quando o amigo faz a 1ª compra. Pode ser carimbo extra ou promoção à parte (a cada N amigos, um prêmio), com limite por mês.
- **Promoção por horário**: dias e horários em que a compra vale 2 carimbos.
- **Antifraude**: só atendente com PIN libera, máximo de carimbos por cliente no dia, minutos entre carimbos, e alertas pro dono quando um atendente passa de X carimbos por hora ou quando uma compra baixa ganha carimbo.
- **Aniversário e quem sumiu**: a rotina diária cria o presente e manda a mensagem pela Google Wallet.

## Abrir em outro celular

Os links com `localhost` só funcionam no próprio computador.

**Opção A: túnel do Cloudflare (recomendado; a câmera do caixa funciona)**
1. Instale o cloudflared: `winget install --id Cloudflare.cloudflared`
2. Com o `npm run dev` rodando, em outro terminal: `npm run tunel`
3. Abra `https://<endereço>.trycloudflare.com/admin`. Os links e QR Codes já saem com esse endereço.

**Opção B: mesma rede Wi-Fi**: `npm run rede` e abra `http://<IP do computador>:3000/admin` no celular. Nessa opção a câmera não abre (o navegador só libera em HTTPS); use "Digitar código".

## Colocar no ar (Vercel + Supabase)

### 1. Supabase
1. Crie um projeto (região São Paulo) e anote a senha do banco.
2. **SQL Editor** → cole todo o `supabase/schema.sql` → **Run**. Ao atualizar o código depois, rode o arquivo de novo: ele só cria o que falta e não apaga dados.
3. **Connect** → **Transaction pooler** (porta 6543) → copie a connection string e troque `[YOUR-PASSWORD]`. Essa é a `DATABASE_URL`.

### 2. Vercel
1. Importe o repositório do GitHub.
2. Em **Settings → Environment Variables**, cadastre as variáveis do `.env.example`: `APP_URL`, `DATABASE_URL`, `SESSION_SECRET`, `ADMIN_PIN`, `CPF_SALT`, `CRON_SECRET` e, se for usar, `BASE_DOMAIN`.
3. Faça o deploy. O `vercel.json` já agenda a rotina diária pras 10h de Brasília.
4. Abra `/admin`, entre com o `ADMIN_PIN` e crie as lojas.

### 3. Google Wallet (opcional)
Sem isso o cartão web já funciona.
1. Em pay.google.com/business/console, crie a conta de emissor e anote o **Issuer ID**.
2. No console.cloud.google.com, ative a **Google Wallet API**, crie uma **conta de serviço** e baixe uma chave **JSON**. Se a criação da chave estiver bloqueada pela política `iam.disableServiceAccountKeyCreation`, dê a você o papel **Administrador de políticas da organização** (no nível da organização) e desligue essa política só no projeto.
3. No Wallet Console, em **Usuários**, convide o `client_email` da conta de serviço com acesso de desenvolvedor.
4. Cadastre `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL` e `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` (o `private_key` do JSON, inteiro, com os `\n`) e faça o deploy de novo.
5. No portal, em **Avisos**, toque em **Atualizar cartões na Google Carteira** uma vez.
6. Em modo demonstração só as contas Google de teste salvam o cartão. Pra clientes reais, peça o acesso de produção.

### 4. Balcão
- O portal (Início) e o `/admin` mostram o **QR de cadastro** pra imprimir.
- Etiqueta NFC: app **NFC Tools** → Escrever → Adicionar registro → URL → cole o link de cadastro → encoste a etiqueta.

## Limites do piloto
- Apple Wallet ainda não (conta Apple Developer, US$ 99/ano). No iPhone o cliente usa o cartão web.
- Na Google Wallet, quem decide quando mostrar o aviso de proximidade é o Google. O raio escolhido vale pra Apple Wallet, quando ela entrar.
- O Google limita as notificações por cartão por dia; acima disso a mensagem entra no cartão sem avisar.
- A política de privacidade em `/privacidade` usa o e-mail de contato da loja. Revise o texto antes de usar com clientes reais.
