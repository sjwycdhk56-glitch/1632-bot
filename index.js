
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

// ==========================================
// 1632 - BLACK & DARK BURGUNDY EDITION
// ==========================================

const PREFIX = ".";
const TOKEN = process.env.DISCORD_TOKEN;

const ACTION_CHANNEL_ID = "1580240655001587923";
const CONFESSION_CHANNEL_ID = "1580971790145032223";
const VOICE_CHANNEL_ID = "1577673252040478851";

const BURGUNDY = 0x581B2B;
const DARK_RED = 0x8B263D;

const GIFS = {
  kiss: process.env.KISS_GIF || "",
  hug: process.env.HUG_GIF || "",
  miyav: process.env.MIYAV_GIF || "",
  sex: process.env.FLIRT_GIF || ""
};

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
const manuallyLeft = new Set();

// ==========================================
// EMBED TASARIMI
// ==========================================

function makeEmbed(title, description) {
  return new EmbedBuilder()
    .setColor(BURGUNDY)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: "1632  •  BLACK EDITION" })
    .setTimestamp();
}

function addGif(embed, url) {
  if (url && /^https:\/\/.+\.(gif|png|jpe?g|webp)(\?.*)?$/i.test(url)) {
    embed.setImage(url);
  }
  return embed;
}

function progressBar(percent) {
  const full = Math.round(percent / 10);
  return "❤️".repeat(full) + "🖤".repeat(10 - full);
}

async function getRandomMember(guild, excludeId) {
  const members = await guild.members.fetch();

  const eligible = members.filter(member =>
    !member.user.bot && member.id !== excludeId
  );

  return eligible.size ? eligible.random() : null;
}

async function getActionChannel() {
  const channel = await client.channels.fetch(ACTION_CHANNEL_ID);
  return channel?.isTextBased() ? channel : null;
}

// ==========================================
// SES KANALI
// ==========================================

async function connectVoice(guildId) {
  try {
    const channel = await client.channels.fetch(VOICE_CHANNEL_ID);

    if (!channel || !channel.isVoiceBased()) {
      console.log("1632: Ses kanalı bulunamadı veya ses kanalı değil.");
      return false;
    }

    if (guildId && channel.guild.id !== guildId) {
      console.log("1632: Ses kanalı bu sunucuya ait değil.");
      return false;
    }

    const guild = channel.guild;
    manuallyLeft.delete(guild.id);

    const previous = voiceConnections.get(guild.id);

    if (
      previous &&
      previous.state.status !== VoiceConnectionStatus.Destroyed
    ) {
      return true;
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

      if (!manuallyLeft.has(guild.id)) {
        setTimeout(() => connectVoice(guild.id), 7000);
      }
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 20000);

    console.log("1632: Ses kanalına bağlandı.");
    return true;
  } catch (error) {
    console.error("Ses bağlantısı:", error.message);
    return false;
  }
}

// ==========================================
// BOT HAZIR
// ==========================================

client.once(Events.ClientReady, async () => {
  console.log(`${client.user.tag} aktif!`);
  client.user.setActivity("1632 • .help");

  // Bir neçə server varsa, göstərilən səs kanalının serverinə qoşulur.
  await connectVoice();
});

// ==========================================
// KOMUTLAR
// ==========================================

