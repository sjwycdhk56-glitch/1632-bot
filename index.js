const http = require('http');
const D = require('discord.js');
const V = require('@discordjs/voice');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');
const { MongoClient } = require('mongodb');
const sharp = require('sharp');
const { GIFEncoder, quantize, applyPalette } = require('gifenc');

const PREFIX = '.';
const TWEET = '1580240655001587923';
const ITIRAF = '1580971790145032223';
const SES = '1577673252040478851';
const TWEET_PANEL = '1581761549045866691';
const ITIRAF_PANEL = '1581762478658945145';
const RENK = 0x14213d;
const GIF = { kiss: process.env.GIF_KISS, hug: process.env.GIF_HUG, sex: process.env.GIF_SEX, miyav: process.env.GIF_MIYAV };
const P = D.PermissionFlagsBits;
const GIZLI = D.MessageFlags.Ephemeral;

GlobalFonts.registerFromPath(require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'), 'DV');
GlobalFonts.registerFromPath(require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf'), 'DVB');

const client = new D.Client({
  intents: ['Guilds', 'GuildMessages', 'MessageContent', 'GuildMembers', 'GuildPresences', 'GuildVoiceStates'],
  allowedMentions: { parse: [], repliedUser: false },
});
const mongo = new MongoClient(process.env.MONGODB_URI || 'mongodb://localhost');
let tweets;

/* ---------- Yardımcılar ---------- */
const embed = (baslik, metin) => {
  const e = new D.EmbedBuilder().setColor(RENK).setFooter({ text: '1632' });
  if (baslik) e.setTitle(baslik);
  if (metin) e.setDescription(metin);
  return e;
};
const cevap = (m, baslik, metin) => m.reply({ embeds: [embed(baslik, metin)] });
const gizli = (i, metin) => {
  const o = { embeds: [embed(null, metin)], flags: GIZLI };
  return i.deferred || i.replied ? i.followUp(o) : i.reply(o);
};
const buton = (id, yazi) => new D.ButtonBuilder().setCustomId(id).setLabel(yazi).setStyle(D.ButtonStyle.Secondary);
const satir = (...b) => new D.ActionRowBuilder().addComponents(...b);
const modal = (id, baslik, max) => new D.ModalBuilder().setCustomId(id).setTitle(baslik).addComponents(
  satir(new D.TextInputBuilder().setCustomId('metin').setLabel('Metnin').setStyle(D.TextInputStyle.Paragraph).setMaxLength(max).setRequired(true)));

/* ---------- Çizim ---------- */
async function kart(h, sagYazi, sagAvatar) {
  const c = createCanvas(800, h), x = c.getContext('2d');
  const g = x.createRadialGradient(400, 0, 20, 400, 0, Math.max(650, h));
  g.addColorStop(0, '#1b2850'); g.addColorStop(0.6, '#0a0e1d'); g.addColorStop(1, '#040509');
  kutu(x, 0, 0, 800, h, g, 28);
  x.strokeStyle = '#222c52'; x.lineWidth = 2; x.beginPath(); x.roundRect(1, 1, 798, h - 2, 28); x.stroke();
  await resim(x, avatar(client.user), 45, 35, 64, 14);
  yaz(x, '1 6 3 2', 128, 77, 28, '#fff', true);
  x.textAlign = 'right';
  yaz(x, sagYazi, sagAvatar ? 675 : 755, 76, 26, '#fff', true, 340);
  x.textAlign = 'left';
  if (sagAvatar) await resim(x, sagAvatar, 691, 35, 64, 14);
  kutu(x, 45, 130, 710, h - 175, '#111216');
  return [c, x];
}
function kutu(x, a, b, w, h, renk, r = 18) {
  x.fillStyle = renk; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill();
}
function yaz(x, metin, a, b, boyut = 24, renk = '#fff', kalin = false, max) {
  x.font = `${boyut}px ${kalin ? 'DVB' : 'DV'}`; x.fillStyle = renk;
  x.fillText(metin, a, b, max);
}
function satirlar(metin, w, boyut) {
  const x = createCanvas(1, 1).getContext('2d');
  x.font = `${boyut}px DV`;
  const sonuc = [];
  for (const paragraf of metin.split('\n')) {
    let s = '';
    for (const harf of paragraf) {
      if (x.measureText(s + harf).width > w) {
        const bosluk = s.lastIndexOf(' ');
        sonuc.push(bosluk > 0 ? s.slice(0, bosluk) : s);
        s = bosluk > 0 ? s.slice(bosluk + 1) : '';
      }
      s += harf;
    }
    sonuc.push(s);
  }
  return sonuc.slice(0, 30);
}
async function resim(x, url, a, b, boyut, r = boyut / 2) {
  const img = url ? await loadImage(url).catch(() => null) : null;
  x.save(); x.beginPath(); x.roundRect(a, b, boyut, boyut, r); x.clip();
  x.fillStyle = '#2a3350'; x.fillRect(a, b, boyut, boyut);
  if (img) x.drawImage(img, a, b, boyut, boyut);
  x.restore();
}
const avatar = (u) => u.displayAvatarURL({ extension: 'png', size: 256 });
const dosya = (c, ad) => new D.AttachmentBuilder(c.toBuffer('image/png'), { name: ad });

async function tweetKarti(t) {
  const s = satirlar(t.text, 650, 30);
  const h = Math.max(500, 340 + s.length * 42);
  const [c, x] = await kart(h, '@' + t.username, t.avatar);
  x.textAlign = 'center';
  s.forEach((l, i) => yaz(x, l, 400, 130 + (h - 260 - s.length * 42) / 2 + 40 + i * 42, 30, '#fff', true));
  const tarih = new Date(t.at).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' });
  yaz(x, `${tarih}  •  ♥ ${t.likes.length} Beğeni  •  ${t.comments.length} Yorum`, 400, h - 75, 19, '#b9c0d6', false, 670);
  return dosya(c, 'tweet.png');
}
const tweetButonlari = () => satir(buton('tw_like', '❤️ Beğen'), buton('tw_com', '💬 Yorum Yap'), buton('tw_view', '👁 Yorumları Gör'));

async function itirafKarti(metin, uye) {
  const s = satirlar(metin, 650, 28);
  const h = Math.max(470, 260 + s.length * 40);
  const [c, x] = await kart(h, uye ? uye.displayName : '', uye && avatar(uye));
  if (!uye) await resim(x, null, 691, 35, 64, 14);
  if (!uye) x.textAlign = 'right', yaz(x, 'Anonim Kullanıcı', 675, 76, 26, '#fff', true);
  x.textAlign = 'center';
  s.forEach((l, i) => yaz(x, l, 400, 130 + (h - 175 - s.length * 40) / 2 + 30 + i * 40, 28, '#fff', true));
  return dosya(c, 'itiraf.png');
}

// Render'da GIF_* tanımlı değilse nekos.best'ten rastgele anime GIF alınır
const UA = { 'User-Agent': '1632-bot' };
const KATEGORI = { kiss: 'kiss', hug: 'hug', sex: 'wink' };
async function gifBul(tur) {
  if (GIF[tur]) return GIF[tur];
  if (!KATEGORI[tur]) return null;
  try {
    const r = await fetch(`https://nekos.best/api/v2/${KATEGORI[tur]}`, { headers: UA, signal: AbortSignal.timeout(10000) });
    return (await r.json()).results[0].url;
  } catch (e) {
    console.error('GIF hatası:', e.message);
    return null;
  }
}

// Tasarımdaki kart + içinde hareketli GIF
async function gifKart(url, baslik, metin, uye) {
  const [c, x] = await kart(640, uye.displayName, avatar(uye));
  x.textAlign = 'center';
  yaz(x, baslik, 400, 180, 30, '#fff', true, 660);
  yaz(x, metin, 400, 220, 22, '#b9c0d6', false, 660);
  if (!url) return dosya(c, 'kart.png');
  try {
    const yanit = await fetch(url, { headers: UA, signal: AbortSignal.timeout(10000) });
    if (!yanit.ok) throw new Error(`GIF indirilemedi (${yanit.status})`);
    const veri = Buffer.from(await yanit.arrayBuffer());
    const bilgi = await sharp(veri, { animated: true }).metadata();
    const adet = bilgi.pages || 1;
    const { data, info } = await sharp(veri, { animated: true })
      .resize({ width: 660, height: 330, fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const g = info.width, y = info.height / adet;
    const kare = createCanvas(g, y), kx = kare.getContext('2d');
    const cikti = createCanvas(600, 480), ox = cikti.getContext('2d');
    const oran = Math.min(660 / g, 330 / y);
    const gif = GIFEncoder();
    const atla = Math.ceil(adet / 30);
    for (let n = 0; n < adet; n += atla) {
      const resimVerisi = kx.createImageData(g, y);
      resimVerisi.data.set(data.subarray(n * g * y * 4, (n + 1) * g * y * 4));
      kx.putImageData(resimVerisi, 0, 0);
      x.fillStyle = '#111216'; x.fillRect(70, 245, 660, 330);
      x.drawImage(kare, 400 - g * oran / 2, 410 - y * oran / 2, g * oran, y * oran);
      ox.drawImage(c, 0, 0, 600, 480);
      const pikseller = ox.getImageData(0, 0, 600, 480).data;
      const palet = quantize(pikseller, 256);
      gif.writeFrame(applyPalette(pikseller, palet), 600, 480, { palette: palet, delay: (bilgi.delay?.[n] || 100) * atla });
      await new Promise((r) => setImmediate(r));
    }
    gif.finish();
    return new D.AttachmentBuilder(Buffer.from(gif.bytes()), { name: 'kart.gif' });
  } catch (e) {
    console.error('GIF hatası:', e.message);
    yaz(x, 'GIF yüklenemedi', 400, 420, 22, '#b9c0d6');
    return dosya(c, 'kart.png');
  }
}

/* ---------- Ses ---------- */
let elleCikti = false, baglaniyor = false, zamanlayici = null;
function tekrarDene() {
  if (elleCikti || zamanlayici) return;
  zamanlayici = setTimeout(() => { zamanlayici = null; baglan(); }, 10000);
}
const kapat = (b) => { if (b && b.state.status !== V.VoiceConnectionStatus.Destroyed) b.destroy(); };

async function baglan() {
  if (elleCikti || baglaniyor) return false;
  baglaniyor = true;
  let b;
  try {
    const kanal = await client.channels.fetch(SES);
    kapat(V.getVoiceConnection(kanal.guild.id));
    b = V.joinVoiceChannel({ channelId: SES, guildId: kanal.guild.id, adapterCreator: kanal.guild.voiceAdapterCreator, selfDeaf: true });
    b.on('error', (e) => console.error('Ses hatası:', e.message));
    b.on(V.VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          V.entersState(b, V.VoiceConnectionStatus.Signalling, 5000),
          V.entersState(b, V.VoiceConnectionStatus.Connecting, 5000),
        ]);
      } catch { kapat(b); tekrarDene(); }
    });
    await V.entersState(b, V.VoiceConnectionStatus.Ready, 20000);
    if (elleCikti) kapat(b);
    return !elleCikti;
  } catch (e) {
    console.error('Ses bağlantısı kurulamadı:', e.message);
    kapat(b); tekrarDene();
    return false;
  } finally { baglaniyor = false; }
}

