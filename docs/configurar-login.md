# Configurar o login (etapa 11)

O app agora pede login: com **e-mail e senha** ou com **Google**. Sem login anônimo.

O Supabase e o Google precisam ser configurados uma vez, em 4 partes. Você não precisa me passar nenhuma senha ou chave: tudo fica nos painéis.

---

## Parte 1: Supabase, e-mail e senha (5 min)

1. Abra o projeto no [Supabase](https://supabase.com/dashboard).
2. No menu da esquerda, clique em **Authentication** e depois em **Sign In / Providers**.
3. Em **Email**:
   - **Enable Email provider**: ligado.
   - **Confirm email**: **desligado por enquanto.** Assim você testa sem depender de e-mail (o envio grátis do Supabase manda poucos e-mails por hora). Antes de lançar, vamos ligar de novo com um serviço de e-mail próprio.
   - **Minimum password length**: 6.
   - Clique em **Save**.
4. Na mesma tela, em **Allow anonymous sign-ins**: **desligue** e salve. O app não usa mais login anônimo.

## Parte 2: Supabase, código para recuperar a senha (DEPOIS, antes de lançar)

> **Pule por enquanto.** O Supabase só deixa mudar o texto dos e-mails depois de configurar um serviço de e-mail próprio (**Set up SMTP**). Vamos fazer isso antes de lançar, junto com ligar o **Confirm email**. Até lá, o "Esqueci minha senha" do app não funciona: o e-mail padrão manda um link, e o app espera um código.

No app, "Esqueci minha senha" manda um **código de 6 dígitos** por e-mail, em vez de um link. Depois do SMTP configurado, para o e-mail mostrar o código:

1. Clique em **Authentication**, depois em **Emails** (ou **Email Templates**) e escolha **Reset Password**.
2. Troque o texto do e-mail por este:

   ```html
   <h2>Recuperar senha do Movi</h2>
   <p>Seu código para criar uma senha nova:</p>
   <p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
   <p>Se não foi você que pediu, ignore este e-mail.</p>
   ```

3. Clique em **Save**.
4. (Para quando ligarmos o **Confirm email**.) Faça o mesmo no modelo **Confirm signup**, com o título "Confirme seu e-mail no Movi" e o mesmo `{{ .Token }}`.

## Parte 3: Supabase, endereços de volta do login (2 min)

1. Clique em **Authentication** e depois em **URL Configuration**.
2. Em **Redirect URLs**, clique em **Add URL** e adicione, uma por vez:
   - `movi://**`: o app instalado.
   - `exp://**`: o Expo Go, para os testes no seu celular.
   - `http://localhost:8081/**`: os testes no navegador do computador.
3. Clique em **Save**.

## Parte 4: Google (15 min)

### 4.1 Criar o projeto no Google Cloud
1. Abra o [Google Cloud Console](https://console.cloud.google.com/) com a sua conta Google.
2. No topo, clique no seletor de projeto e depois em **Novo projeto**.
3. Nome: `Movi`. Clique em **Criar** e confira que ele ficou selecionado no topo.

### 4.2 Tela de consentimento (o que aparece para a pessoa ao entrar com o Google)
1. No menu, vá em **APIs e serviços** e depois em **Tela de permissão OAuth** (ou **Google Auth Platform**).
2. Clique em **Começar** e preencha:
   - **Nome do app**: `Movi`
   - **E-mail de suporte**: o seu e-mail
   - **Público**: **Externo**
   - **Informações de contato**: o seu e-mail
3. Aceite a política e clique em **Criar**.
4. Em **Público**, enquanto o app estiver em **Teste**, só quem estiver na lista consegue entrar. Em **Usuários de teste**, clique em **Adicionar usuários** e coloque o seu e-mail (e o de quem for testar). Antes de lançar, vamos clicar em **Publicar app**.

### 4.3 Criar a credencial
1. Antes de tudo, pegue o endereço de retorno no Supabase:
   - Abra **Authentication**, depois **Sign In / Providers**, depois **Google**.
   - Copie o **Callback URL**. Ele é parecido com `https://xxxx.supabase.co/auth/v1/callback`.
2. No Google Cloud, vá em **Clientes** (ou **Credenciais** e depois **Criar credenciais**) e escolha **ID do cliente OAuth**.
3. **Tipo de aplicativo**: **Aplicativo da Web**. **Nome**: `Movi Supabase`.
4. Em **URIs de redirecionamento autorizados**, clique em **Adicionar URI** e cole o Callback URL do Supabase.
5. Clique em **Criar**. Vão aparecer o **ID do cliente** e a **Chave secreta do cliente**.

### 4.4 Ligar o Google no Supabase
1. Volte ao Supabase, em **Authentication**, **Sign In / Providers** e **Google**.
2. Ligue **Enable Sign in with Google**.
3. Cole o **Client ID** (o ID do cliente) e o **Client Secret** (a chave secreta) do passo anterior.
4. Clique em **Save**.

> A chave secreta do Google fica **só** no painel do Supabase. Nunca coloque no app, em arquivos do projeto nem em conversas.

---

## Testar no iPhone (Expo Go)
> **Para o Google funcionar no Expo Go, abra o Expo em modo túnel:** `npm run start:tunnel` (em vez de `npx expo start`). O Supabase não aceita voltar para endereços com IP (`exp://192.168…`), só com nome; o túnel dá um nome (`exp://….exp.direct`). E-mail e senha funcionam nos dois modos. O app instalado de verdade usa `movi://` e não precisa disso.

1. Recarregue o app no Expo Go. Ele abre na tela de login (a sessão anônima antiga sai sozinha).
2. **E-mail e senha:** toque em **Não tem conta? Criar conta**, digite e-mail e senha (mínimo 6 caracteres) e toque em **Criar conta**. Como o Confirm email está desligado, você entra direto e cai no onboarding.
3. **Sair:** Perfil, depois **Sair da conta**. Depois entre de novo com o mesmo e-mail e senha: seus dados voltam do servidor.
4. **Google:** saia e toque em **Continuar com Google**. Abre uma janela do Google, você escolhe a conta e volta para o app.
5. **Esqueci minha senha:** fica para depois do SMTP (ver Parte 2).

## O que acontece com os dados de teste antigos
Os treinos, pesos e testes feitos com o login anônimo **saem do celular** no primeiro login com a conta nova. O celular guarda os dados de uma conta por vez, para os dados de uma pessoa nunca irem para a conta de outra.

No servidor, eles ficam em nome do usuário anônimo. Dá para apagá-los no Supabase: em **Authentication**, depois **Users**, apague os usuários "Anonymous". Os dados deles vão junto.
