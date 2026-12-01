# Roteiro de validação em produção

Use sua aplicação da Vercel e URL do Render. Crie contas de teste próprias e não exponha senhas, tokens ou chaves em prints.

| Caso | Procedimento | Resultado esperado |
| --- | --- | --- |
| Autenticação | Cadastre um e-mail novo, entre e saia. | Cadastro, token, chat e retorno ao login. |
| Proteção | Abra `/chat` em aba anônima. Acesse `/api/chat/historico` no Render sem token. | Login obrigatório e HTTP 401 na API. |
| Contexto | Diga “Meu nome de teste é Alex”; pergunte novamente; recarregue; limpe histórico; recarregue; pergunte de novo. Teste segunda conta. | Nome lembrado antes da limpeza; conversa vazia após limpeza e histórico separado por conta. |
| Multimodal | Anexe uma foto de uma fruta sem dados pessoais e pergunte a cor. | Upload no Cloudinary, resposta correta e imagem exibida. |
| Autonomia | Pergunte a temperatura atual de Tóquio. | Function Calling consulta OpenWeatherMap e responde a temperatura obtida. Confira os logs do Render. |
| Health Check | Abra a URL do Render seguida de `/api/health` sem login. | HTTP 200, JSON com status ok, banco conectado e timestamp; luz verde no chat. |

Para conferir o código HTTP no PowerShell, use `curl.exe -i http://localhost:3000/api/health` (ou substitua pela URL do Render). Sem MongoDB, a resposta esperada é 503. Não interrompa o banco de produção para simular falha.

No final, anote PASSOU/FALHOU para cada um dos cinco casos obrigatórios, descreva as falhas, preencha os links e o nome e insira o print real do health check no relatório. Registre o monitor UptimeRobot somente se efetivamente configurado.
