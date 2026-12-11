
const {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionsBitField,
  ActivityType,
  Events,
  AttachmentBuilder
} = require("discord.js");

const {
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus
} = require("@discordjs/voice");

const { createCanvas, loadImage } = require("@napi-rs/canvas");

// ==================== AYARLAR ====================

const PREFIX = ".";
const TWEET_CHANNEL_ID = "1580240655001587923";
const CONFESSION_CHANNEL_ID = "1580971790145032223";
const VOICE_CHANNEL_ID = "1577673252040478851";

const COLOR = 0x641B2E;
const FOOTER = "1632";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildVoiceStates
  ],
  partials: [Partials.Channel, Partials.Message]
});

const tweets = new Map();
const manualVoiceLeave = new Set();
const reconnectTimers = new Map();

// ==================== TASARIM ====================

function embed(title, description) {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: FOOTER })
    .setTimestamp();
}

function randomItem(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function isAdmin(member) {
  return member.permissions.has(PermissionsBitField.Flags.Administrator) ||
    member.permissions.has(PermissionsBitField.Flags.ManageGuild);
}

function getMention(message) {
  return message.mentions.members.first();
}

function tweetButtons(messageId, likeCount = 0) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`tweet_like:${messageId}`)
      .setLabel(`Beğen · ${likeCount}`)
      .setEmoji("❤️")
      .setStyle(ButtonStyle.Danger),

    new ButtonBuilder()
      .setCustomId(`tweet_comment:${messageId}`)
      .setLabel("Yorum Yap")
      .setEmoji("💬")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId(`tweet_view:${messageId}`)
      .setLabel("Yorumları Gör")
      .setEmoji("👁️")
      .setStyle(ButtonStyle.Secondary)
  );
}

// ==================== TWEET GÖRSELİ ====================

async function createTweetImage(user, text) {
  const canvas = createCanvas(1200, 675);
  const ctx = canvas.getContext("2d");

  // Arka plan
  const gradient = ctx.createLinearGradient(0, 0, 1200, 675);
  gradient.addColorStop(0, "#090909");
  gradient.addColorStop(0.65, "#160D11");
  gradient.addColorStop(1, "#35121F");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1200, 675);

  // Dekoratif bordo çizgi
  ctx.fillStyle = "#8B2948";
  ctx.fillRect(0, 0, 12, 675);

  // Kart
  ctx.fillStyle = "#151115";
  ctx.beginPath();
  ctx.roundRect(55, 45, 1090, 585, 30);
  ctx.fill();

  // Profil fotoğrafı
  try {
    const avatar = await loadImage(
      user.displayAvatarURL({ extension: "png", size: 256 })
    );

    ctx.save();
    ctx.beginPath();
    ctx.arc(130, 125, 43, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(avatar, 87, 82, 86, 86);
    ctx.restore();
  } catch {
    ctx.fillStyle = "#76243E";
    ctx.beginPath();
    ctx.arc(130, 125, 43, 0, Math.PI * 2);
    ctx.fill();
  }

  // İstifadəçi adı
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 34px Arial";
  ctx.fillText(user.username, 195, 119);

  ctx.fillStyle = "#A99CA2";
  ctx.font = "23px Arial";
  ctx.fillText("@1632 · ŞİMDİ", 195, 155);

  // Tweet mətni
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 43px Arial";

  const words = text.split(/\s+/);
  const lines = [];
  let line = "";

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;

    if (ctx.measureText(test).width > 970 && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }

  if (line) lines.push(line);

  const maxLines = 7;
  const visibleLines = lines.slice(0, maxLines);

  visibleLines.forEach((item, index) => {
    ctx.fillText(item, 100, 255 + index * 58);
  });

  if (lines.length > maxLines) {
    ctx.fillStyle = "#B88A9A";
    ctx.font = "24px Arial";
    ctx.fillText("...", 100, 255 + maxLines * 58);
  }

  // Alt hissə
  ctx.fillStyle = "#8B2948";
  ctx.fillRect(100, 565, 1000, 2);

  ctx.fillStyle = "#D9C6CD";
  ctx.font = "bold 25px Arial";
  ctx.fillText("1632", 100, 605);

  ctx.fillStyle = "#8E7C83";
  ctx.font = "21px Arial";
  ctx.fillText("DÜŞÜNCELERİNİ PAYLAŞ", 830, 605);

  return canvas.toBuffer("image/png");
}

