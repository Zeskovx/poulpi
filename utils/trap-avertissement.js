// ─────────────────────────────────────────────────────────────
//  trap-avertissement.js — l'avertissement du salon piège, en 13 langues
//
//  Le panneau posté par /trap installer (en français) et la traduction que
//  reçoit, pour lui seul, celui qui clique sur son bouton sortent tous deux
//  d'ici : ils disent toujours exactement la même chose, dans la même mise
//  en page.
//
//  Pour changer le texte : chaque langue a les mêmes clés, dans le même
//  ordre que la mise en page de `description`.
// ─────────────────────────────────────────────────────────────

const { E } = require('./emojis');

const TEXTES = {
  fr: {
    titre: "Salon piège · n'écris rien ici",
    piege: 'Ce salon est un **pot de miel anti-raid**',
    explication: 'Les bots et les raids écrivent partout : ici, ils se font prendre.',
    danger: '**Si tu écris ici**',
    d1: 'ton message est **supprimé**',
    d2: 'ton compte est **banni aussitôt**, sans avertissement',
    sur: '**Aucun risque si tu**',
    s1: 'lis ce salon, ou le quittes',
    s2: 'cliques sur le bouton de traduction',
    fin: "Un vrai membre n'a **aucune raison** d'écrire ici. Bonne visite sur le reste du serveur !",
  },
  en: {
    titre: 'Trap channel · do not type here',
    piege: 'This channel is an **anti-raid honeypot**',
    explication: 'Bots and raiders post everywhere: this is where they get caught.',
    danger: '**If you type here**',
    d1: 'your message is **deleted**',
    d2: 'your account is **banned instantly**, without warning',
    sur: '**No risk if you**',
    s1: 'read this channel, or leave it',
    s2: 'click the translation button',
    fin: 'A real member has **no reason** to type here. Enjoy the rest of the server!',
  },
  es: {
    titre: 'Canal trampa · no escribas aquí',
    piege: 'Este canal es un **cebo anti-raid**',
    explication: 'Los bots y los raids escriben en todas partes: aquí es donde caen.',
    danger: '**Si escribes aquí**',
    d1: 'tu mensaje se **borra**',
    d2: 'tu cuenta queda **baneada al instante**, sin aviso',
    sur: '**Sin ningún riesgo si**',
    s1: 'lees este canal, o sales de él',
    s2: 'pulsas el botón de traducción',
    fin: 'Un miembro real **no tiene ninguna razón** para escribir aquí. ¡Disfruta del resto del servidor!',
  },
  de: {
    titre: 'Fallen-Kanal · schreib hier nichts',
    piege: 'Dieser Kanal ist ein **Anti-Raid-Honigtopf**',
    explication: 'Bots und Raider schreiben überall: hier gehen sie in die Falle.',
    danger: '**Wenn du hier schreibst**',
    d1: 'wird deine Nachricht **gelöscht**',
    d2: 'wird dein Konto **sofort gebannt**, ohne Vorwarnung',
    sur: '**Kein Risiko, wenn du**',
    s1: 'diesen Kanal liest oder verlässt',
    s2: 'auf den Übersetzungs-Button klickst',
    fin: 'Echte Mitglieder haben **keinen Grund**, hier zu schreiben. Viel Spaß auf dem Rest des Servers!',
  },
  it: {
    titre: 'Canale trappola · non scrivere qui',
    piege: "Questo canale è un'**esca anti-raid**",
    explication: 'Bot e raid scrivono ovunque: è qui che vengono presi.',
    danger: '**Se scrivi qui**',
    d1: 'il tuo messaggio viene **eliminato**',
    d2: "il tuo account viene **bannato all'istante**, senza preavviso",
    sur: '**Nessun rischio se**',
    s1: 'leggi questo canale, o lo lasci',
    s2: 'clicchi sul pulsante di traduzione',
    fin: 'Un vero membro **non ha motivo** di scrivere qui. Goditi il resto del server!',
  },
  pt: {
    titre: 'Canal armadilha · não escreva aqui',
    piege: 'Este canal é uma **isca anti-raid**',
    explication: 'Bots e raids escrevem em todo lugar: é aqui que eles são pegos.',
    danger: '**Se você escrever aqui**',
    d1: 'sua mensagem é **apagada**',
    d2: 'sua conta é **banida na hora**, sem aviso',
    sur: '**Nenhum risco se você**',
    s1: 'ler este canal, ou sair dele',
    s2: 'clicar no botão de tradução',
    fin: 'Um membro de verdade **não tem motivo** para escrever aqui. Aproveite o resto do servidor!',
  },
  ru: {
    titre: 'Канал-ловушка · ничего здесь не пишите',
    piege: 'Этот канал служит **приманкой против рейдов**',
    explication: 'Боты и рейдеры пишут везде: здесь они и попадаются.',
    danger: '**Если вы напишете здесь**',
    d1: 'ваше сообщение будет **удалено**',
    d2: 'ваш аккаунт будет **сразу забанен**, без предупреждения',
    sur: '**Никакого риска, если вы**',
    s1: 'читаете этот канал или покидаете его',
    s2: 'нажимаете кнопку перевода',
    fin: 'Настоящим участникам **незачем** здесь писать. Приятного времени на остальном сервере!',
  },
  tr: {
    titre: 'Tuzak kanal · buraya bir şey yazma',
    piege: 'Bu kanal bir **anti-raid tuzağı**',
    explication: 'Botlar ve raidler her yere yazar: burada yakalanırlar.',
    danger: '**Buraya yazarsan**',
    d1: 'mesajın **silinir**',
    d2: 'hesabın uyarı olmadan **anında yasaklanır**',
    sur: '**Hiçbir risk yok, eğer**',
    s1: 'bu kanalı okursan ya da çıkarsan',
    s2: 'çeviri butonuna tıklarsan',
    fin: 'Gerçek bir üyenin buraya yazması için **hiçbir sebep yok**. Sunucunun geri kalanının tadını çıkar!',
  },
  pl: {
    titre: 'Kanał-pułapka · nic tu nie pisz',
    piege: 'Ten kanał to **przynęta anty-raidowa**',
    explication: 'Boty i raidy piszą wszędzie: tutaj wpadają w pułapkę.',
    danger: '**Jeśli tu napiszesz**',
    d1: 'twoja wiadomość zostanie **usunięta**',
    d2: 'twoje konto zostanie **natychmiast zbanowane**, bez ostrzeżenia',
    sur: '**Bez żadnego ryzyka, jeśli**',
    s1: 'czytasz ten kanał albo go opuszczasz',
    s2: 'klikasz przycisk tłumaczenia',
    fin: 'Prawdziwy członek **nie ma powodu**, żeby tu pisać. Miłego pobytu na reszcie serwera!',
  },
  nl: {
    titre: 'Valkanaal · typ hier niets',
    piege: 'Dit kanaal is een **anti-raid lokaas**',
    explication: 'Bots en raiders posten overal: hier worden ze betrapt.',
    danger: '**Als je hier typt**',
    d1: 'wordt je bericht **verwijderd**',
    d2: 'wordt je account **direct verbannen**, zonder waarschuwing',
    sur: '**Geen enkel risico als je**',
    s1: 'dit kanaal leest of verlaat',
    s2: 'op de vertaalknop klikt',
    fin: 'Echte leden hebben **geen reden** om hier te typen. Veel plezier op de rest van de server!',
  },
  ja: {
    titre: 'トラップチャンネル・ここには書き込まないで',
    piege: 'このチャンネルは**レイド対策のおとり**です',
    explication: 'ボットやレイドはあらゆる場所に書き込むので、ここで捕まります。',
    danger: '**ここに書き込むと**',
    d1: 'メッセージは**削除**されます',
    d2: 'アカウントは警告なしで**即座にBAN**されます',
    sur: '**次のことは安全です**',
    s1: 'このチャンネルを読む、または離れる',
    s2: '翻訳ボタンを押す',
    fin: '本物のメンバーがここに書き込む**理由はありません**。サーバーのほかの場所を楽しんでね！',
  },
  ko: {
    titre: '함정 채널 · 여기에 아무것도 쓰지 마세요',
    piege: '이 채널은 **레이드 방지용 미끼**입니다',
    explication: '봇과 레이드는 어디에나 글을 쓰기 때문에, 여기서 잡힙니다.',
    danger: '**여기에 글을 쓰면**',
    d1: '메시지가 **삭제**됩니다',
    d2: '계정이 경고 없이 **즉시 차단**됩니다',
    sur: '**다음은 안전합니다**',
    s1: '이 채널을 읽거나 나가기',
    s2: '번역 버튼 누르기',
    fin: '진짜 멤버라면 여기에 글을 쓸 **이유가 없습니다**. 서버의 다른 곳을 즐겨 주세요!',
  },
  zh: {
    titre: '陷阱频道 · 请勿在此发言',
    piege: '此频道是一个**反突袭诱饵**',
    explication: '机器人和突袭者会到处发消息，它们会在这里被抓住。',
    danger: '**如果你在这里发言**',
    d1: '你的消息会被**删除**',
    d2: '你的账号会被**立即封禁**，没有任何警告',
    sur: '**以下操作完全安全**',
    s1: '阅读或离开此频道',
    s2: '点击翻译按钮',
    fin: '真正的成员**没有理由**在这里发言。祝你在服务器的其他地方玩得开心！',
  },
};

/**
 * L'avertissement complet, dans la langue voulue.
 *
 * @param {string} [langue] - une langue Discord (« fr », « pt-BR »,
 *   « zh-CN »…) ; une langue sans traduction reçoit l'anglais
 * @returns {string} la description de l'encart
 */
function description(langue) {
  const t = TEXTES[String(langue || '').slice(0, 2).toLowerCase()] || TEXTES.en;
  return [
    `## ${E('interdit')} ${t.titre}`,
    `> ${t.piege} ${E('miel')}`,
    `> ${t.explication}`,
    '​',
    `${E('non')} ${t.danger}`,
    `> ➜ ${t.d1}`,
    `> ➜ ${t.d2}`,
    '​',
    `${E('ok')} ${t.sur}`,
    `> ➜ ${t.s1}`,
    `> ➜ ${t.s2}`,
    '​',
    `${E('poulpi')} ${t.fin}`,
  ].join('\n');
}

module.exports = { description, LANGUES: Object.keys(TEXTES), TEXTES };
