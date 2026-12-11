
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
  Events
} = require("discord.js");

const {
  joinVoiceChannel,
  getVoiceConnection
} = require("@discordjs/voice");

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
  partials: [Partials.Channel]
});

const likes = new Map();
const likedUsers = new Map();
let manualVoiceLeave = false;

function makeEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: FOOTER })
    .setTimestamp();
}

function isAdmin(member) {
  return member.permissions.has(PermissionsBitField.Flags.Administrator) ||
    member.permissions.has(PermissionsBitField.Flags.ManageGuild);
}

function getMention(message) {
  return message.mentions.members.first();
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

async function sendVoiceJoin(guild) {
  try {
    const channel = await guild.channels.fetch(VOICE_CHANNEL_ID);

    if (!channel || !channel.isVoiceBased()) {
      console.log("Ses kanalı bulunamadı.");
      return;
    }

    const current = getVoiceConnection(guild.id);
    if (current) return;

    joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true
    });

    console.log("1632 ses kanalına bağlandı.");
  } catch (error) {
    console.log("Ses kanalına bağlanılamadı:", error.message);
  }
}

client.once(Events.ClientReady, async () => {
  console.log(`${client.user.tag} aktif!`);

  client.user.setPresence({
    activities: [{ name: "1632", type: ActivityType.Playing }],
    status: "online"
  });

  for (const guild of client.guilds.cache.values()) {
    await sendVoiceJoin(guild);
  }
});