/* ---------- Komutlar ---------- */
const hedef = (m) => m.mentions.members.first();
function yetki(m, izin) {
  if (!m.member.permissions.has(izin)) return cevap(m, 'Yetkin yok', 'Bu komutu kullanamazsın.'), false;
  if (!m.guild.members.me.permissionsIn(m.channel).has(izin)) return cevap(m, 'İznim yok', 'Botun bu işlem için yetkisi eksik.'), false;
  return true;
}
const ustunMu = (m, u) => m.guild.ownerId === m.author.id || m.member.roles.highest.comparePositionTo(u.roles.highest) > 0;

async function gifKomutu(m, tur, baslik, metin) {
  const u = hedef(m);
  if (!u) return cevap(m, 'Eksik', 'Birini etiketlemelisin.');
  await m.channel.sendTyping().catch(() => {});
  const yazi = `${m.member.displayName}, ${metin.replace('@', u.displayName)}`;
  return m.reply({ files: [await gifKart(await gifBul(tur), baslik, yazi, m.member)] });
}

async function panel(m, kanal, baslik, metin, butonlar) {
  if (m.channelId !== kanal) return cevap(m, 'Yanlış kanal', `Bu komut yalnızca <#${kanal}> kanalında kullanılır.`);
  if (!m.member.permissions.has(P.Administrator)) return cevap(m, 'Yetkin yok', 'Yalnızca yöneticiler kullanabilir.');
  return m.channel.send({ embeds: [embed(baslik, metin)], components: [butonlar] });
}

