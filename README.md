# Repoel

Árvore de Natal 3D que transforma os repositórios públicos de um usuário do GitHub em enfeites. A nota de cada repositório define o modelo 3D exibido na árvore.

## Recursos

- cena de Natal em Three.js, com rotação, pausa e seleção por toque ou clique;
- cartão PNG de 1080 × 1920 com a árvore no ângulo escolhido, @, totais de repositórios e estrelas e cinco opções de frase;
- download do cartão, compartilhamento nativo quando disponível e link direto para um perfil (`?user=octocat`);
- modelos 3D CC0 do Holiday Kit da Kenney;
- tooltip, brilho e ampliação dos enfeites no hover;
- consulta direta à API pública do GitHub, sem token;
- layout responsivo e suporte a `prefers-reduced-motion`;
- pontuação explicável de 0 a 100.

O cartão é gerado no navegador. O link consulta o GitHub de novo e pode mostrar dados atualizados. Para publicar no Instagram, salve a imagem ou use a opção de enviar no dispositivo. Sem WebGL, a prévia da árvore é estática e os dados do perfil continuam disponíveis.

## Pontuação

| Sinal público | Máximo |
| --- | ---: |
| Estrelas | 20 |
| Forks | 10 |
| Commits recentes | 15 |
| PRs recentes | 10 |
| Data da última atividade | 15 |
| Descrição | 8 |
| Licença | 8 |
| Tópicos | 6 |
| Site | 4 |
| Linguagem | 4 |

Commits e PRs usam os eventos públicos recentes disponibilizados pelo GitHub. Eles não representam o histórico completo do repositório. A API sem autenticação também aplica limite por endereço IP.

## Desenvolvimento

Requer Node.js 22 ou mais recente.

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`.

## Testes e build

```bash
npm test
npm run build
```

O build de produção é gerado em `dist/`, que não deve ser versionado.

## Estrutura

- `src/github.js`: consulta e consolidação da atividade pública;
- `src/score.js`: cálculo da nota e escolha do enfeite;
- `src/tree.js` e `src/diorama.js`: cena Three.js e interação com os modelos;
- `src/winter.js`: paisagem da página e do cartão;
- `src/share.js`: criação do PNG e compartilhamento;
- `src/app.js`: formulário e atualização da interface;
- `public/assets/models/`: modelos necessários em tempo de execução;
- `tests/`: testes das regras de pontuação, eventos e compartilhamento.

## Créditos

- [Three.js](https://threejs.org/)
- [Kenney Holiday Kit](https://kenney.nl/assets/holiday-kit), licença CC0
- [GitHub REST API](https://docs.github.com/en/rest/repos/repos#list-repositories-for-a-user)

Consulte também [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