client.on(Events.MessageCreate, async message => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(PREFIX)) return;

  const parts = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = (parts.shift() || "").toLowerCase();
  const target = message.mentions.members.first();

  if (!command) return;

  try {

    // HELP
    if (command === "help") {
      const helpEmbed = makeEmbed(
        "1632  •  COMMAND CENTER",
        [
          "```EĞLENCE```",
          "♡ `.ship [@kişi]` — Rastgele veya etiketli eşleşme",
          "♡ `.miyav [@kişi]` — Rastgele veya etiketli miyav",
          "♡ `.kiss @kişi` — Öpücük gönder",
          "♡ `.hug @kişi` — Sarılma gönder",
          "♡ `.sex @kişi` — Flört şakası",
          "♡ `.tweet mesaj` — Tweet paylaş",
          "♡ `.spo [@kişi]` — Spotify durumunu göster",
          "",
          "```İTİRAF```",
          "♡ `.itiraf` — İtiraf panelini gönder",
          "",
          "```SES```",
          "♡ `.join` / `.ses` — Ses kanalına katıl",
          "♡ `.leave` — Ses kanalından ayrıl",
          "",
          "```YETKİLİ```",
          "♡ `.ban @kişi [sebep]`",
          "♡ `.mute @kişi [10m/1h/1d]`"
        ].join("\n")
      );

      helpEmbed.setThumbnail(client.user.displayAvatarURL());

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel("1632")
          .setStyle(ButtonStyle.Link)
          .setURL("https://discord.com")
      );

      return message.reply({
        embeds: [helpEmbed],
        components: [row]
      });
    }

    // SHIP — RANDOM OR MENTIONED USER
    if (command === "ship") {
      let person = target;

      if (!person) {
        person = await getRandomMember(message.guild, message.author.id);
      }

      if (!person) {
        return message.reply("Eşleşme için uygun başka bir üye bulunamadı. 🖤");
      }

      if (person.id === message.author.id) {
        return message.reply("Kendinle ship yapamazsın. ❤️");
      }

      const percent = Math.floor(Math.random() * 101);

      let result = "Biraz zamana ihtiyacınız var...";
      if (percent >= 90) result = "Ruh eşinizi bulmuş olabilirsiniz! ❤️";
      else if (percent >= 70) result = "Aranızda güçlü bir enerji var. ♡";
      else if (percent >= 40) result = "Güzel bir başlangıç olabilir.";
      else result = "Bu aşk biraz zor görünüyor... 🖤";

      const shipEmbed = makeEmbed(
        "1632  •  LOVE MATCH",
        [
          `**${message.author.username}**  ×  **${person.user.username}**`,
          "",
          `## ❤️  %${percent}`,
          progressBar(percent),
          "",
          `*${result}*`
        ].join("\n")
      );

      shipEmbed.setAuthor({
        name: message.author.username,
        iconURL: message.author.displayAvatarURL()
      });
      shipEmbed.setThumbnail(person.user.displayAvatarURL());

      return message.channel.send({ embeds: [shipEmbed] });
    }

    // MIYAV
    if (command === "miyav") {
      const person = target ||
        await getRandomMember(message.guild, message.author.id);

      if (!person) {
        return message.reply("Miyavlayacak bir kullanıcı bulunamadı.");
      }

      const miyavEmbed = makeEmbed(
        "1632  •  MIYAV",
        `**${message.author.username}**  →  **${person.user.username}**\n\nMiyavvv! ♡`
      );

      miyavEmbed.setThumbnail(person.user.displayAvatarURL());
      addGif(miyavEmbed, GIFS.miyav);

      return message.channel.send({ embeds: [miyavEmbed] });
    }

    // SPOTIFY
    if (command === "spo") {
      const member = target || message.member;
      const activity = member.presence?.activities.find(
        item => item.name === "Spotify" && item.type === 2
      );

      if (!activity) {
        return message.reply({
          embeds: [
            makeEmbed(
              "1632  •  SPOTIFY",
              `${member} şu anda Discord üzerinden Spotify dinleme etkinliği göstermiyor. 🖤`
            )
          ]
        });
      }

      const spotifyEmbed = makeEmbed(
        "1632  •  NOW PLAYING",
        [
          `**DINLEYEN**`,
          `${member}`,
          "",
          `**ŞARKI**`,
          `${activity.details || "Bilinmiyor"}`,
          "",
          `**SANATÇI**`,
          `${activity.state || "Bilinmiyor"}`,
          "",
          `**ALBÜM**`,
          `${activity.assets?.largeText || "Bilinmiyor"}`,
          "",
          "❤️  **ŞU ANDA DİNLİYOR**"
        ].join("\n")
      );

      spotifyEmbed.setAuthor({
        name: `${member.user.username} • Spotify`,
        iconURL: member.user.displayAvatarURL()
      });

      try {
        const artwork = activity.assets?.largeImageURL();
        if (artwork) spotifyEmbed.setThumbnail(artwork);
      } catch (error) {
        console.log("Spotify albüm görseli alınamadı.");
      }

      const components = [];

      if (
        activity.syncId &&
        /^[a-zA-Z0-9]{22}$/.test(activity.syncId)
      ) {
        components.push(
          new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setLabel("SPOTIFY'DA DİNLE")
              .setEmoji("❤️")
              .setStyle(ButtonStyle.Link)
              .setURL(`https://open.spotify.com/track/${activity.syncId}`)
          )
        );
      }

      return message.channel.send({
        embeds: [spotifyEmbed],
        components
      });
    }

    // KISS / HUG / SEX
    if (["kiss", "hug", "sex"].includes(command)) {
      if (!target) {
        return message.reply("Lütfen bir kullanıcı etiketle. Örnek: `.kiss @kişi`");
      }

      const channel = await getActionChannel();

      if (!channel) {
        return message.reply("İşlem kanalı bulunamadı.");
      }

      const actionSettings = {
        kiss: {
          title: "1632  •  KISS",
          text: `${message.author}  ${target} kişisine tatlı bir öpücük gönderdi. ❤️`,
          gif: GIFS.kiss
        },
        hug: {
          title: "1632  •  HUG",
          text: `${message.author}  ${target} kişisine sımsıkı sarıldı. 🖤`,
          gif: GIFS.hug
        },
        sex: {
          title: "1632  •  FLÖRT",
          text: `${message.author} ve ${target} arasında biraz flört var... ❤️‍🔥`,
          gif: GIFS.sex
        }
      };

      const selected = actionSettings[command];
      const actionEmbed = makeEmbed(selected.title, selected.text);

      actionEmbed.setThumbnail(target.user.displayAvatarURL());
      addGif(actionEmbed, selected.gif);

      return channel.send({ embeds: [actionEmbed] });
    }

    // TWEET
    if (command === "tweet") {
      const content = parts.join(" ");

      if (!content) {
        return message.reply("Tweet metnini yaz. Örnek: `.tweet Merhaba dünya!`");
      }

      const channel = await getActionChannel();

      if (!channel) {
        return message.reply("Tweet kanalı bulunamadı.");
      }

      const tweetEmbed = makeEmbed(
        "1632  •  TWEET",
        `> ${content}`
      );

      tweetEmbed.setAuthor({
        name: message.author.username,
        iconURL: message.author.displayAvatarURL()
      });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("tweet_like")
          .setLabel("BEĞEN • 0")
          .setEmoji("❤️")
          .setStyle(ButtonStyle.Secondary)
      );

      const sent = await channel.send({
        embeds: [tweetEmbed],
        components: [row]
      });

      likes.set(sent.id, new Set());

      return message.reply("Tweet başarıyla paylaşıldı. ❤️");
    }

    // CONFESSION PANEL
    if (command === "itiraf") {
      const channel = await client.channels.fetch(CONFESSION_CHANNEL_ID);

      if (!channel?.isTextBased()) {
        return message.reply("İtiraf kanalı bulunamadı.");
      }

      const confessionEmbed = makeEmbed(
        "1632  •  CONFESSION",
        [
          "İçindekileri paylaşmak ister misin?",
          "",
          "♡ **Açık İtiraf**",
          "Kullanıcı adın itirafla birlikte görünür.",
          "",
          "♡ **Anonim İtiraf**",
          "İsmin mesajda gösterilmez."
        ].join("\n")
      );

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("confess_public")
          .setLabel("AÇIK İTİRAF")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId("confess_anonymous")
          .setLabel("ANONİM İTİRAF")
          .setStyle(ButtonStyle.Danger)
      );

      await channel.send({
        embeds: [confessionEmbed],
        components: [row]
      });

      return message.reply("İtiraf paneli gönderildi. ❤️");
    }

    // JOIN / SES
    if (command === "join" || command === "ses") {
      const ok = await connectVoice(message.guild.id);

      return message.reply(
        ok
          ? "1632 ses kanalına bağlandı. ❤️"
          : "Ses kanalına bağlanamadım. Kanal izinlerini kontrol et."
      );
    }

    // LEAVE
    if (command === "leave") {
      manuallyLeft.add(message.guild.id);

      const connection = voiceConnections.get(message.guild.id);

      if (connection) {
        voiceConnections.delete(message.guild.id);
        connection.destroy();
      }

      return message.reply("1632 ses kanalından ayrıldı. 🖤");
    }

    // BAN
    if (command === "ban") {
      if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
        return message.reply("Bu komut için Ban Members yetkin olmalı.");
      }

      if (!target) {
        return message.reply("Yasaklamak için bir kullanıcı etiketle.");
      }

      if (!target.bannable) {
        return message.reply("Bu kullanıcıyı yasaklayamıyorum. Rol sırasını kontrol et.");
      }

      const reason = parts.slice(1).join(" ") || "Sebep belirtilmedi.";

      await target.ban({ reason });

      return message.channel.send({
        embeds: [
          makeEmbed(
            "1632  •  BAN",
            `**Kullanıcı:** ${target.user.tag}\n**Yetkili:** ${message.author}\n**Sebep:** ${reason}`
          )
        ]
      });
    }

    // MUTE
    if (command === "mute") {
      if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
        return message.reply("Bu komut için Moderate Members yetkin olmalı.");
      }

      if (!target) {
        return message.reply("Susturmak için bir kullanıcı etiketle.");
      }

      if (!target.moderatable) {
        return message.reply("Bu kullanıcıyı susturamıyorum. Rol sırasını kontrol et.");
      }

      const durationText = parts[1] || "10m";
      const match = durationText.match(/^(\d+)(s|m|h|d)$/i);

      if (!match) {
        return message.reply("Süre örneği: `10m`, `1h`, `1d`");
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

      if (duration < 5000 || duration > 28 * 86400000) {
        return message.reply("Mute süresi 5 saniye ile 28 gün arasında olmalı.");
      }

      await target.timeout(duration, "1632 mute komutu");

      return message.channel.send({
        embeds: [
          makeEmbed(
            "1632  •  MUTE",
            `**Kullanıcı:** ${target.user.tag}\n**Süre:** ${durationText}\n**Yetkili:** ${message.author}`
          )
        ]
      });
    }

  } catch (error) {
    console.error("Komut hatası:", error);
    return message.reply("Bir hata oluştu. Bot izinlerini ve kanal ayarlarını kontrol et.");
  }
});

