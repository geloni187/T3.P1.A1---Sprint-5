# Guardião Multimodal — Sprint 5: Check-up Cloud

SaaS de chat com IA, memória por usuário, imagens na nuvem, consulta de clima e ranking de XP. A Sprint 5 adiciona monitoramento de saúde e revisa a qualidade do projeto.

## Tecnologias
- Front-end: HTML, CSS, JavaScript e Fetch API.
- Back-end: Node.js 22+, Express, Mongoose/MongoDB Atlas.
- Autenticação: JWT e Bcrypt.js.
- IA: Gemini (modelo configurável), Function Calling e análise de imagens.
- Serviços: Cloudinary e OpenWeatherMap; Render e Vercel para publicação.

## Executar localmente
1. Instale Node.js 22 (22.16 ou superior) ou 24.
2. Abra o terminal na pasta que contém `package.json` e execute `npm ci`.
3. Copie seu `.env` existente para essa pasta. Se ainda não tiver, copie `.env.example` para `.env` e preencha as variáveis com suas credenciais. Nunca publique o `.env`.
4. Execute `npm start` e abra http://localhost:3000 no navegador (não abra o HTML diretamente).
5. Abra http://localhost:3000/api/health para verificar a API. O MongoDB deve estar acessível e autorizado no Atlas.
6. Execute `npm test` para os testes unitários com banco simulado e verificações estáticas. Eles não substituem os testes de produção.

O modelo padrão é `gemini-flash-latest`; se sua conta retornar erro de modelo, configure `GEMINI_MODEL` com um modelo multimodal com Function Calling disponível para sua chave. A integração real com o SDK depende do modelo e precisa ser testada. As variáveis do Cloudinary podem ser informadas pelas três chaves separadas ou por `CLOUDINARY_URL`. Não coloque chaves no front-end.

## Endpoints
| Método | Caminho | JWT | Função |
| --- | --- | --- | --- |
| GET | /api/health | Não | Ping do MongoDB e timestamp |
| POST | /api/auth/register | Não | Cadastro |
| POST | /api/auth/login | Não | Login e JWT |
| POST | /api/chat | Sim | Conversa e ferramentas |
| POST | /api/chat/vision | Sim | Imagem (multipart, campo `imagem`) e pergunta |
| GET | /api/chat/historico | Sim | Histórico do usuário |
| DELETE | /api/chat/limpar | Sim | Limpeza do histórico do usuário |
| GET | /api/chat/ranking | Sim | Ranking global |

Envie `Authorization: Bearer <token>` nas rotas protegidas. O health check retorna 200 se o ping for bem-sucedido e 503 em falha ou timeout. Exemplo de formato (não é uma captura real):

```json
{"status":"ok","bancoDeDados":"conectado","timestamp":"2026-12-01T12:00:00.000Z"}
```

A interface consulta a rota ao carregar e a cada 30 segundos. Verde = sistema operacional; vermelho = API offline ou banco indisponível.

## Publicar
- GitHub: envie os arquivos deste projeto, incluindo `.env.example`, mas não `.env` ou `node_modules`. Confira `git status` e `git ls-files .env` antes de enviar. Se o arquivo já foi rastreado anteriormente, retire-o do rastreamento e troque as credenciais expostas.
- Render: Web Service com raiz do repositório, comando de build `npm ci`, start `npm start`, Node.js 22/24. Configure as variáveis secretas no painel do Render e health check path `/api/health`. Confira a URL pública antes de continuar.
- Vercel: crie um projeto estático com Root Directory `public`, Framework Preset Other e sem build. Antes de publicar, edite `public/config.js` e defina `window.API_BASE_URL` com a URL HTTPS real do Render (sem `/api` e sem barra final). O arquivo `public/vercel.json` permite abrir `/chat`. Para voltar a rodar localmente contra o Express local, deixe a URL vazia. Não coloque o `.env` na Vercel para este front-end estático.
- UptimeRobot: opcional, crie monitor HTTP(s) para a URL pública do Render + `/api/health`, usando intervalo de 14 minutos se a conta permitir. Se não permitir, escolha um intervalo disponível compatível com o exercício e documente. O monitoramento não garante ausência de cold starts. Não foi configurado neste pacote.

## Auditoria
O relatório e o roteiro de testes estão em `docs/`. O resultado dos testes locais está em `docs/resultado-testes-locais.txt`. Os testes que dependem de contas externas ainda precisam ser executados. Mensagens antigas sem `usuarioId` não são exibidas, por privacidade; não são apagadas automaticamente. O ranking original ainda usa nickname como identificador: contas com o mesmo nome podem compartilhar pontuação; esse é um risco residual a revisar. Limpar histórico exclui registros de conversa do MongoDB, não os arquivos já armazenados no Cloudinary. Logout limpa a sessão do navegador, mas não revoga tokens já emitidos (expiram em um dia).
