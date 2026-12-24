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
5. **História.** Roteiro de até 90 palavras, onda da história e cenas de 2 a 3 segundos.
6. **Voz.** Grava ou recebe um áudio e marca o tempo de cada palavra. A voz comanda cena, legenda e boca.
7. **Rascunho.** Meio tamanho, câmera contínua, revisão automática e crítica em até duas rodadas.
8. **Final.** 1080p a 24 quadros por segundo, com som. Só a cena alterada é refeita.
9. **Canal.** Guarda tudo como modelo para o próximo vídeo e cria foto, título e descrição.

## Claude

Os botões "com o Claude" funcionam de três jeitos, com o mesmo resultado:

- com o Claude Code instalado (`claude` no terminal), o painel pede direto;
- sem ele, copie o pedido, cole no Claude e traga a resposta;
- se o Claude puder gravar arquivos aqui, a resposta entra sozinha pela pasta `respostas` do vídeo.

O modelo salvo no passo 9 também é uma skill: copie a pasta para `~/.claude/skills`.

## Terminal

```bash
node painel.js nova "Nome do vídeo" --modelo meu-canal
node painel.js voz ID gravacao.m4a
node painel.js tudo ID        # cenas, som, rascunho e folha de quadros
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