const komut = {
  help: (m) => m.reply({ embeds: [embed('1632 Yardım').addFields(
    { name: 'Sosyal Komutlar', value: '`.ship` `.kiss` `.hug` `.sex` `.miyav` `.spo`' },
    { name: 'Moderasyon Komutları', value: '`.ban @kişi [sebep]`\n`.mute @kişi [süre: 10dk, 2saat, 1gün]`\n`.unmute @kişi`\n`.sil [1-1000]`' },
    { name: 'Tweet Sistemi', value: '`.tweetpanel`' },
    { name: 'İtiraf Sistemi', value: '`.itirafpanel`' },
    { name: 'Ses Komutları', value: '`.join` `.ses` `.leave`' })] }),

  kiss: (m) => gifKomutu(m, 'kiss', 'Bir öpücük geldi', '@ adlı kullanıcıyı öptü.'),
  hug: (m) => gifKomutu(m, 'hug', 'Sımsıkı sarılma', '@ adlı kullanıcıya sarıldı.'),
  sex: (m) => gifKomutu(m, 'sex', 'Serdar yavaş!', '@ adlı kullanıcıya göz kırptı.'),
  miyav: async (m) => m.reply({ files: [await gifKart(GIF.miyav, 'Miyav!', 'Miyav miyav!', m.member)] }),

  async ship(m) {
    let u = hedef(m);
    if (!u) {
      if (m.guild.members.cache.size < m.guild.memberCount) await m.guild.members.fetch().catch(() => {});
      u = m.guild.members.cache.filter((k) => !k.user.bot && k.id !== m.author.id).random();
    }
    if (!u) return cevap(m, 'Ship', 'Uygun kimse bulunamadı.');
    const yuzde = Number(BigInt(m.author.id) % 997n + BigInt(u.id) % 997n) % 101;
    const [c, x] = await kart(520, 'Uyum Ölçer');
    x.textAlign = 'center';
    await resim(x, avatar(m.member), 90, 175, 180, 40);
    await resim(x, avatar(u), 530, 175, 180, 40);
    yaz(x, '♥', 400, 260, 80);
    yaz(x, `%${yuzde}`, 400, 330, 52, '#fff', true);
    kutu(x, 90, 390, 620, 12, '#27305a', 6);
    if (yuzde) kutu(x, 90, 390, 6.2 * yuzde, 12, '#fff', 6);
    yaz(x, `${m.member.displayName} & ${u.displayName}`, 400, 445, 24, '#fff', true, 640);
    return m.reply({ files: [dosya(c, 'ship.png')] });
  },

  async spo(m) {
    const u = hedef(m) || m.member;
    const a = u.presence?.activities.find((k) => k.name === 'Spotify' && k.type === D.ActivityType.Listening);
    if (!a) return cevap(m, 'Spotify', `${u} şu an Spotify dinlemiyor veya etkinliği gizli.`);
    const [c, x] = await kart(480, u.displayName, avatar(u));
    await resim(x, a.assets?.largeImageURL({ extension: 'png' }), 70, 155, 200, 18);
    yaz(x, a.details || '-', 300, 215, 32, '#fff', true, 430);
    yaz(x, a.state || '-', 300, 265, 24, '#b9c0d6', false, 430);
    yaz(x, a.assets?.largeText || '', 300, 305, 20, '#b9c0d6', false, 430);
    const bas = a.timestamps?.start?.getTime(), son = a.timestamps?.end?.getTime();
    if (bas && son) {
      const sure = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
      const gecen = Math.max(0, Math.min(Date.now() - bas, son - bas));
      kutu(x, 70, 385, 660, 8, '#27305a', 4);
      kutu(x, 70, 385, Math.max(8, 660 * gecen / (son - bas)), 8, '#fff', 4);
      yaz(x, `${sure(gecen)} / ${sure(son - bas)}`, 610, 420, 18, '#b9c0d6');
    }
    const o = { files: [dosya(c, 'spo.png')] };
    if (a.syncId) o.components = [satir(new D.ButtonBuilder().setLabel('Spotify’da Aç').setStyle(D.ButtonStyle.Link).setURL(`https://open.spotify.com/track/${a.syncId}`))];
    return m.reply(o);
  },

  async ban(m, args) {
    if (!yetki(m, P.BanMembers)) return;
    const u = hedef(m);
    if (!u || !u.bannable || !ustunMu(m, u)) return cevap(m, 'Ban', 'Geçerli bir kişi etiketle (rolü senden ve bottan düşük olmalı).');
    const sebep = args.filter((a) => !a.startsWith('<@')).join(' ') || 'Sebep belirtilmedi';
    await u.ban({ reason: `${m.author.tag}: ${sebep}`.slice(0, 500) });
    return cevap(m, 'Yasaklandı', `${u.user.tag}\nSebep: ${sebep}`);
  },

  async mute(m, args) {
    if (!yetki(m, P.ModerateMembers)) return;
    const u = hedef(m);
    if (!u || !u.moderatable || !ustunMu(m, u)) return cevap(m, 'Mute', 'Bu kişiyi susturamazsın.');
    const yazi = args.find((a) => !a.startsWith('<@')) || '10dk';
    const es = yazi.match(/^(\d+)(sn|s|dk|m|saat|sa|h|gün|g|d)?$/i);
    const carpan = { sn: 1, s: 1, dk: 60, m: 60, saat: 3600, sa: 3600, h: 3600, 'gün': 86400, g: 86400, d: 86400 };
    const ms = es ? es[1] * carpan[(es[2] || 'dk').toLowerCase()] * 1000 : 0;
    if (!ms || ms > 28 * 86400000) return cevap(m, 'Mute', 'Süre örneği: 10dk, 2saat, 1gün (en fazla 28 gün).');
    await u.timeout(ms, `${m.author.tag}`);
    return cevap(m, 'Susturuldu', `${u} • ${yazi}`);
  },

  async unmute(m) {
    if (!yetki(m, P.ModerateMembers)) return;
    const u = hedef(m);
    if (!u || !u.moderatable || !ustunMu(m, u)) return cevap(m, 'Unmute', 'Bu kişi için işlem yapamazsın.');
    await u.timeout(null);
    return cevap(m, 'Susturma kaldırıldı', `${u}`);
  },

  async sil(m, args) {
    if (!yetki(m, P.ManageMessages)) return;
    let kalan = Number(args[0]);
    if (!Number.isInteger(kalan) || kalan < 1 || kalan > 1000) return cevap(m, 'Sil', '1 ile 1000 arasında bir sayı yaz.');
    let once = m.id, silinen = 0;
    while (kalan > 0) {
      const grup = await m.channel.messages.fetch({ limit: Math.min(kalan, 100), before: once });
      if (!grup.size) break;
      once = grup.last().id;
      kalan -= grup.size;
      const yeni = grup.filter((x) => Date.now() - x.createdTimestamp < 13.9 * 86400000);
      if (yeni.size) silinen += (await m.channel.bulkDelete(yeni, true)).size;
      if (yeni.size < grup.size) break;
    }
    await m.delete().catch(() => {});
    const bilgi = await m.channel.send({ embeds: [embed(null, `${silinen} mesaj silindi. (14 günden eskiler silinemez.)`)] });
    setTimeout(() => bilgi.delete().catch(() => {}), 5000);
  },

  tweetpanel: (m) => panel(m, TWEET_PANEL, 'Tweet At', 'En fazla 280 karakter.', satir(buton('tw_new', 'TWEET AT'))),
  itirafpanel: (m) => panel(m, ITIRAF_PANEL, '🤍 İtiraf Et', 'Açık itirafta adın görünür, anonim itirafta adın gizli kalır.', satir(buton('it_acik', 'AÇIK İTİRAF'), buton('it_anonim', 'ANONİM İTİRAF'))),

  async join(m) {
    elleCikti = false;
    const b = V.getVoiceConnection(m.guild.id);
    if (b?.state.status === V.VoiceConnectionStatus.Ready && m.guild.members.me.voice.channelId === SES) return cevap(m, 'Ses', 'Zaten ses kanalındayım.');
    return cevap(m, 'Ses', (await baglan()) ? 'Ses kanalına bağlandım.' : 'Şu an bağlanamadım, tekrar deneyeceğim.');
  },
  ses: (m) => komut.join(m),
  leave(m) {
    elleCikti = true;
    clearTimeout(zamanlayici); zamanlayici = null;
    kapat(V.getVoiceConnection(m.guild.id));
    return cevap(m, 'Ses', 'Ses kanalından çıktım.');
  },
};

