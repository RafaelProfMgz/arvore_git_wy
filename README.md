# Repoel

Árvore de Natal 3D que transforma os repositórios públicos de um usuário do GitHub em enfeites. A nota de cada repositório define o modelo 3D exibido na árvore.

## Recursos

- árvore interativa em Three.js, com rotação, pausa e seleção por clique;
- modelos 3D CC0 do Holiday Kit da Kenney;
- tooltip, brilho e ampliação dos enfeites no hover;
- consulta direta à API pública do GitHub, sem token;
- layout responsivo e suporte a `prefers-reduced-motion`;
- pontuação explicável de 0 a 100.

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
- `src/tree.js`: cena Three.js e interação com os modelos;
- `src/app.js`: formulário e atualização da interface;
- `public/assets/models/`: modelos necessários em tempo de execução;
- `tests/`: testes das regras de pontuação e eventos.

## Créditos

- [Three.js](https://threejs.org/)
- [Kenney Holiday Kit](https://kenney.nl/assets/holiday-kit), licença CC0
- [GitHub REST API](https://docs.github.com/en/rest/repos/repos#list-repositories-for-a-user)

Consulte também [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
