# Vue Launcher

Tela inicial em português para TVs LG com webOS. A faixa de vidro mostra os aplicativos e deixa a paisagem em destaque.

![Início do Vue em uma prévia no Chromium](inicio.jpg)

## Instalação na TV

Baixe [Vue 1.1.0 para webOS](dist/tv.vue.launcher_1.1.0_all.ipk). Ative o Developer Mode na TV e emparelhe-a com o [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop). Em Apps, use Install para selecionar o IPK. Abra Vue Launcher. O app é instalado como uma opção na TV. O botão Home e o início automático continuam sob controle da LG.

Com a CLI webOS e a TV já cadastrada como `minhatv`:

```sh
ares-install -d minhatv dist/tv.vue.launcher_1.1.0_all.ipk
ares-launch -d minhatv tv.vue.launcher
```

## Controle remoto

- Use ← e → na faixa e OK para abrir. O ponteiro e a roda do Magic Remote também funcionam como mouse e rolagem.
- ↑ vai para Organizar. Pressione OK, mova com ← e → e confirme com OK. Voltar também salva a posição.
- De Organizar, ↑ leva ao clima e outro ↑ ao menu superior. Em Aplicativos, escolha um app para ocultar, mostrar ou trazer para a primeira posição.
- Nas configurações, use ↑ e ↓ para escolher e ←, → ou OK para ajustar. Voltar (461 ou Escape) fecha o painel ou retorna à tela anterior.
- O relógio usa o horário da TV. O clima consulta [Open-Meteo](https://open-meteo.com/) a cada 30 minutos. São Paulo é o padrão. Selecione o clima para buscar outra cidade.
- A galeria inclui pétalas, panorâmicas e fotos. Desligue Animações para uma tela estática. A importação local guarda o último arquivo no IndexedDB, conforme espaço e suporte ao seletor da TV. Também é possível informar uma URL HTTPS direta. O link é salvo localmente e requer acesso à mídia. Prefira vídeo MP4 H.264. A reprodução é silenciosa e em loop.

## Recursos da LG

O Vue combina listLaunchPoints, listApps e consultas individuais pelo catálogo. A lista é armazenada na TV para acelerar a abertura. Use **Aplicativos → Atualizar aplicativos** após instalar ou remover um app.

Se ainda aparecerem só apps do sistema, use **Aplicativos → Conectar à TV** e aceite a solicitação no televisor. Alguns modelos exigem ativar LG Connect Apps nas configurações de conexão da LG. O pareamento SSAP pede leitura dos apps instalados, armazena a chave localmente e pode ser removido em **Esquecer conexão**. A disponibilidade varia por firmware. Se a TV bloquear a leitura, use **Adicionar por ID**.

Em **Configurações**, escolha **Vidro** ou **Coloridos** e ligue ou desligue **Barra fosca** em qualquer estilo. O Vue usa logos locais para marcas conhecidas, a imagem fornecida pelo webOS quando acessível ou um símbolo com nome. O **Modo leve** vem ligado e usa transparência sem desfoque em tempo real. Ajustar o desfoque desliga o modo leve.
 Em TV com root, a consulta pelo Homebrew Channel é opcional. As entradas HDMI são atalhos e dependem das portas presentes.

**Apps pré-carregados da LG** é experimental e exige root e Homebrew Channel. Consulte a lista da TV, escolha o app e confirme. A alteração usa configd e preloadmanager. Não encerra apps abertos. O Vue mantém a lista original em /media/developer/vue-preload e, enquanto houver desativações, usa /var/lib/webosbrew/init.d/50-vue-preload na inicialização. Restaure todos no painel antes de desinstalar. Evite gerenciar o mesmo ajuste em dois launchers simultaneamente.

## Desenvolvimento

Execute `npm ci`, depois `npm start` e abra http://localhost:8173. A prévia tem apps de exemplo. Use `npm run package` para produzir um IPK com o aplicativo e o serviço local em dist.

Revisão visual em Chromium a 1280 × 720 e 1920 × 1080. Abertura de apps, permissões Luna, formatos de mídia e pré-carregamento precisam de validação no modelo físico. A CLI avisa sobre requiredACG ausente. Este pacote é destinado à instalação local, sem homologação na loja LG.

## Créditos

- [Hearth](https://github.com/rudra-avatar/Hearth/tree/7f51748bcd7b0a6c91b9bedead7f03f39b17b693), MIT. Catálogo, ponte Luna, consulta SSAP e pré-carregamento adaptados em src e service. Método de pré-carregamento baseado no Glasshouse de Rory Gallagher. Licença em app/assets/Hearth.txt.
- Outfit, Lucide e [gilbarbara/logos](https://github.com/gilbarbara/logos), licenças em app/assets. Logos Prime Video, Disney+, Apple TV+ e HBO Max via Wikimedia Commons. Marcas de seus respectivos titulares.
- Ilustração do Monte Fuji gerada para este projeto. Fotos do Unsplash [lago](https://images.unsplash.com/photo-1470770841072-f978cf4d019e), [montanha](https://images.unsplash.com/photo-1464822759023-fed622ff2c3b) e [estrelas](https://images.unsplash.com/photo-1475274047050-1d0c0975c63e).
