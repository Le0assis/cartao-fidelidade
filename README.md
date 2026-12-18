# Cartão Fidelidade · Piloto

Cartão fidelidade de carimbos que fica na carteira do celular. Feito para o piloto com 3 a 5 lojas, usando só planos gratuitos: **Vercel** (site), **Supabase** (banco) e **Google Wallet** (carteira).

## Como funciona

1. O cliente encosta o celular na **etiqueta NFC** (ou lê o QR) do balcão e cai em `/l/<loja>`.
2. Preenche nome e celular, aceita os termos e recebe o cartão em `/c/<código>`, com o QR dele.
3. No Android, toca em **Salvar na Google Wallet**. No iPhone, usa o cartão web (Adicionar à Tela de Início).
4. A cada compra, o atendente abre `/atendente/<loja>` no celular da loja, entra com o PIN e lê o QR do cliente pela câmera.
5. O carimbo aparece no cartão web e na Google Wallet. Quando completa a meta, a tela do atendente mostra o botão **Entregar prêmio**.
6. O dono da loja acompanha os números em `/painel/<loja>`: clientes, % que voltaram, carimbos e prêmios.

Proteções do piloto: só atendente com PIN dá carimbo, o mesmo cartão só ganha 1 carimbo a cada 5 minutos (configurável por loja) e o banco não é acessível pelo navegador.

## Passo a passo de configuração

### 1. Supabase (banco)
1. Crie uma conta em supabase.com e um projeto novo (região São Paulo).
2. Vá em **SQL Editor**, cole todo o arquivo `supabase/schema.sql` e rode.
3. Gere os PINs da loja (atendente e painel), no seu computador, dentro da pasta do projeto:
   ```bash
   npm install
   npm run hash-pin -- 1234   # PIN do atendente
   npm run hash-pin -- 9876   # PIN do painel
   ```
   Cada comando imprime um texto tipo `a1b2...:c3d4...`. Guarde os dois.
4. No SQL Editor, cadastre a loja (troque os valores):
   ```sql
   insert into lojas (slug, nome, premio, carimbos_para_premio, cor_fundo,
                      mensagem_proximidade, latitude, longitude,
                      pin_atendente_hash, pin_painel_hash)
   values ('sorveteria-do-ze', 'Sorveteria do Zé', '1 sorvete de 2 bolas', 10, '#e11d48',
           'Vem tomar um sorvete com a gente!', -23.5505, -46.6333,
           'COLE_O_HASH_DO_ATENDENTE', 'COLE_O_HASH_DO_PAINEL');
   ```
   O `slug` vira o endereço: `/l/sorveteria-do-ze`. Latitude e longitude você pega no Google Maps (clique com o botão direito no lugar).
5. Em **Project Settings > API**, copie a **Project URL** e a chave **service_role**.

### 2. Google Wallet (opcional no começo)
Sem isso o app já funciona com o cartão web. Para ativar:
1. Em pay.google.com/business/console, crie a conta de emissor e abra **Google Wallet API**. Anote o **Issuer ID**.
2. No console.cloud.google.com, crie um projeto, ative a **Google Wallet API** e crie uma **conta de serviço**. Em Chaves, gere uma chave **JSON** e baixe.
3. De volta ao Google Pay & Wallet Console, em **Usuários**, convide o e-mail da conta de serviço (o `client_email` do JSON) com acesso de desenvolvedor.
4. Enquanto estiver em modo demonstração, só as contas Google de teste que você cadastrar conseguem salvar o cartão. Para liberar para clientes reais, peça o acesso de produção no console.

### 3. Vercel (site)
1. Em vercel.com, importe o repositório do GitHub.
2. Em **Settings > Environment Variables**, cadastre as variáveis do arquivo `.env.example`:
   - `APP_URL`: o endereço do site na Vercel (ex: `https://cartao-fidelidade.vercel.app`)
   - `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`
   - `SESSION_SECRET`: gere com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - Se for usar a Google Wallet: `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL` e `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` (o campo `private_key` do JSON, inteiro, com os `\n`).
3. Faça o deploy de novo para pegar as variáveis.
4. Abra `/painel/<loja>`, entre com o PIN e toque em **Atualizar cartão na Google Wallet** uma vez.

### 4. Balcão
- No painel tem o **QR de cadastro** para imprimir e o link para gravar na etiqueta NFC.
- Para gravar a etiqueta: app **NFC Tools** > Escrever > Adicionar registro > URL > cole o link > Escrever e encoste a etiqueta.

## Rodar no computador
```bash
cp .env.example .env.local   # preencha os valores
npm install
npm run dev                  # abre em http://localhost:3000
```
A câmera do atendente só funciona em HTTPS ou em `localhost`.

## Limites do piloto
- Apple Wallet ainda não: precisa da conta Apple Developer (US$ 99/ano). No iPhone o cliente usa o cartão web.
- A localização da loja vai para o cartão da Google Wallet (`merchantLocations`), mas quem decide se e quando mostra o aviso de proximidade é o Google.
- Quem souber o celular de um cliente consegue abrir o cartão dele pela página de cadastro. Para o piloto é aceitável; para o produto, trocar por confirmação por SMS ou WhatsApp.
- A política de privacidade em `/privacidade` é um modelo: preencha o contato e revise antes de usar com clientes reais.