// ==================== SES SİSTEMİ ====================

async function connectToVoice(guild) {
  try {
    if (manualVoiceLeave.has(guild.id)) return;

    const channel = await guild.channels.fetch(VOICE_CHANNEL_ID);

    if (!channel || !channel.isVoiceBased()) {
      console.log("Ses kanalı bulunamadı.");
      return;
    }

    const oldConnection = getVoiceConnection(guild.id);

    if (oldConnection &&
        oldConnection.state.status !== VoiceConnectionStatus.Destroyed) {
      return;
    }

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: true
    });

    console.log("1632 ses kanalına bağlanıyor.");

    connection.on(VoiceConnectionStatus.Ready, () => {
      console.log("1632 ses kanalına bağlandı.");
    });

    connection.on(VoiceConnectionStatus.Disconnected, () => {
      if (manualVoiceLeave.has(guild.id)) return;

      if (reconnectTimers.has(guild.id)) {
        clearTimeout(reconnectTimers.get(guild.id));
      }

      const timer = setTimeout(() => {
        reconnectTimers.delete(guild.id);

        if (manualVoiceLeave.has(guild.id)) return;

        const current = getVoiceConnection(guild.id);

        if (current) current.destroy();

        connectToVoice(guild);
      }, 8000);

      reconnectTimers.set(guild.id, timer);
    });

    connection.on("error", error => {
      console.log("Ses bağlantısı hatası:", error.message);
    });

  } catch (error) {
    console.log("Ses bağlantısı kurulamadı:", error.message);
  }
}

// ==================== BOT AÇILIŞI ====================

client.once(Events.ClientReady, async () => {
  console.log(`${client.user.tag} aktif!`);

  client.user.setPresence({
    activities: [{ name: "1632", type: ActivityType.Playing }],
    status: "online"
  });

  for (const guild of client.guilds.cache.values()) {
    await connectToVoice(guild);
  }
});

// ==================== KOMUTLAR ====================

