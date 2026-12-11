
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
  Events
} = require("discord.js");

const {
  joinVoiceChannel,
  entersState,
  VoiceConnectionStatus
} = require("@discordjs/voice");

// ==================================
// 1632 AYARLARI
// ==================================

const PREFIX = ".";
const TOKEN = process.env.DISCORD_TOKEN;

const ACTION_CHANNEL_ID = "1580240655001587923";
const CONFESSION_CHANNEL_ID = "1580971790145032223";
const VOICE_CHANNEL_ID = "1577673252040478851";

const COLOR = 0x171717;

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
const voiceConnections = new Map();

// ==================================
// EMBED TASARIMI
// ==================================

function makeEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(COLOR)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: "1632 • BOT" })
    .setTimestamp();
}

// ==================================
// RASTGELE ÜYE
// ==================================

async function randomMember(guild, excludeId) {
  const members = await guild.members.fetch();

  const people = members.filter(member =>
    !member.user.bot && member.id !== excludeId
  );

  if (!people.size) return null;

  return people.random();
}

// ==================================
// SES KANALINA KATIL
// ==================================

async function connectVoice() {
  try {
    const channel = await client.channels.fetch(VOICE_CHANNEL_ID);

    if (!channel || !channel.isVoiceBased()) {
      console.log("1632: Ses kanalı bulunamadı.");
      return;
    }

    const guild = channel.guild;
    const old = voiceConnections.get(guild.id);

    if (old && old.state.status !== VoiceConnectionStatus.Destroyed) {
      return;
    }

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: true
    });

    voiceConnections.set(guild.id, connection);

    connection.on(VoiceConnectionStatus.Disconnected, () => {
      if (voiceConnections.get(guild.id) !== connection) return;

      connection.destroy();
      voiceConnections.delete(guild.id);

      setTimeout(() => {
        connectVoice();
      }, 5000);
    });

    await entersState(
      connection,
      VoiceConnectionStatus.Ready,
      20000
    );

    console.log("1632: Ses kanalına bağlandı.");
  } catch (error) {
    console.error("Ses bağlantısı hatası:", error.message);
  }
}

// ==================================
// BOT AÇILDIĞINDA
// ==================================

client.once(Events.ClientReady, async () => {
  console.log(`${client.user.tag} aktif!`);

  client.user.setActivity("1632 • .help");

  await connectVoice();
});

// ==================================
// KOMUTLAR
// ==================================