client.on(D.Events.MessageCreate, async (m) => {
  if (!m.guild || !m.member || m.author.bot || !m.content.startsWith(PREFIX)) return;
  const args = m.content.slice(PREFIX.length).trim().split(/\s+/);
  const ad = args.shift().toLowerCase();
  if (!Object.hasOwn(komut, ad)) return;
  try { await komut[ad](m, args); }
  catch (e) { console.error(e); cevap(m, 'Hata', 'İşlem yapılamadı. İzinlerimi kontrol et.').catch(() => {}); }
});

/* ---------- Butonlar ve modallar ---------- */
client.on(D.Events.InteractionCreate, async (i) => {
  try {
    const id = i.customId;
    if (i.isButton()) {
      if (id === 'tw_new') return await i.showModal(modal('tw_send', 'Tweet At', 280));
      if (id.startsWith('it_')) return await i.showModal(modal(id + '_m', 'İtiraf', 800));
      if (id === 'tw_com') return await i.showModal(modal(`tw_cm:${i.message.id}`, 'Yorum Yap', 200));
      const t = await tweets.findOne({ _id: i.message.id });
      if (!t) return await gizli(i, 'Tweet kaydı bulunamadı.');
      if (id === 'tw_view') {
        const liste = t.comments.slice(-15).map((y) => `<@${y.u}>: ${D.escapeMarkdown(y.t)}`).join('\n');
        return await gizli(i, liste.slice(0, 4000) || 'Henüz yorum yok.');
      }
      if (id === 'tw_like') {
        await i.deferUpdate();
        const islem = t.likes.includes(i.user.id) ? '$pull' : '$addToSet';
        await tweets.updateOne({ _id: t._id }, { [islem]: { likes: i.user.id } });
        const yeni = await tweets.findOne({ _id: t._id });
        await i.editReply({ files: [await tweetKarti(yeni)], attachments: [] });
      }
      return;
    }
    if (!i.isModalSubmit()) return;
    const metin = i.fields.getTextInputValue('metin').trim();
    await i.deferReply({ flags: GIZLI });
    const bitti = (s) => i.editReply({ embeds: [embed(null, s)] });
    if (!metin) return await bitti('Boş metin gönderilemez.');

    if (id === 'tw_send') {
      const t = { userId: i.user.id, name: i.member.displayName, username: i.user.username, avatar: avatar(i.member), text: metin, at: Date.now(), likes: [], comments: [] };
      const kanal = await client.channels.fetch(TWEET);
      const msg = await kanal.send({ files: [await tweetKarti(t)], components: [tweetButonlari()] });
      await tweets.insertOne({ _id: msg.id, ...t });
      return await bitti('Tweetin paylaşıldı.');
    }
    if (id.startsWith('tw_cm:')) {
      const mid = id.split(':')[1];
      const r = await tweets.updateOne({ _id: mid }, { $push: { comments: { u: i.user.id, t: metin, at: Date.now() } } });
      if (!r.matchedCount) return await bitti('Tweet kaydı bulunamadı.');
      const msg = await i.channel.messages.fetch(mid);
      await msg.edit({ files: [await tweetKarti(await tweets.findOne({ _id: mid }))], attachments: [] });
      return await bitti('Yorumun eklendi.');
    }
    if (id.startsWith('it_')) {
      // Anonim itirafta gönderen hiçbir yere kaydedilmez ve loglanmaz
      const uye = id === 'it_acik_m' ? i.member : null;
      const kanal = await client.channels.fetch(ITIRAF);
      await kanal.send({ content: uye ? `İtiraf sahibi: ${uye}` : undefined, files: [await itirafKarti(metin, uye)] });
      return await bitti('İtirafın gönderildi.');
    }
  } catch (e) {
    console.error(e.message);
    gizli(i, 'Bir hata oluştu, tekrar dene.').catch(() => {});
  }
});