client.on(Events.MessageCreate, async message => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = (args.shift() || "").toLowerCase();

  try {

    // HELP
    if (command === "help" || command === "yardım") {
      return message.reply({
        embeds: [
          embed(
            "🖤 1632 • KOMUT MERKEZİ",
            "**💌 EĞLENCE**\n" +
            "`.ship @kişi` — Aşk uyumunu ölç\n" +
            "`.kiss @kişi` — Öpücük gönder\n" +
            "`.hug @kişi` — Sarıl\n" +
            "`.sex @kişi` — Flört et\n" +
            "`.miyav [@kişi]` — Eğlenceli mesaj\n" +
            "`.spo [@kişi]` — Spotify durumunu göster\n\n" +
            "**🛡️ YÖNETİM**\n" +
            "`.ban @kişi [sebep]` — Yasakla\n" +
            "`.mute @kişi [dakika]` — Sustur\n" +
            "`.unmute @kişi` — Susturmayı kaldır\n" +
            "`.sil [1-1000]` — Mesajları temizle\n\n" +
            "**📌 PANELLER**\n" +
            "`.tweetpanel` — Tweet panelini oluştur\n" +
            "`.itirafpanel` — İtiraf panelini oluştur\n\n" +
            "**🔊 SES**\n" +
            "`.join` / `.ses` — Ses kanalına gir\n" +
            "`.leave` — Ses kanalından çık"
          )
        ]
      });
    }

    // SHIP
    if (command === "ship") {
      let target = getMention(message);

      if (!target) {
        const members = await message.guild.members.fetch();
        const choices = members.filter(
          m => !m.user.bot && m.id !== message.author.id
        );

        if (choices.size) target = randomItem([...choices.values()]);
      }

      if (!target) return message.reply("💔 Eşleştirmek için başka bir üye bulunamadı.");

      const percent = Math.floor(Math.random() * 101);
      const filled = Math.round(percent / 10);
      const bar = "❤️".repeat(filled) + "🖤".repeat(10 - filled);

      const card = embed(
        "💌 AŞK UYUMU",
        `**${message.member.displayName}** × **${target.displayName}**\n\n` +
        `${bar}\n` +
        `**Uyum oranı: %${percent}**\n\n` +
        randomItem([
          "Belki de güzel bir hikâye başlar... 🥀",
          "Kalplerin ne söyleyeceğini zaman gösterecek. ❤️",
          "Bu ikilide bir şeyler var gibi... 👀",
          "Kaderin küçük bir oyunu olabilir. 💍"
        ])
      );

      card.setThumbnail(target.user.displayAvatarURL({ size: 256 }));
      card.setAuthor({
        name: message.member.displayName,
        iconURL: message.author.displayAvatarURL()
      });

      return message.reply({ embeds: [card] });
    }

    // KISS
    if (command === "kiss") {
      const target = getMention(message);
      if (!target) return message.reply("💋 Kimi öpmek istiyorsun? Birini etiketle.");

      const card = embed(
        "💋 ÖPÜCÜK",
        `**${message.author}**, ${target} kişisine tatlı bir öpücük gönderdi.`
      );

      if (process.env.KISS_GIF) card.setImage(process.env.KISS_GIF);
      return message.reply({ embeds: [card] });
    }

    // HUG
    if (command === "hug") {
      const target = getMention(message);
      if (!target) return message.reply("🫂 Kime sarılmak istiyorsun? Birini etiketle.");

      const card = embed(
        "🫂 SICACIK SARILMA",
        `**${message.author}**, ${target} kişisine sımsıkı sarıldı.`
      );

      if (process.env.HUG_GIF) card.setImage(process.env.HUG_GIF);
      return message.reply({ embeds: [card] });
    }

    // SEX - FLÖRTÖZ
    if (command === "sex") {
      const target = getMention(message);
      if (!target) return message.reply("🥀 Kiminle flört etmek istiyorsun? Birini etiketle.");

      const card = embed(
        "🥀 FLÖRT ZAMANI",
        `**${message.author}**, ${target} kişisine göz kırptı. 😉\n\n` +
        randomItem([
          "Aranızdaki elektrik hissediliyor...",
          "Bu bakışın altında bir şeyler var. ❤️",
          "Gecenin en dikkat çeken ikilisi sizsiniz.",
          "Biraz gizem, biraz heyecan... 🖤"
        ])
      );

      if (process.env.FLIRT_GIF) card.setImage(process.env.FLIRT_GIF);
      return message.reply({ embeds: [card] });
    }

    // MIYAV
    if (command === "miyav") {
      const target = getMention(message);
      const text = randomItem([
        "Miyav! 🖤",
        "Bugün enerjin çok güzel!",
        "Sana kocaman bir selam!",
        "Biraz ilgi zamanı!",
        "Tatlı bir gün olsun!"
      ]);

      return message.reply({
        embeds: [
          embed("✨ 1632", `${target || message.author} — ${text}`)
        ]
      });
    }

    // SPOTIFY
    if (command === "spo" || command === "spotify") {
      const target = getMention(message) || message.member;
      const spotify = target.presence?.activities.find(
        activity => activity.name === "Spotify"
      );

      if (!spotify) {
        return message.reply("🎧 Bu kullanıcının görünen bir Spotify etkinliği yok.");
      }

      const card = embed(
        "🎧 ŞİMDİ DİNLİYOR",
        `**Şarkı:** ${spotify.details || "Bilinmiyor"}\n` +
        `**Sanatçı:** ${spotify.state || "Bilinmiyor"}\n` +
        `**Albüm:** ${spotify.assets?.largeText || "Bilinmiyor"}`
      );

      if (spotify.syncId) {
        card.addFields({
          name: "Spotify",
          value: `[Şarkıyı aç](https://open.spotify.com/track/${spotify.syncId})`
        });
      }

      card.setAuthor({
        name: target.displayName,
        iconURL: target.user.displayAvatarURL()
      });

      if (spotify.assets?.largeImage?.startsWith("mp:external/")) {
        // Spotify albüm görseli Discord tarafından her zaman erişilebilir olmayabilir.
      }

      return message.reply({ embeds: [card] });
    }

    // TWEET PANELİ
    if (command === "tweetpanel") {
      if (!isAdmin(message.member)) {
        return message.reply("⛔ Bu komut yalnızca yöneticiler içindir.");
      }

      if (message.channel.id !== TWEET_CHANNEL_ID) {
        return message.reply(`📌 Bu komut yalnızca <#${TWEET_CHANNEL_ID}> kanalında kullanılabilir.`);
      }

      const card = embed(
        "🖤 1632 • TWEET ALANI",
        "Düşüncelerini özgürce paylaş.\n\n" +
        "✍️ **TWEET AT** düğmesine basarak yeni bir paylaşım oluşturabilirsin.\n" +
        "❤️ Paylaşımları beğenebilir, yorum yapabilir ve yorumları görüntüleyebilirsin."
      );

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("tweet_create")
          .setLabel("TWEET AT")
          .setEmoji("✍️")
          .setStyle(ButtonStyle.Danger)
      );

      await message.channel.send({ embeds: [card], components: [row] });
      return message.reply("✅ Tweet paneli oluşturuldu.");
    }

    // İTİRAF PANELİ
    if (command === "itirafpanel") {
      if (!isAdmin(message.member)) {
        return message.reply("⛔ Bu komut yalnızca yöneticiler içindir.");
      }

      if (message.channel.id !== CONFESSION_CHANNEL_ID) {
        return message.reply(`📌 Bu komut yalnızca <#${CONFESSION_CHANNEL_ID}> kanalında kullanılabilir.`);
      }

      const card = embed(
        "🥀 1632 • İTİRAF ODASI",
        "İçinde tuttuğun sözleri paylaşmak ister misin?\n\n" +
        "🖤 **AÇIK İTİRAF:** İsmin paylaşımda görünür.\n" +
        "🥀 **ANONİM İTİRAF:** İsmin paylaşımda görünmez."
      );

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("confession_open")
          .setLabel("AÇIK İTİRAF")
          .setEmoji("🖤")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId("confession_anon")
          .setLabel("ANONİM İTİRAF")
          .setEmoji("🥀")
          .setStyle(ButtonStyle.Danger)
      );

      await message.channel.send({ embeds: [card], components: [row] });
      return message.reply("✅ İtiraf paneli oluşturuldu.");
    }

    // MESAJ SİLME - 1000'E KADAR
    if (command === "sil") {
      if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
        return message.reply("⛔ Mesajları yönetme yetkin bulunmuyor.");
      }

      const me = await message.guild.members.fetchMe();

      if (!me.permissionsIn(message.channel).has(PermissionsBitField.Flags.ManageMessages)) {
        return message.reply("⛔ Botun bu kanalda Mesajları Yönet yetkisi bulunmuyor.");
      }

      const amount = Number(args[0]);

      if (!Number.isInteger(amount) || amount < 1 || amount > 1000) {
        return message.reply("⚠️ Kullanım: `.sil 1-1000`");
      }

      let collected = [];
      let before;

      while (collected.length < amount) {
        const batch = await message.channel.messages.fetch({
          limit: Math.min(100, amount - collected.length),
          ...(before ? { before } : {})
        });

        if (!batch.size) break;

        collected.push(...batch.values());
        before = batch.last().id;
      }

      let deleted = 0;

      for (let i = 0; i < collected.length; i += 100) {
        const chunk = collected.slice(i, i + 100);
        const result = await message.channel.bulkDelete(chunk, true);
        deleted += result.size;
      }

      const confirmation = await message.channel.send({
        embeds: [
          embed(
            "🗑️ MESAJLAR TEMİZLENDİ",
            `Başarıyla silinen mesaj: **${deleted}**\n\n` +
            "14 günden eski mesajlar Discord tarafından toplu silinemez."
          )
        ]
      });

      setTimeout(() => confirmation.delete().catch(() => {}), 5000);
      return;
    }

    // BAN
    if (command === "ban") {
      if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
        return message.reply("⛔ Ban yetkin bulunmuyor.");
      }

      const target = getMention(message);
      if (!target) return message.reply("Kullanım: `.ban @kişi [sebep]`");

      if (!target.bannable) return message.reply("⛔ Bu kullanıcıyı yasaklayamıyorum.");

      const reason = args.slice(1).join(" ") || "Sebep belirtilmedi.";
      await target.ban({ reason });

      return message.channel.send({
        embeds: [
          embed(
            "🔨 KULLANICI YASAKLANDI",
            `${target.user.tag} sunucudan yasaklandı.\n**Sebep:** ${reason}`
          )
        ]
      });
    }

    // MUTE
    if (command === "mute") {
      if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
        return message.reply("⛔ Susturma yetkin bulunmuyor.");
      }

      const target = getMention(message);
      if (!target) return message.reply("Kullanım: `.mute @kişi [dakika] [sebep]`");

      if (!target.moderatable) return message.reply("⛔ Bu kullanıcıyı susturamıyorum.");

      const rest = args.slice(1);
      let minutes = 10;

      if (rest[0] && /^\d+$/.test(rest[0])) {
        minutes = Math.min(Math.max(Number(rest.shift()), 1), 40320);
      }

      const reason = rest.join(" ") || "Sebep belirtilmedi.";
      await target.timeout(minutes * 60 * 1000, reason);

      return message.channel.send({
        embeds: [
          embed(
            "🔇 KULLANICI SUSTURULDU",
            `${target.user.tag}\n**Süre:** ${minutes} dakika\n**Sebep:** ${reason}`
          )
        ]
      });
    }

    // UNMUTE
    if (command === "unmute") {
      if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
        return message.reply("⛔ Susturma yetkin bulunmuyor.");
      }

      const target = getMention(message);
      if (!target) return message.reply("Kullanım: `.unmute @kişi`");

      if (!target.moderatable) return message.reply("⛔ Bu kullanıcının susturmasını kaldıramıyorum.");

      await target.timeout(null);

      return message.channel.send({
        embeds: [
          embed("🔊 SUSTURMA KALDIRILDI", `${target.user.tag} artık konuşabilir.`)
        ]
      });
    }

    // SES KANALINA GİR
    if (command === "join" || command === "ses") {
      manualVoiceLeave.delete(message.guild.id);

      if (reconnectTimers.has(message.guild.id)) {
        clearTimeout(reconnectTimers.get(message.guild.id));
        reconnectTimers.delete(message.guild.id);
      }

      await connectToVoice(message.guild);
      return message.reply("🔊 Ses kanalına bağlanmayı deniyorum.");
    }

    // SES KANALINDAN ÇIK
    if (command === "leave") {
      manualVoiceLeave.add(message.guild.id);

      if (reconnectTimers.has(message.guild.id)) {
        clearTimeout(reconnectTimers.get(message.guild.id));
        reconnectTimers.delete(message.guild.id);
      }

      const connection = getVoiceConnection(message.guild.id);

      if (!connection) return message.reply("Zaten bir ses kanalında değilim.");

      connection.destroy();
      return message.reply("👋 Ses kanalından ayrıldım.");
    }

  } catch (error) {
    console.error("Komut hatası:", error);
    return message.reply("❌ Bir hata oluştu. Botun yetkilerini kontrol et.");
  }
});

