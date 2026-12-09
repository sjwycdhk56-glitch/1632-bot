
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildMembers
  ]
});

const PREFIX = ".";
const marriages = new Map();
const pending = new Map();
const likes = new Map();

client.once("ready", () => {
  console.log(`${client.user.tag} aktif!`);
  client.user.setActivity(".help");
});

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(1).trim().split(/\s+/);
  const command = args.shift()?.toLowerCase();
  const target = message.mentions.members.first();

  // HELP
  if (command === "help") {
    const embed = new EmbedBuilder()
      .setColor("#ff69b4")
      .setTitle("💗 1632 Komutları")
      .setDescription(
        "**Eğlence**\n" +
        "`.kiss @kullanıcı` - Birini öp\n" +
        "`.hug @kullanıcı` - Birine sarıl\n\n" +
        "**Sosyal**\n" +
        "`.tweet mesaj` - Tweet paylaş\n" +
        "`.spo` - Spotify durumunu gör\n\n" +
        "**Evlilik**\n" +
        "`.marry @kullanıcı` - Evlenme teklifi et\n" +
        "`.accept` - Teklifi kabul et\n" +
        "`.reject` - Teklifi reddet\n" +
        "`.marriage` - Evliliğini gör\n" +
        "`.divorce` - Boşan"
      )
      .setFooter({ text: "1632 • Sevgiyle hazırlandı 💗" });

    return message.reply({ embeds: [embed] });
  }

  // KISS
  if (command === "kiss") {
    if (!target) return message.reply("💋 Kimi öpmek istiyorsun? Etiketle!");
    return message.reply(`💋 ${message.author} ${target} kişisini öptü!`);
  }

  // HUG
  if (command === "hug") {
    if (!target) return message.reply("🫂 Kime sarılmak istiyorsun? Etiketle!");
    return message.reply(`🫂 ${message.author}, ${target} kişisine sarıldı!`);
  }

  // TWEET
  if (command === "tweet") {
    const content = args.join(" ");
    if (!content) return message.reply("❌ Tweet mesajını yazmalısın!");

    const embed = new EmbedBuilder()
      .setColor("#1DA1F2")
      .setAuthor({
        name: message.author.username,
        iconURL: message.author.displayAvatarURL()
      })
      .setDescription(content)
      .setFooter({ text: "1632 • Tweet" })
      .setTimestamp();

    const button = new ButtonBuilder()
      .setCustomId("tweet_like")
      .setLabel("❤️ 0")
      .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder().addComponents(button);
    const sent = await message.channel.send({
      embeds: [embed],
      components: [row]
    });

    likes.set(sent.id, new Set());
  }

  // SPOTIFY
  if (command === "spo") {
    const member = target || message.member;
    const activity = member.presence?.activities.find(
      a => a.name === "Spotify"
    );

    if (!activity) {
      return message.reply("🎧 Bu kullanıcının Spotify durumu görünmüyor!");
    }

    const embed = new EmbedBuilder()
      .setColor("#1DB954")
      .setTitle("🎵 Spotify Durumu")
      .setDescription(
        `**Şarkı:** ${activity.details || "Bilinmiyor"}\n` +
        `**Sanatçı:** ${activity.state || "Bilinmiyor"}\n` +
        `**Albüm:** ${activity.assets?.largeText || "Bilinmiyor"}`
      );

    const image = activity.assets?.largeImageURL();
    if (image) embed.setThumbnail(image);

    return message.reply({ embeds: [embed] });
  }

  // MARRY
  if (command === "marry") {
    if (!target) return message.reply("💍 Evlenmek istediğin kişiyi etiketle!");
    if (target.id === message.author.id) {
      return message.reply("😂 Kendinle evlenemezsin!");
    }
    if (target.user.bot) return message.reply("🤖 Botlarla evlenemezsin!");
    if (marriages.has(message.author.id) || marriages.has(target.id)) {
      return message.reply("❌ Bu kullanıcılardan biri zaten evli!");
    }
    if (pending.has(target.id)) {
      return message.reply("💍 Bu kullanıcının zaten bekleyen bir teklifi var!");
    }

    pending.set(target.id, message.author.id);

    const embed = new EmbedBuilder()
      .setColor("#ff69b4")
      .setTitle("💍 Evlilik Teklifi!")
      .setDescription(
        `${target}, ${message.author} sana evlenme teklif ediyor!\n\n` +
        "Teklifi kabul ediyor musun? 💗"
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`marry_accept_${message.author.id}_${target.id}`)
        .setLabel("Kabul Et")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`marry_reject_${message.author.id}_${target.id}`)
        .setLabel("Reddet")
        .setStyle(ButtonStyle.Danger)
    );

    return message.channel.send({
      embeds: [embed],
      components: [row]
    });
  }

  // ACCEPT
  if (command === "accept") {
    const proposer = pending.get(message.author.id);
    if (!proposer) return message.reply("❌ Bekleyen bir teklifin yok!");

    if (marriages.has(proposer) || marriages.has(message.author.id)) {
      pending.delete(message.author.id);
      return message.reply("❌ Bu kullanıcılardan biri zaten evli!");
    }

    const date = Date.now();
    marriages.set(proposer, { partner: message.author.id, date });
    marriages.set(message.author.id, { partner: proposer, date });
    pending.delete(message.author.id);

    return message.reply("💍 Tebrikler! Artık evlisiniz! 💗");
  }

  // REJECT
  if (command === "reject") {
    if (!pending.has(message.author.id)) {
      return message.reply("❌ Bekleyen bir teklifin yok!");
    }

    pending.delete(message.author.id);
    return message.reply("💔 Evlilik teklifini reddettin.");
  }

  // MARRIAGE
  if (command === "marriage") {
    const data = marriages.get(message.author.id);
    if (!data) return message.reply("💔 Henüz evli değilsin!");

    const partner = await client.users.fetch(data.partner);
    const embed = new EmbedBuilder()
      .setColor("#ff69b4")
      .setTitle("💗 Evlilik Bilgileri")
      .setDescription(
        `**Eşin:** ${partner}\n` +
        `**Evlilik Tarihi:** <t:${Math.floor(data.date / 1000)}:D>`
      );

    return message.reply({ embeds: [embed] });
  }

  // DIVORCE
  if (command === "divorce") {
    const data = marriages.get(message.author.id);
    if (!data) return message.reply("💔 Zaten evli değilsin!");

    marriages.delete(message.author.id);
    marriages.delete(data.partner);

    return message.reply("💔 Boşandınız. İkiniz için de en iyisi olsun.");
  }
});