client.on(Events.MessageCreate, async message => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content
    .slice(PREFIX.length)
    .trim()
    .split(/\s+/);

  const command = args.shift()?.toLowerCase();

  if (!command) return;

  const target = message.mentions.members.first();

  try {

    // HELP
    if (command === "help") {
      const embed = makeEmbed(
        "1632 • Komutlar",
        [
          "**Eğlence**",
          "`.ship` — Rastgele eşleşme",
          "`.miyav [@kişi]` — Miyavla",
          "`.kiss @kişi` — Öpücük gönder",
          "`.hug @kişi` — Sarıl",
          "`.sex @kişi` — Flört şakası",
          "`.tweet mesaj` — Tweet paylaş",
          "`.spo [@kişi]` — Spotify durumunu göster",
          "",
          "**İtiraf**",
          "`.itiraf` — İtiraf paneli",
          "",
          "**Ses**",
          "`.join` / `.ses` — Ses kanalına katıl",
          "`.leave` — Ses kanalından ayrıl",
          "",
          "**Yetkili**",
          "`.ban @kişi [sebep]`",
          "`.mute @kişi [süre]`"
        ].join("\n")
      );

      return message.reply({ embeds: [embed] });
    }

    // SHIP
    if (command === "ship") {
      const person = await randomMember(
        message.guild,
        message.author.id
      );

      if (!person) {
        return message.reply("Eşleştirme için yeterli kişi yok.");
      }

      const percent = Math.floor(Math.random() * 101);

      const embed = makeEmbed(
        "1632 • Ship ♡",
        `${message.author} + ${person}\n\n**Uyumluluk: %${percent}**`
      );

      return message.channel.send({ embeds: [embed] });
    }

    // MIYAV
    if (command === "miyav") {
      const person = target ||
        await randomMember(message.guild, message.author.id);

      if (!person) {
        return message.reply("Kimse bulunamadı.");
      }

      const embed = makeEmbed(
        "1632 • Miyav",
        `${message.author} → ${person}\n\n**Miyavvv!** 🐾`
      );

      return message.channel.send({ embeds: [embed] });
    }

    // SPOTIFY
    if (command === "spo") {
      const member = target || message.member;

      const activity = member.presence?.activities.find(
        activity =>
          activity.name === "Spotify" &&
          activity.type === 2
      );

      if (!activity) {
        return message.reply({
          embeds: [
            makeEmbed(
              "1632 • Spotify Durumu",
              `${member} şu anda Spotify dinlemiyor.`
            )
          ]
        });
      }

      const embed = makeEmbed(
        "1632 • Spotify Durumu",
        [
          `**Dinleyen:** ${member}`,
          "",
          `**Şarkı:** ${activity.details || "Bilinmiyor"}`,
          `**Sanatçı:** ${activity.state || "Bilinmiyor"}`,
          `**Albüm:** ${activity.assets?.largeText || "Bilinmiyor"}`,
          "",
          "**Şu anda dinliyor...**"
        ].join("\n")
      );

      try {
        const image = activity.assets?.largeImageURL();

        if (image) {
          embed.setThumbnail(image);
        }
      } catch (error) {
        console.log("Spotify görseli alınamadı.");
      }

      const components = [];

      if (
        activity.syncId &&
        /^[a-zA-Z0-9]{22}$/.test(activity.syncId)
      ) {
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setLabel("Spotify'da Dinle")
            .setStyle(ButtonStyle.Link)
            .setURL(
              `https://open.spotify.com/track/${activity.syncId}`
            )
        );

        components.push(row);
      }

      return message.channel.send({
        embeds: [embed],
        components
      });
    }

    // KISS / HUG / SEX
    if (["kiss", "hug", "sex"].includes(command)) {
      if (!target) {
        return message.reply(
          "Lütfen bir kullanıcı etiketle. Örnek: `.kiss @kişi`"
        );
      }

      const channel = await client.channels.fetch(
        ACTION_CHANNEL_ID
      );

      if (!channel || !channel.isTextBased()) {
        return message.reply("İşlem kanalı bulunamadı.");
      }

      let title;
      let text;

      if (command === "kiss") {
        title = "1632 • Öpücük";
        text = `${message.author}, ${target} kişisine kocaman bir öpücük gönderdi! ♡`;
      }

      if (command === "hug") {
        title = "1632 • Sarılma";
        text = `${message.author}, ${target} kişisine sımsıkı sarıldı!`;
      }

      if (command === "sex") {
        title = "1632 • Flört";
        text = `${message.author} ve ${target} arasında biraz flört var...`;
      }

      return channel.send({
        embeds: [makeEmbed(title, text)]
      });
    }

    // TWEET
    if (command === "tweet") {
      const content = args.join(" ");

      if (!content) {
        return message.reply(
          "Tweet mesajını yazmalısın. Örnek: `.tweet Merhaba!`"
        );
      }

      const channel = await client.channels.fetch(
        ACTION_CHANNEL_ID
      );

      if (!channel || !channel.isTextBased()) {
        return message.reply("Tweet kanalı bulunamadı.");
      }

      const embed = makeEmbed(
        "1632 • Tweet",
        `**${message.author.username}**\n\n${content}`
      );

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("tweet_like")
          .setLabel("Beğen • 0")
          .setEmoji("♡")
          .setStyle(ButtonStyle.Secondary)
      );

      const sent = await channel.send({
        embeds: [embed],
        components: [row]
      });

      likes.set(sent.id, new Set());

      return message.reply("Tweet'in paylaşıldı! ♡");
    }

    // İTİRAF PANELİ
    if (command === "itiraf") {
      const channel = await client.channels.fetch(
        CONFESSION_CHANNEL_ID
      );

      if (!channel || !channel.isTextBased()) {
        return message.reply("İtiraf kanalı bulunamadı.");
      }

      const embed = makeEmbed(
        "İtiraf Et! ♡",
        "İtirafını paylaşmak için aşağıdaki butonlardan birini seçebilirsin.\n\n" +
        "• **Açık İtiraf:** Kullanıcı adın görünür.\n" +
        "• **Anonim İtiraf:** İsmin paylaşılmaz."
      );

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("confess_public")
          .setLabel("Açık İtiraf")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId("confess_anonymous")
          .setLabel("Anonim İtiraf")
          .setStyle(ButtonStyle.Secondary)
      );

      await channel.send({
        embeds: [embed],
        components: [row]
      });

      return message.reply("İtiraf paneli gönderildi. ♡");
    }

    // JOIN / SES
    if (command === "join" || command === "ses") {
      await connectVoice();

      return message.reply(
        "1632 ses kanalına katılmaya çalışıyor."
      );
    }

    // LEAVE
    if (command === "leave") {
      const connection = voiceConnections.get(message.guild.id);

      if (connection) {
        voiceConnections.delete(message.guild.id);
        connection.destroy();
      }

      return message.reply(
        "1632 ses kanalından ayrıldı."
      );
    }

    // BAN
    if (command === "ban") {
      if (
        !message.member.permissions.has(
          PermissionsBitField.Flags.BanMembers
        )
      ) {
        return message.reply("Bu komut için yetkin yok.");
      }

      if (!target) {
        return message.reply("Bir kullanıcı etiketlemelisin.");
      }

      if (!target.bannable) {
        return message.reply("Bu kullanıcıyı yasaklayamıyorum.");
      }

      const reason = args.slice(1).join(" ") ||
        "Sebep belirtilmedi.";

      await target.ban({ reason });

      return message.reply(
        `${target.user.tag} sunucudan yasaklandı.`
      );
    }

    // MUTE
    if (command === "mute") {
      if (
        !message.member.permissions.has(
          PermissionsBitField.Flags.ModerateMembers
        )
      ) {
        return message.reply("Bu komut için yetkin yok.");
      }

      if (!target) {
        return message.reply("Bir kullanıcı etiketlemelisin.");
      }

      if (!target.moderatable) {
        return message.reply("Bu kullanıcıyı susturamıyorum.");
      }

      const durationText = args[1] || "10m";
      const match = durationText.match(/^(\d+)(s|m|h|d)$/i);

      if (!match) {
        return message.reply(
          "Süre örneği: `10m`, `1h`, `1d`"
        );
      }

      const amount = Number(match[1]);
      const unit = match[2].toLowerCase();

      const multipliers = {
        s: 1000,
        m: 60000,
        h: 3600000,
        d: 86400000
      };

      const duration = amount * multipliers[unit];

      if (
        duration < 5000 ||
        duration > 28 * 86400000
      ) {
        return message.reply(
          "Mute süresi 5 saniye ile 28 gün arasında olmalı."
        );
      }

      await target.timeout(
        duration,
        "1632 mute komutu"
      );

      return message.reply(
        `${target.user.tag} ${durationText} süreyle susturuldu.`
      );
    }

  } catch (error) {
    console.error(error);

    return message.reply(
      "Bir hata oluştu. Bot izinlerini kontrol et."
    );
  }
});