/* ---------- Başlatma ---------- */
client.on(D.Events.VoiceStateUpdate, (_, yeni) => {
  if (yeni.id === client.user.id && yeni.channelId && yeni.channelId !== SES) tekrarDene();
});
client.once(D.Events.ClientReady, () => { console.log(`${client.user.tag} hazır`); baglan(); });
client.on('error', (e) => console.error(e));
process.on('unhandledRejection', (e) => console.error(e));

http.createServer((_, res) => res.end('1632 aktif')).listen(process.env.PORT || 3000);

function bellek() {
  const kayit = new Map();
  return {
    findOne: async ({ _id }) => kayit.get(_id) || null,
    insertOne: async (t) => { kayit.set(t._id, t); },
    updateOne: async ({ _id }, u) => {
      const t = kayit.get(_id);
      if (!t) return { matchedCount: 0 };
      if (u.$push) t.comments.push(u.$push.comments);
      if (u.$addToSet && !t.likes.includes(u.$addToSet.likes)) t.likes.push(u.$addToSet.likes);
      if (u.$pull) t.likes = t.likes.filter((x) => x !== u.$pull.likes);
      return { matchedCount: 1 };
    },
  };
}

(async () => {
  const token = process.env.DISCORD_TOKEN || process.env.TOKEN;
  if (!token) throw new Error('DISCORD_TOKEN gerekli.');
  if (process.env.MONGODB_URI) {
    await mongo.connect();
    tweets = mongo.db('bot1632').collection('tweets');
  } else {
    console.warn('MONGODB_URI yok: beğeni ve yorumlar yeniden başlatınca silinir.');
    tweets = bellek();
  }
  await client.login(token);
})().catch((e) => { console.error(e.message); process.exit(1); });
