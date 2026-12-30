# SKULL BONK — Edição Megabonk (PC Nativo · PT-BR)

Um roguelike 3D de sobrevivência no estilo **Megabonk**, construído com **three.js**, **Blender 5.3** e **Electron** para Windows PC nativo, totalmente em **Português (PT-BR)**.

## Destaques da Expansão Megabonk

* **10 Personagens Jogáveis (modelos 3D próprios no Blender)** com sistema de **desbloqueio por missões** (estilo Megabonk) e opção de liberação antecipada com Fragmentos de Alma:
  * **Caveirinha**, **Ignis**, **Vex**, **Morte**, **Volt**, **Kaboom**, **Kaze** (Ninja), **Glácio** (Arquimago), **Auron** (Paladino) e **Nulo** (Arauto do Vazio).
* **15 Armas e Magias** (todas com **Evolução** no nível 5 + relíquia parceira):
  * Inclui *Arremesso de Osso*, *Onda de Choque*, *Crânios Guardiões*, *Osso Bumerangue*, *Raio em Cadeia*, *Bomba Caveira*, *Aura do Cemitério*, *Espinhos de Osso*, *Lança Fantasma*, **Foice Giratória**, **Bola de Fogo**, **Estilhaço Glacial**, **Mísseis Sombrios**, **Corte Espectral** e **Redemoinho**.
* **10 Tomos & Cartas com Raridade** (*Comum, Raro, Épico, Lendário*) + **26 Relíquias de Baú**.
* **3 Mapas 3D completos (320×320)** e **3 Níveis de Ameaça** (*Normal, Frenesi, Bonk Supremo*):
  * **Vale dos Ossos**, **Deserto Escaldante** e **Cratera Infernal** (com rios de lava que causam dano).
* **Balanceamento estilo Megabonk:** escala exponencial de vida após os 5 minutos, escalonamento de dano por tempo/mapa/tier, elites ampliados no late game e **Modo Infinito**.
* **Eventos no Mapa:** Ouro, Urnas quebráveis, Santuários de Bênção, Desafio, Cura, Ganância e Ímã, além de enxames programados e Chefão Final por mapa.

## Controles (PC)

| Ação | Tecla / Mouse |
| --- | --- |
| Mover | `WASD` ou Setas |
| Pular / Pulo Duplo | `ESPAÇO` |
| Esquiva (Dash com i-frames) | `SHIFT` ou `Botão Direito` |
| Câmera / Zoom | Arrastar mouse · `Q` / `E` · `Scroll` |
| Tela Cheia | `F11` |
| Pausa | `ESC` ou `P` |

## Como rodar ou gerar o executável Windows

```powershell
# Instalar dependências (Electron)
npm install

# Rodar janela nativa PC em desenvolvimento
npm start
```

Para jogar diretamente sem instalar nada, baixe o pacote pronto na aba **Releases** (`Skull-Bonk-Megabonk-win64.zip`) e execute `Skull Bonk.exe`.

## Recriando os assets 3D no Blender

Os scripts em `assets/blender/` geram heróis, pickups e mapas 3D (`map_desert`, `map_volcano`, `char_*`, `pickups.glb`):

```powershell
blender --background assets/characters.blend --python assets/blender/expand_megabonk.py
```
