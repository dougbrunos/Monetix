# Monetix

Painel local para criar vídeos curtos animados por código, passo a passo: do estilo ao vídeo pronto para postar. Nada de crédito por vídeo: o desenho, a música e os efeitos são feitos no seu computador.

## Começar

Precisa de Node 22 ou mais novo, um compilador C++, FFmpeg e [uv](https://docs.astral.sh/uv/) (só para transcrever a voz).

```bash
sudo apt install g++ ffmpeg
npm install   # só na primeira vez
npm start
```

Abra http://localhost:4321. O passo 1 confere o que falta.

O painel só atende este computador. Para usar outra porta: `PORTA=4400 npm start`.

## Os nove passos

1. **Preparar.** Confere os programas, compila e testa o motor.
2. **Estilo.** Mede um vídeo de referência em números (cores, traço, luz, câmera, cortes) ou parte de um estilo pronto.
3. **Traço.** Acerta um quadro só e monta a biblioteca de personagens e objetos.
4. **Expressões.** Sobrancelha, olho e boca separados, piscada, exagero e bounce.
5. **História.** Roteiro de cerca de 1 minuto, onda da história e cenas de 3 a 5 segundos, cada uma com o seu tom de fala.
6. **Voz.** Gera a narração no Voicebox, grava ou recebe um áudio, e marca o tempo de cada palavra. A voz comanda cena, legenda e boca.
7. **Rascunho.** Meio tamanho, câmera contínua, revisão automática e crítica em até duas rodadas.
8. **Final.** 1080p a 24 quadros por segundo, com som. Só a cena alterada é refeita.
9. **Canal.** Guarda tudo como modelo para o próximo vídeo e cria foto, título e descrição.

## Claude

O painel usa o [Claude Code](https://claude.com/claude-code) deste computador, com a sua assinatura. Não precisa de chave de API: os pedidos contam no limite do seu plano.

```bash
npm install -g @anthropic-ai/claude-code
claude   # entre na sua conta uma vez
```

**Criar tudo com o Claude** vai do assunto ao rascunho: pesquisa a história, escreve o roteiro, cria personagens e objetos que faltarem, dirige as cenas, olha os quadros, corrige e escreve título e descrição. Com o Voicebox aberto, a voz também sai pronta. Cada etapa é salva, então dá para cancelar e continuar depois.

Cada passo também tem o seu botão, para pedir uma coisa de cada vez. Para escolher o modelo: `MONETIX_CLAUDE=sonnet npm start`.

O modelo de canal salvo no passo 9 também é uma skill: copie a pasta para `~/.claude/skills`.

## Voz

Com o [Voicebox](https://voicebox.sh) aberto, o painel usa as vozes que você já criou nele. Escolha a voz na tela inicial ou no passo 6; sem escolha, vale a mais usada em português. A lista mostra a espera estimada: vozes clonadas demoram minutos sem placa de vídeo, as do Kokoro levam segundos.

A voz gerada passa por uma direção: cada cena tem um tom (calmo, tenso, segredo...) e uma pausa, marcados pelo Claude ou por você no passo 5. No passo 6, **Aplicar ritmo e tom** refaz isso em segundos, sem gerar a voz de novo.

O painel procura o Voicebox em `http://127.0.0.1:17493`. Para outro endereço: `VOICEBOX_URL=http://127.0.0.1:5000 npm start`.

## Terminal

```bash
node painel.js nova "Nome do vídeo" --modelo meu-canal
node painel.js voz ID gravacao.m4a   # sem o arquivo, o Voicebox narra
node painel.js tudo ID        # o Claude faz o que faltar, da história ao rascunho
node painel.js revisa ID      # aponta problemas sem gastar crédito
node painel.js final ID
npm test
```

## Onde fica cada coisa

| Pasta | O que tem |
| --- | --- |
| `projetos/` | um vídeo por pasta; os apagados vão para `projetos/.lixeira` |
| `modelos/` | modelos de canal |
| `biblioteca/` | personagens, objetos e estilos guardados |
| `src/` | a interface, em React com [shadcn/ui](https://ui.shadcn.com); os componentes ficam em `src/components/ui` |
| `nucleo/` | o desenho: o navegador e o vídeo final usam o mesmo código |
| `motor/` | o motor em C++ que pinta os quadros |
| `lib/` | render, som, voz, medidas e pedidos ao Claude |

## Mexer na interface

`npm start` monta a interface em `dist/` e abre o painel. Para montar de novo a cada arquivo salvo, deixe `npm run dev` rodando em outro terminal e recarregue a página.

```bash
npx shadcn@latest add tooltip   # traz mais um componente
```

As cores e os cantos ficam no começo de `src/estilo.css`.

## Seus dados

`projetos/`, `modelos/` e `biblioteca/` ficam fora do Git. Para guardá-las em outro lugar, use `MONETIX_DADOS=/caminho`.

A fonte das legendas é a Lilita One, com licença OFL em `public/fontes/OFL.txt`.