// ==================================
// BUTONLAR VE İTİRAF MODALLARI
// ==================================

client.on(Events.InteractionCreate, async interaction => {
  try {

    // TWEET LIKE
    if (
      interaction.isButton() &&
      interaction.customId === "tweet_like"
    ) {
      const messageId = interaction.message.id;

      if (!likes.has(messageId)) {
        likes.set(messageId, new Set());
      }

      const users = likes.get(messageId);

      if (users.has(interaction.user.id)) {
        return interaction.reply({
          content: "Bu tweet'i zaten beğendin.",
          ephemeral: true
        });
      }

      users.add(interaction.user.id);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("tweet_like")
          .setLabel(`Beğen • ${users.size}`)
          .setEmoji("♡")
          .setStyle(ButtonStyle.Secondary)
      );

      await interaction.message.edit({
        components: [row]
      });

      return interaction.reply({
        content: "Tweet'i beğendin. ♡",
        ephemeral: true
      });
    }

    // İTİRAF BUTONLARI
    if (
      interaction.isButton() &&
      [
        "confess_public",
        "confess_anonymous"
      ].includes(interaction.customId)
    ) {
      const anonymous =
        interaction.customId === "confess_anonymous";

      const modal = new ModalBuilder()
        .setCustomId(
          anonymous ? "modal_anonymous" : "modal_public"
        )
        .setTitle(
          anonymous ? "Anonim İtiraf" : "Açık İtiraf"
        );

      const input = new TextInputBuilder()
        .setCustomId("confession_text")
        .setLabel("İtirafını yaz")
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder("İtirafını buraya yaz...")
        .setMaxLength(1000)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(input)
      );

      return interaction.showModal(modal);
    }

    // İTİRAF GÖNDER
    if (
      interaction.isModalSubmit() &&
      [
        "modal_public",
        "modal_anonymous"
      ].includes(interaction.customId)
    ) {
      const text =
        interaction.fields.getTextInputValue(
          "confession_text"
        );

      const anonymous =
        interaction.customId === "modal_anonymous";

      const channel = await client.channels.fetch(
        CONFESSION_CHANNEL_ID
      );

      if (!channel || !channel.isTextBased()) {
        return interaction.reply({
          content: "İtiraf kanalı bulunamadı.",
          ephemeral: true
        });
      }

      const embed = makeEmbed(
        anonymous ? "Anonim İtiraf" : "Açık İtiraf",
        `${anonymous ? "**Anonim kullanıcı**" : `**${interaction.user.username}**`}\n\n${text}`
      );

      await channel.send({ embeds: [embed] });

      return interaction.reply({
        content: "İtirafın gönderildi. ♡",
        ephemeral: true
      });
    }

  } catch (error) {
    console.error(error);

    if (
      interaction.isRepliable() &&
      !interaction.replied &&
      !interaction.deferred
    ) {
      await interaction.reply({
        content: "Bir hata oluştu.",
        ephemeral: true
      });
    }
  }
});

// ==================================
// BOTU BAŞLAT
// ==================================

if (!TOKEN) {
  console.error(
    "DISCORD_TOKEN ortam değişkeni bulunamadı!"
  );
} else {
  client.login(TOKEN);
}