// ==================== BUTONLAR VE MODALLAR ====================

client.on(Events.InteractionCreate, async interaction => {
  try {

    // TWEET OLUŞTURMA BUTONU
    if (interaction.isButton() && interaction.customId === "tweet_create") {
      const modal = new ModalBuilder()
        .setCustomId("tweet_modal")
        .setTitle("1632 • Yeni Tweet");

      const input = new TextInputBuilder()
        .setCustomId("tweet_text")
        .setLabel("Ne paylaşmak istiyorsun?")
        .setPlaceholder("Düşüncelerini buraya yaz...")
        .setStyle(TextInputStyle.Paragraph)
        .setMinLength(1)
        .setMaxLength(1000)
        .setRequired(true);

      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }

    // TWEET BEĞEN / YORUM / YORUMLARI GÖR
    if (interaction.isButton() && interaction.customId.startsWith("tweet_")) {
      const [action, messageId] = interaction.customId.split(":");

      if (!messageId) return;

      const data = tweets.get(messageId);

      if (!data) {
        return interaction.reply({
          content: "Bu tweetin bilgisi artık bellekte bulunmuyor.",
          ephemeral: true
        });
      }

      if (action === "tweet_like") {
        const alreadyLiked = data.likedUsers.has(interaction.user.id);

        if (alreadyLiked) {
          data.likedUsers.delete(interaction.user.id);
          data.likes = Math.max(0, data.likes - 1);
        } else {
          data.likedUsers.add(interaction.user.id);
          data.likes++;
        }

        await interaction.message.edit({
          components: [tweetButtons(messageId, data.likes)]
        });

        return interaction.reply({
          content: alreadyLiked ? "Beğenini geri aldın." : "❤️ Tweet'i beğendin!",
          ephemeral: true
        });
      }

      if (action === "tweet_comment") {
        const modal = new ModalBuilder()
          .setCustomId(`tweet_comment_modal:${messageId}`)
          .setTitle("1632 • Yorum Yap");

        const input = new TextInputBuilder()
          .setCustomId("comment_text")
          .setLabel("Yorumunu yaz")
          .setPlaceholder("Düşünceni paylaş...")
          .setStyle(TextInputStyle.Paragraph)
          .setMaxLength(500)
          .setRequired(true);

        modal.addComponents(new ActionRowBuilder().addComponents(input));
        return interaction.showModal(modal);
      }

      if (action === "tweet_view") {
        const comments = data.comments;

        if (!comments.length) {
          return interaction.reply({
            content: "💬 Bu tweette henüz yorum yok.",
            ephemeral: true
          });
        }

        const description = comments
          .slice(-10)
          .map((comment, index) =>
            `**${index + 1}. ${comment.username}**\n${comment.text}`
          )
          .join("\n\n");

        return interaction.reply({
          embeds: [
            embed("💬 TWEET YORUMLARI", description.slice(0, 4000))
          ],
          ephemeral: true
        });
      }
    }

    // AÇIK / ANONİM İTİRAF BUTONLARI
    if (interaction.isButton() &&
        ["confession_open", "confession_anon"].includes(interaction.customId)) {

      const anonymous = interaction.customId === "confession_anon";

      const modal = new ModalBuilder()
        .setCustomId(anonymous ? "confession_anon_modal" : "confession_open_modal")
        .setTitle(anonymous ? "1632 • Anonim İtiraf" : "1632 • Açık İtiraf");

      const input = new TextInputBuilder()
        .setCustomId("confession_text")
        .setLabel("İtirafını yaz")
        .setPlaceholder("İçinden geçenleri buraya yaz...")
        .setStyle(TextInputStyle.Paragraph)
        .setMaxLength(1500)
        .setRequired(true);

      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }

    // TWEET GÖNDER
    if (interaction.isModalSubmit() && interaction.customId === "tweet_modal") {
      const text = interaction.fields.getTextInputValue("tweet_text");
      const channel = await client.channels.fetch(TWEET_CHANNEL_ID);

      if (!channel || !channel.isTextBased()) {
        return interaction.reply({
          content: "Tweet kanalı bulunamadı.",
          ephemeral: true
        });
      }

      const imageBuffer = await createTweetImage(interaction.user, text);
      const file = new AttachmentBuilder(imageBuffer, { name: "tweet.png" });

      const card = embed("🖤 1632 • TWEET", `**${interaction.user.username}** tarafından paylaşıldı.`)
        .setImage("attachment://tweet.png");

      const posted = await channel.send({
        embeds: [card],
        files: [file],
        components: [tweetButtons("pending", 0)],
        allowedMentions: { parse: [] }
      });

      // Buton kimliklerini gönderilen mesaj ID'siyle değiştir.
      await posted.edit({
        components: [tweetButtons(posted.id, 0)]
      });

      tweets.set(posted.id, {
        likes: 0,
        likedUsers: new Set(),
        comments: []
      });

      return interaction.reply({
        content: "✅ Tweet'in başarıyla paylaşıldı!",
        ephemeral: true
      });
    }

    // YORUM GÖNDER
    if (interaction.isModalSubmit() &&
        interaction.customId.startsWith("tweet_comment_modal:")) {

      const messageId = interaction.customId.split(":")[1];
      const data = tweets.get(messageId);

      if (!data) {
        return interaction.reply({
          content: "Bu tweet artık bulunamadı.",
          ephemeral: true
        });
      }

      const text = interaction.fields.getTextInputValue("comment_text");

      data.comments.push({
        username: interaction.user.username,
        userId: interaction.user.id,
        text
      });

      return interaction.reply({
        content: "💬 Yorumun başarıyla eklendi!",
        ephemeral: true
      });
    }

    // İTİRAF GÖNDER
    if (interaction.isModalSubmit() &&
        ["confession_open_modal", "confession_anon_modal"].includes(interaction.customId)) {

      const anonymous = interaction.customId === "confession_anon_modal";
      const text = interaction.fields.getTextInputValue("confession_text");

      const channel = await client.channels.fetch(CONFESSION_CHANNEL_ID);

      if (!channel || !channel.isTextBased()) {
        return interaction.reply({
          content: "İtiraf kanalı bulunamadı.",
          ephemeral: true
        });
      }

      const card = embed(
        anonymous ? "🥀 ANONİM İTİRAF" : "🖤 AÇIK İTİRAF",
        text
      );

      if (anonymous) {
        card.setAuthor({ name: "Gizli Kullanıcı" });
      } else {
        card.setAuthor({
          name: interaction.user.username,
          iconURL: interaction.user.displayAvatarURL()
        });
      }

      await channel.send({
        embeds: [card],
        allowedMentions: { parse: [] }
      });

      return interaction.reply({
        content: anonymous
          ? "🥀 Anonim itirafın paylaşıldı. Kullanıcı adın paylaşımda görünmüyor."
          : "🖤 Açık itirafın başarıyla paylaşıldı!",
        ephemeral: true
      });
    }

  } catch (error) {
    console.error("Etkileşim hatası:", error);

    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "❌ Bir hata oluştu. Lütfen tekrar dene.",
        ephemeral: true
      }).catch(() => {});
    }
  }
});

// ==================== SES BAĞLANTISI TAKİBİ ====================

client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
  if (oldState.member?.id !== client.user?.id) return;
  if (manualVoiceLeave.has(oldState.guild.id)) return;

  if (oldState.channelId === VOICE_CHANNEL_ID && !newState.channelId) {
    const guild = oldState.guild;

    setTimeout(() => {
      if (!manualVoiceLeave.has(guild.id)) {
        const current = getVoiceConnection(guild.id);
        if (!current) connectToVoice(guild);
      }
    }, 5000);
  }
});

// ==================== BOTU BAŞLAT ====================

client.login(process.env.DISCORD_TOKEN);