// ==========================================
// BUTTONS & CONFESSION MODALS
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {

    // TWEET LIKE
    if (interaction.isButton() && interaction.customId === "tweet_like") {
      const id = interaction.message.id;

      if (!likes.has(id)) likes.set(id, new Set());

      const users = likes.get(id);

      if (users.has(interaction.user.id)) {
        return interaction.reply({
          content: "Bu tweet'i zaten beğendin. ❤️",
          ephemeral: true
        });
      }

      users.add(interaction.user.id);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("tweet_like")
          .setLabel(`BEĞEN • ${users.size}`)
          .setEmoji("❤️")
          .setStyle(ButtonStyle.Secondary)
      );

      await interaction.message.edit({ components: [row] });

      return interaction.reply({
        content: "Tweet'i beğendin. ❤️",
        ephemeral: true
      });
    }

    // CONFESSION BUTTONS
    if (
      interaction.isButton() &&
      ["confess_public", "confess_anonymous"].includes(interaction.customId)
    ) {
      const anonymous = interaction.customId === "confess_anonymous";

      const modal = new ModalBuilder()
        .setCustomId(anonymous ? "modal_anonymous" : "modal_public")
        .setTitle(anonymous ? "Anonim İtiraf" : "Açık İtiraf");

      const input = new TextInputBuilder()
        .setCustomId("confession_text")
        .setLabel("İtirafını yaz")
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder("İçinden geçenleri buraya yaz...")
        .setMaxLength(1000)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(input)
      );

      return interaction.showModal(modal);
    }

    // CONFESSION SUBMIT
    if (
      interaction.isModalSubmit() &&
      ["modal_anonymous", "modal_public"].includes(interaction.customId)
    ) {
      const text = interaction.fields.getTextInputValue("confession_text");
      const anonymous = interaction.customId === "modal_anonymous";

      const channel = await client.channels.fetch(CONFESSION_CHANNEL_ID);

      if (!channel?.isTextBased()) {
        return interaction.reply({
          content: "İtiraf kanalı bulunamadı.",
          ephemeral: true
        });
      }

      const confession = makeEmbed(
        anonymous ? "1632  •  ANONİM İTİRAF" : "1632  •  AÇIK İTİRAF",
        `${anonymous ? "**Anonim kullanıcı**" : `**${interaction.user.username}**`}\n\n> ${text}`
      );

      await channel.send({ embeds: [confession] });

      return interaction.reply({
        content: "İtirafın gönderildi. ❤️",
        ephemeral: true
      });
    }

  } catch (error) {
    console.error("Interaction hatası:", error);

    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "Bir hata oluştu.",
        ephemeral: true
      });
    }
  }
});

// ==========================================
// START BOT
// ==========================================

if (!TOKEN) {
  console.error("DISCORD_TOKEN ortam değişkeni bulunamadı!");
} else {
  client.login(TOKEN);
}
