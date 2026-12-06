# ClubOS v1.8 — Data & IA Update

Guia da atualização **Data & IA** para compartilhar com o time: o que mudou e como usar.

> Guia geral tela a tela: [`guia-de-uso.md`](./guia-de-uso.md)

---

## Em uma frase

A partida agora deixa **números**, mexe na **competição** e vira **notícia**: você registra os dados, atualiza tabela ou chaveamento e encara uma imprensa que leu o jogo.

As novidades abaixo são do **Modo Treinador**.

---

## Novidades

- [x] **Dados da partida** (finalizações, passes, desarmes, defesas e outros) e painel **Dados do time**
- [x] **Imprensa com IA**: manchetes, posts da torcida e coletiva pós-jogo
- [x] **Tabela e chaveamento** logo depois do apito final
- [x] **Jogo de ida e volta** agendado de uma vez
- [x] **Disputa de pênaltis**
- [x] **Escudos** dos adversários
- [x] **Copiar a partida em texto** e **exportar PDF** dos dados
- [x] **Sala de Troféus** com marcas automáticas, ídolos e importação de recordes

---

## Dados

- Preencha os números no registro da partida. A etapa é opcional.
- Jogo antigo sem dados ou sem notas ganha um botão para completar em **Partidas**.
- **Dados do time** (`/dados`) mostra a temporada atual e todas as temporadas, nas cores do clube, com **Exportar PDF**.
- **Copiar em texto** leva o resumo da partida para onde você quiser.

---

## Depois da partida

### Liga

| Modo | Como funciona |
|------|----------------|
| **Simples** | Arraste os times até a ordem atual |
| **Completa** | Some pontos no **+**; só os empatados em pontos podem ser arrastados |
| **Não quero fazer** | Vai direto para a coletiva |

A tabela começa com os times que você já enfrentou. Os outros você adiciona uma vez e ficam salvos. Em **Editar nomes** você corrige um time, e no **×** tira da tabela.

Os mesmos modos ficam em **Competições**, junto da tabela **Detalhada** (com J, V, E, D e gols).

Sai manchete quando algo muda de verdade: liderança conquistada ou perdida, entrada no G4, ou subida e queda de 3 posições ou mais.

### Mata-mata

- Sem chaveamento ainda, escolha a fase em que ele começa e preencha os confrontos.
- O card do seu confronto usa o resultado registrado (inclusive agregado e pênaltis) para **avançar de fase**, creditar a premiação e publicar a manchete.
- O mesmo chaveamento fica em **Competições**.

### Ida e volta

Ao agendar um jogo de competição com mata-mata, marque **Ida e volta** e escolha a data da volta. As duas partidas entram no calendário, ligadas e com o mando invertido. Partidas agendadas antes desta atualização não são ligadas sozinhas.

### Pênaltis

Jogo único empatado, ou agregado empatado na volta, abre a disputa antes das notas. Toque na bola (gol, erro, limpar), escolha os batedores e siga nas cobranças alternadas se precisar. Os pênaltis não contam como gols da partida.

---

## Imprensa com IA (`/ia`)

Depois de cada jogo, o Claude lê os dados e escreve manchetes e posts da torcida no **ClubOSocial**, além das perguntas da coletiva. Você responde pelas opções ou **com as suas palavras**, e o jornalista pode rebater.

### Como ligar

1. Crie uma conta em [platform.claude.com](https://platform.claude.com) (separada da assinatura do claude.ai).
2. Adicione crédito, defina um limite de gasto e crie uma chave.
3. Cole a chave em **Imprensa com IA**, no menu Social.

| Modelo | Custo estimado por jogo |
|--------|--------------------------|
| Claude Opus 5.5 | cerca de US$ 0,06 |
| Claude Sonnet 5.5 | cerca de US$ 0,03 |
| Claude Haiku 5.5 | menos de US$ 0,01 |

### O que a imprensa sabe

Além dos dados do jogo e do momento do clube, a IA lê o seu **perfil de técnico** (nacionalidade, idade, biografia, notas táticas e prêmios). Os contatos de agente não são enviados.

### Começou no meio da temporada?

Na mesma tela, escreva em **Resumo até aqui** o que a imprensa precisa saber. O texto é salvo com o clube e vai em toda coletiva.

### Privacidade

- A chave fica **só neste navegador**, fora do save na nuvem.
- Os dados da partida, o perfil do técnico e o resumo são enviados à Anthropic para gerar os textos.
- Sem chave, o ClubOS continua com os textos de sempre.

---

## Escudos

Vêm da [TheSportsDB](https://www.thesportsdb.com), sem cadastro. Entram sozinhos quando o nome bate; quando é só parecido, aparece uma sugestão para você aceitar. Time não encontrado fica com as iniciais.

O **seu clube** também ganha o escudo quando o nome existe na base. Em **Diretoria → Identidade do clube** dá para buscar outro ou voltar às cores. Na exportação em PDF o clube aparece com as cores.

---

## Sala de Troféus

- **Troféus:** resumo da história (títulos, vices, jogos, aproveitamento) e taças de competições fora da temporada atual.
- **Marcas:** maior goleada, pior derrota, sequências, mais gols num jogo, melhor nota e os maiores ídolos, calculados sozinhos.
- **Recordes:** até 50 nomes por tabela e **Importar JSON** para passar a lista toda.

```json
[
  {
    "tabela": "Artilheiros",
    "categoria": "gols",
    "lista": [
      { "nome": "Nome do ídolo", "valor": 152 },
      { "nome": "Atleta do elenco" }
    ]
  }
]
```

Categorias: `gols`, `assistencias`, `participacoes`, `jogos`, `titular` e `gols em casa`. Quem está no elenco e vem sem `valor` é contado pelo ClubOS e se atualiza sozinho.

---

## Correções

- A posição na competição não se perde mais ao recarregar o save.
- Trocar o nome do clube não deixa mais o nome antigo preso na tabela.