// ---------------- KOMUTLAR ----------------

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = (args.shift() || "").toLowerCase();

  try {
    // HELP
    if (command === "help" || command === "yardım") {
      const embed = makeEmbed(
        "🖤 1632 • KOMUT MERKEZİ",
        "**💌 EĞLENCE**\n" +
        "`.ship @kişi` — İki kişilik uyum\n" +
        "`.kiss @kişi` — Öpücük gönder\n" +
        "`.hug @kişi` — Sarıl\n" +
        "`.sex @kişi` — Flört et\n" +
        "`.miyav` — Rastgele miyav\n" +
        "`.spo [@kişi]` — Spotify durumunu göster\n\n" +
        "**🛠️ YÖNETİM**\n" +
        "`.ban @kişi [sebep]` — Kullanıcıyı yasakla\n" +
        "`.mute @kişi [dakika] [sebep]` — Sustur\n" +
        "`.unmute @kişi` — Susturmayı kaldır\n" +
        "`.sil [1-1000]` — Mesajları sil\n\n" +
        "**📌 PANEL KOMUTLARI**\n" +
        "`.tweetpanel` — Tweet panelini oluştur\n" +
        "`.itirafpanel` — İtiraf panelini oluştur\n\n" +
        "**🔊 SES**\n" +
        "`.join` / `.ses` — Ses kanalına gir\n" +
        "`.leave` — Ses kanalından çık"
      );
      return message.reply({ embeds: [embed] });
    }

    // SHIP
    if (command === "ship") {
      let target = getMention(message);
      const members = message.guild.members.cache.filter(
        m => !m.user.bot && m.id !== message.author.id
      );

      if (!target && members.size) {
        target = randomItem([...members.values()]);
      }

      if (!target) {
        return message.reply("💔 Eşleştirmek için başka bir üye bulunamadı.");
      }

      const percent = Math.floor(Math.random() * 101);
      const bar = "❤️".repeat(Math.round(percent / 10)) +
        "🖤".repeat(10 - Math.round(percent / 10));

      const embed = makeEmbed(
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

      embed.setThumbnail(target.user.displayAvatarURL({ size: 256 }));
      embed.setAuthor({
        name: message.member.displayName,
        iconURL: message.author.displayAvatarURL()
      });

      return message.reply({ embeds: [embed] });
    }

    // KISS
    if (command === "kiss") {
      const target = getMention(message);
      if (!target) return message.reply("💋 Kimi öpmek istiyorsun? Birini etiketle.");

      const embed = makeEmbed(
        "💋 ÖPÜCÜK",
        `**${message.author}**, ${target} kişisine tatlı bir öpücük gönderdi.`
      );

      if (process.env.KISS_GIF) embed.setImage(process.env.KISS_GIF);
      return message.reply({ embeds: [embed] });
    }

    // HUG
    if (command === "hug") {
      const target = getMention(message);
      if (!target) return message.reply("🖤 Kime sarılmak istiyorsun? Birini etiketle.");

      const embed = makeEmbed(
        "🫂 SICACIK SARILMA",
        `**${message.author}**, ${target} kişisine sımsıkı sarıldı.`
      );

      if (process.env.HUG_GIF) embed.setImage(process.env.HUG_GIF);
      return message.reply({ embeds: [embed] });
    }

    // SEX - FLÖRTÖZ, AÇIK OLMAYAN EĞLENCE KOMUTU
    if (command === "sex") {
      const target = getMention(message);
      if (!target) return message.reply("🥀 Kiminle flört etmek istiyorsun? Birini etiketle.");

      const embed = makeEmbed(
        "🥀 FLÖRT ZAMANI",
        `**${message.author}**, ${target} kişisine göz kırptı. 😉\n\n` +
        randomItem([
          "Aranızdaki elektrik hissediliyor...",
          "Bu bakışın altında bir şeyler var. ❤️",
          "Gecenin en dikkat çeken ikilisi sizsiniz.",
          "Biraz gizem, biraz heyecan... 🖤"
        ])
      );

      if (process.env.FLIRT_GIF) embed.setImage(process.env.FLIRT_GIF);
      return message.reply({ embeds: [embed] });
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
          makeEmbed(
            "✨ 1632",
            target ? `${target} — ${text}` : `${message.author} — ${text}`
          )
        ]
      });
    }

    // SPOTIFY
    if (command === "spo" || command === "spotify") {
      const target = getMention(message) || message.member;
      const presence = target.presence;

      const spotify = presence?.activities.find(
        activity => activity.name === "Spotify"
      );

      if (!spotify) {
        return message.reply("🎧 Bu kullanıcının şu anda görünen bir Spotify etkinliği yok.");
      }

      const embed = makeEmbed(
        "🎧 ŞİMDİ DİNLİYOR",
        `**Şarkı:** ${spotify.details || "Bilinmiyor"}\n` +
        `**Sanatçı:** ${spotify.state || "Bilinmiyor"}\n` +
        `**Albüm:** ${spotify.assets?.largeText || "Bilinmiyor"}`
      );

      if (spotify.syncId) {
        embed.addFields({
          name: "Spotify",
          value: `[Şarkıyı aç](https://open.spotify.com/track/${spotify.syncId})`
        });
      }

      embed.setAuthor({
        name: target.displayName,
        iconURL: target.user.displayAvatarURL()
      });

      return message.reply({ embeds: [embed] });
    }

    // TWEET PANEL
    if (command === "tweetpanel") {
      if (!isAdmin(message.member)) {
        return message.reply("⛔ Bu komut yalnızca yöneticiler içindir.");
      }

      if (message.channel.id !== TWEET_CHANNEL_ID) {
        return message.reply(`📌 Bu komut yalnızca <#${TWEET_CHANNEL_ID}> kanalında kullanılabilir.`);
      }

      const embed = makeEmbed(
        "🖤 1632 • TWEET ALANI",
        "Aklından geçenleri paylaşmak ister misin?\n\n" +
        "Aşağıdaki **TWEET AT** düğmesine bas, yazını gönder ve düşünceni herkesle paylaş.\n\n" +
        "❤️ Paylaşımları beğenebilirsin."
      );

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("tweet_create")
          .setLabel("TWEET AT")
          .setEmoji("✍️")
          .setStyle(ButtonStyle.Danger)
      );

      await message.channel.send({ embeds: [embed], components: [row] });
      return message.reply("✅ Tweet paneli oluşturuldu.");
    }

    // İTİRAF PANEL
    if (command === "itirafpanel") {
      if (!isAdmin(message.member)) {
        return message.reply("⛔ Bu komut yalnızca yöneticiler içindir.");
      }

      if (message.channel.id !== CONFESSION_CHANNEL_ID) {
        return message.reply(`📌 Bu komut yalnızca <#${CONFESSION_CHANNEL_ID}> kanalında kullanılabilir.`);
      }

      const embed = makeEmbed(
        "🥀 1632 • İTİRAF ODASI",
        "İçinde tuttuğun bir şey mi var?\n\n" +
        "Duygularını bizimle paylaşabilirsin.\n\n" +
        "🖤 **AÇIK İTİRAF:** İsmin görünür.\n" +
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

      await message.channel.send({ embeds: [embed], components: [row] });
      return message.reply("✅ İtiraf paneli oluşturuldu.");
    }

    // MESAJ SİLME - MAKSİMUM 1000
    if (command === "sil") {
      if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
        return message.reply("⛔ Mesaj silmek için Mesajları Yönet yetkisine sahip olmalısın.");
      }

      if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
        return message.reply("⛔ Botun Mesajları Yönet yetkisi bulunmuyor.");
      }

      const amount = Number(args[0]);

      if (!Number.isInteger(amount) || amount < 1 || amount > 1000) {
        return message.reply("⚠️ Kullanım: `.sil 1-1000`");
      }

      let before;
      let collected = [];
      let remaining = amount;

      while (remaining > 0) {
        const batch = await message.channel.messages.fetch({
          limit: Math.min(100, remaining),
          ...(before ? { before } : {})
        });

        if (!batch.size) break;

        collected.push(...batch.values());
        before = batch.last().id;
        remaining -= batch.size;
      }

      let deleted = 0;

      for (let i = 0; i < collected.length; i += 100) {
        const chunk = collected.slice(i, i + 100);
        const result = await message.channel.bulkDelete(chunk, true);
        deleted += result.size;
      }

      await message.delete().catch(() => {});

      const confirmation = await message.channel.send({
        embeds: [
          makeEmbed(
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

      if (!target.bannable) return message.reply("⛔ Bu kullanıcıyı banlayamıyorum.");

      const reason = args.slice(1).join(" ") || "Sebep belirtilmedi.";
      await target.ban({ reason });

      return message.channel.send({
        embeds: [
          makeEmbed("🔨 KULLANICI YASAKLANDI", `${target.user.tag} sunucudan yasaklandı.\n**Sebep:** ${reason}`)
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
          makeEmbed("🔇 KULLANICI SUSTURULDU", `${target.user.tag}\n**Süre:** ${minutes} dakika\n**Sebep:** ${reason}`)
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
          makeEmbed("🔊 SUSTURMA KALDIRILDI", `${target.user.tag} artık konuşabilir.`)
        ]
      });
    }

    // SES KANALINA GİR
    if (command === "join" || command === "ses") {
      manualVoiceLeave = false;
      await sendVoiceJoin(message.guild);
      return message.reply("🔊 Ses kanalına bağlanmayı deniyorum.");
    }

    // SES KANALINDAN ÇIK
    if (command === "leave") {
      manualVoiceLeave = true;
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

// ---------------- BUTONLAR VE MODALLAR ----------------

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    // TWEET MODALINI AÇ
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

    // İTİRAF MODALLARI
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
        .setMinLength(1)
        .setMaxLength(1500)
        .setRequired(true);

      modal.addComponents(new ActionRowBuilder().addComponents(input));
      return interaction.showModal(modal);
    }

    // TWEET PAYLAŞ
    if (interaction.isModalSubmit() && interaction.customId === "tweet_modal") {
      const text = interaction.fields.getTextInputValue("tweet_text");
      const channel = await client.channels.fetch(TWEET_CHANNEL_ID);

      if (!channel || !channel.isTextBased()) {
        return interaction.reply({ content: "Tweet kanalı bulunamadı.", ephemeral: true });
      }

      const embed = makeEmbed("🖤 YENİ TWEET", text)
        .setAuthor({
          name: interaction.user.username,
          iconURL: interaction.user.displayAvatarURL()
        });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("tweet_like")
          .setLabel("0")
          .setEmoji("❤️")
          .setStyle(ButtonStyle.Secondary)
      );

      const posted = await channel.send({ embeds: [embed], components: [row] });
      likes.set(posted.id, 0);
      likedUsers.set(posted.id, new Set());

      return interaction.reply({
        content: "✅ Tweet'in başarıyla paylaşıldı!",
        ephemeral: true
      });
    }

    // TWEET BEĞEN
    if (interaction.isButton() && interaction.customId === "tweet_like") {
      const messageId = interaction.message.id;
      const users = likedUsers.get(messageId) || new Set();
      let count = likes.get(messageId) || 0;

      if (users.has(interaction.user.id)) {
        users.delete(interaction.user.id);
        count = Math.max(0, count - 1);
        await interaction.reply({ content: "Beğenini geri aldın.", ephemeral: true });
      } else {
        users.add(interaction.user.id);
        count++;
        await interaction.reply({ content: "❤️ Tweet'i beğendin!", ephemeral: true });
      }

      likes.set(messageId, count);
      likedUsers.set(messageId, users);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("tweet_like")
          .setLabel(String(count))
          .setEmoji("❤️")
          .setStyle(ButtonStyle.Secondary)
      );

      await interaction.message.edit({ components: [row] });
      return;
    }

    // İTİRAF GÖNDER
    if (interaction.isModalSubmit() &&
      ["confession_open_modal", "confession_anon_modal"].includes(interaction.customId)) {

      const anonymous = interaction.customId === "confession_anon_modal";
      const text = interaction.fields.getTextInputValue("confession_text");
      const channel = await client.channels.fetch(CONFESSION_CHANNEL_ID);

      if (!channel || !channel.isTextBased()) {
        return interaction.reply({ content: "İtiraf kanalı bulunamadı.", ephemeral: true });
      }

      const embed = makeEmbed(
        anonymous ? "🥀 ANONİM İTİRAF" : "🖤 AÇIK İTİRAF",
        text
      );

      if (!anonymous) {
        embed.setAuthor({
          name: interaction.user.username,
          iconURL: interaction.user.displayAvatarURL()
        });
      } else {
        embed.setAuthor({ name: "Gizli Kullanıcı" });
      }

      await channel.send({ embeds: [embed] });

      return interaction.reply({
        content: anonymous
          ? "🥀 Anonim itirafın paylaşıldı. Mesajda kullanıcı adın görünmez."
          : "🖤 İtirafın başarıyla paylaşıldı!",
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

// ---------------- SES KANALI TAKİBİ ----------------

client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
  if (manualVoiceLeave) return;

  if (oldState.channelId === VOICE_CHANNEL_ID && !newState.channelId) {
    // Bot bağlantısı kesilirse yeniden bağlanmayı dene.
    if (oldState.member?.id === client.user.id) {
      setTimeout(() => sendVoiceJoin(oldState.guild), 5000);
    }
  }
});

// ---------------- BOTU BAŞLAT ----------------

client.login(process.env.DISCORD_TOKEN);