// BUTTONS
client.on("interactionCreate", async (interaction) => {
  if (!interaction.isButton()) return;

  // TWEET LIKE
  if (interaction.customId === "tweet_like") {
    const users = likes.get(interaction.message.id);

    if (!users) {
      return interaction.reply({
        content: "Bu tweetin beğeni bilgisi bulunamadı.",
        ephemeral: true
      });
    }

    if (users.has(interaction.user.id)) {
      users.delete(interaction.user.id);
    } else {
      users.add(interaction.user.id);
    }

    const button = new ButtonBuilder()
      .setCustomId("tweet_like")
      .setLabel(`❤️ ${users.size}`)
      .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder().addComponents(button);
    return interaction.update({ components: [row] });
  }

  // MARRIAGE BUTTONS
  const parts = interaction.customId.split("_");
  if (parts[0] !== "marry") return;

  const action = parts[1];
  const proposer = parts[2];
  const target = parts[3];

  if (interaction.user.id !== target) {
    return interaction.reply({
      content: "Bu teklif sana ait değil!",
      ephemeral: true
    });
  }

  if (pending.get(target) !== proposer) {
    return interaction.reply({
      content: "Bu teklif artık geçerli değil!",
      ephemeral: true
    });
  }

  if (action === "accept") {
    if (marriages.has(proposer) || marriages.has(target)) {
      pending.delete(target);
      return interaction.update({
        content: "❌ Bu kullanıcılardan biri zaten evli!",
        embeds: [],
        components: []
      });
    }

    const date = Date.now();
    marriages.set(proposer, { partner: target, date });
    marriages.set(target, { partner: proposer, date });
    pending.delete(target);

    return interaction.update({
      content: "💍 Teklif kabul edildi! Artık evlisiniz! 💗",
      embeds: [],
      components: []
    });
  }

  if (action === "reject") {
    pending.delete(target);
    return interaction.update({
      content: "💔 Evlilik teklifi reddedildi.",
      embeds: [],
      components: []
    });
  }
});

// BOT TOKEN
client.login(process.env.DISCORD_TOKEN);
