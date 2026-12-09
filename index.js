const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder
} = require("discord.js");
const { createCanvas, loadImage } = require("@napi-rs/canvas");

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

function formatTime(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function drawCircleAvatar(ctx, url, x, y, r, fallbackColor = "#222733") {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + r, y + r, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  try {
    const img = await loadImage(url);
    ctx.drawImage(img, x, y, r * 2, r * 2);
  } catch {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(x, y, r * 2, r * 2);
  }
  ctx.restore();
}

async function createSpotifyCard(member, activity) {
  const width = 760;
  const height = 340;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  roundRect(ctx, 10, 10, width - 20, height - 20, 28);
  ctx.fillStyle = "#0b0d0c";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#1c2420";
  ctx.stroke();

  ctx.fillStyle = "#1db954";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("♫  1632 Spotify", 38, 58);

  roundRect(ctx, width - 195, 32, 155, 36, 18);
  ctx.fillStyle = "#092614";
  ctx.fill();
  ctx.strokeStyle = "#1db954";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#22d366";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText("Şimdi çalıyor", width - 175, 56);

  const coverUrl =
    activity.assets?.largeImageURL({ extension: "png", size: 512 }) ||
    member.user.displayAvatarURL({ extension: "png", size: 512 });

  const coverX = 38;
  const coverY = 86;
  const coverSize = 155;

  ctx.save();
  roundRect(ctx, coverX, coverY, coverSize, coverSize, 18);
  ctx.clip();
  try {
    const img = await loadImage(coverUrl);
    ctx.drawImage(img, coverX, coverY, coverSize, coverSize);
  } catch {
    ctx.fillStyle = "#181d1b";
    ctx.fillRect(coverX, coverY, coverSize, coverSize);
  }
  ctx.restore();

  const textX = 218;
  ctx.fillStyle = "#f4f6f5";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText((activity.details || "Bilinmiyor").slice(0, 28), textX, 126);

  ctx.fillStyle = "#c7cfcc";
  ctx.font = "23px sans-serif";
  ctx.fillText((activity.state || "Bilinmiyor").slice(0, 32), textX, 166);

  ctx.fillStyle = "#8f9b96";
  ctx.font = "21px sans-serif";
  ctx.fillText((activity.assets?.largeText || "Albüm").slice(0, 34), textX, 204);

  const start = activity.timestamps?.start ? new Date(activity.timestamps.start).getTime() : Date.now();
  const end = activity.timestamps?.end ? new Date(activity.timestamps.end).getTime() : start + 180000;
  const now = Date.now();
  const duration = Math.max(1000, end - start);
  const elapsed = Math.min(Math.max(0, now - start), duration);
  const progress = elapsed / duration;

  Tamamdır, onda botun demək olar ki, **bütün əsas əmrləri** (`help`, `kiss`, `hug`, `tweet`, `spo`, `marry`, `accept`, `reject`, `marriage`, `divorce`) şəkilli kart kimi işləsin!

Aşağıdakı tam `index.js` kodunda:
* **`.spo`** — göndərdiyin şəkildəki kimi tünd yaşıl-qara **1632 Spotify** kartı (albom şəkli, vaxt çubuğu, mahnı/sənətçi/albom məlumatları).
* **`.kiss`, `.hug`, `.tweet`, `.marry`, `.accept`, `.reject`, `.marriage`, `.divorce`, `.help`** — hamısı şəkilli PNG kart kimi hazırlanır və kanala göndərilir.

```javascript
const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder
} = require("discord.js");
const { createCanvas, loadImage } = require("@napi-rs/canvas");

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

function formatTime(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(" ");
  let line = "";
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      lineCount++;
      if (lineCount === maxLines) {
        ctx.fillText(`${line.slice(0, Math.max(0, line.length - 3))}...`, x, y);
        return;
      }
      ctx.fillText(line, x, y);
      line = words[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line && lineCount < maxLines) {
    ctx.fillText(line, x, y);
  }
}

async function drawCircularImage(ctx, url, x, y, size, fallbackColor = "#1f2430") {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  try {
    const img = await loadImage(url);
    ctx.drawImage(img, x, y, size, size);
  } catch {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();
}

async function createSpotifyCard(member, activity) {
  const width = 760;
  const height = 350;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  roundRect(ctx, 10, 10, width - 20, height - 20, 28);
  ctx.fillStyle = "#0a0c0b";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#1b2420";
  ctx.stroke();

  ctx.fillStyle = "#1db954";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("♫  1632 Spotify", 38, 58);

  roundRect(ctx, width - 195, 32, 155, 36, 18);
  ctx.fillStyle = "#092614";
  ctx.fill();
  ctx.strokeStyle = "#1db954";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#22d366";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText("Şimdi çalıyor", width - 175, 56);

  const coverUrl =
    activity.assets?.largeImageURL({ extension: "png", size: 512 }) ||
    member.user.displayAvatarURL({ extension: "png", size: 512 });

  const coverX = 38;
  const coverY = 86;
  const coverSize = 155;

  ctx.save();
  roundRect(ctx, coverX, coverY, coverSize, coverSize, 18);
  ctx.clip();
  try {
    const img = await loadImage(coverUrl);
    ctx.drawImage(img, coverX, coverY, coverSize, coverSize);
  } catch {
    ctx.fillStyle = "#181d1b";
    ctx.fillRect(coverX, coverY, coverSize, coverSize);
  }
  ctx.restore();

  const textX = 218;
  ctx.fillStyle = "#f4f6f5";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText((activity.details || "Bilinmiyor").slice(0, 28), textX, 126);

  ctx.fillStyle = "#c7cfcc";
  ctx.font = "23px sans-serif";
  ctx.fillText((activity.state || "Bilinmiyor").slice(0, 32), textX, 166);

  ctx.fillStyle = "#8f9b96";
  ctx.font = "21px sans-serif";
  ctx.fillText((activity.assets?.largeText || "Albüm").slice(0, 34), textX, 204);

  const start = activity.timestamps?.start ? new Date(activity.timestamps.start).getTime() : Date.now();
  const end = activity.timestamps?.end ? new Date(activity.timestamps.end).getTime() : start + 180000;
  const now = Date.now();
  const duration = Math.max(1000, end - start);
  const elapsed = Math.min(Math.max(0, now - start), duration);
  const progress = elapsed / duration;

  const barX = 38;
  const barY = 256;
  const barW = width - 76;
  const barH = 7;

  roundRect(ctx, barX, barY, barW, barH, 4);
  ctx.fillStyle = "#222926";
  ctx.fill();

  roundRect(ctx, barX, barY, Math.max(10, barW * progress), barH, 4);
  ctx.fillStyle = "#e5e7eb";
  ctx.fill();

  ctx.fillStyle = "#9ca3af";
  ctx.font = "18px sans-serif";
  ctx.fillText(formatTime(elapsed), barX, 288);
  ctx.fillText(formatTime(duration), barX + barW - 45, 288);

  ctx.fillStyle = "#9ca3af";
  ctx.font = "20px sans-serif";
  ctx.fillText(`Spotify  •  ${member.user.username}`, width / 2 - 90, 322);

  return canvas.toBuffer("image/png");
}

async function createGeneralCard({
  badge,
  title,
  lines = [],
  accentColor = "#ff69b4",
  leftAvatar = null,
  rightAvatar = null,
  footer = "1632  •  Şəkilli Kart",
  height = 310
}) {
  const width = 760;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  roundRect(ctx, 10, 10, width - 20, height - 20, 26);
  ctx.fillStyle = "#0d0f14";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  roundRect(ctx, 34, 28, 220, 34, 16);
  ctx.fillStyle = "#161922";
  ctx.fill();
  ctx.fillStyle = accentColor;
  ctx.font = "bold 17px sans-serif";
  ctx.fillText(badge, 48, 51);

  const hasAvatars = Boolean(leftAvatar || rightAvatar);
  const textMaxWidth = hasAvatars ? 440 : 680;

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(title.slice(0, 34), 36, 102);

  ctx.fillStyle = "#c8d0dc";
  ctx.font = "21px sans-serif";
  let currentY = 142;
  for (const line of lines) {
    wrapText(ctx, line, 36, currentY, textMaxWidth, 28, 2);
    currentY += 34;
  }

  if (leftAvatar && rightAvatar) {
    await drawCircularImage(ctx, leftAvatar, width - 220, 82, 110);
    await drawCircularImage(ctx, rightAvatar, width - 125, 82, 110);
  } else if (leftAvatar) {
    await drawCircularImage(ctx, leftAvatar, width - 155, 82, 115);
  }

  ctx.fillStyle = "#8690a0";
  ctx.font = "18px sans-serif";
  ctx.fillText(footer, 36, height - 28);

  return canvas.toBuffer("image/png");
}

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
    const buf = await createGeneralCard({
      badge: "💗 1632 KOMUTLAR",
      title: "1632 Bot Menüsü",
      lines: [
        ".kiss @kişi • .hug @kişi • .tweet mesaj • .spo",
        ".marry @kişi • .accept • .reject • .marriage • .divorce"
      ],
      accentColor: "#ff69b4",
      leftAvatar: client.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Sevgiyle hazırlandı 💗",
      height: 290
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "help.png" })]
    });
  }

  // KISS
  if (command === "kiss") {
    if (!target) return message.reply("💋 Kimi öpmek istiyorsun? Etiketle!");
    const buf = await createGeneralCard({
      badge: "💋 1632 KISS",
      title: `${message.author.username}  ♥  ${target.user.username}`,
      lines: ["Tatlı bir öpücük gönderildi!"],
      accentColor: "#ff69b4",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Eğlence Kartı",
      height: 270
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "kiss.png" })]
    });
  }

  // HUG
  if (command === "hug") {
    if (!target) return message.reply("🫂 Kime sarılmak istiyorsun? Etiketle!");
    const buf = await createGeneralCard({
      badge: "🫂 1632 HUG",
      title: `${message.author.username}  ✦  ${target.user.username}`,
      lines: ["Sıcacık bir sarılma!"],
      accentColor: "#a855f7",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Eğlence Kartı",
      height: 270
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "hug.png" })]
    });
  }

  // TWEET
  if (command === "tweet") {
    const content = args.join(" ");
    if (!content) return message.reply("❌ Tweet mesajını yazmalısın!");

    const buf = await createGeneralCard({
      badge: "🐦 1632 TWEET",
      title: `@${message.author.username}`,
      lines: [content],
      accentColor: "#1DA1F2",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      footer: `1632 • Tweet • ${new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`,
      height: 290
    });

    const button = new ButtonBuilder()
      .setCustomId("tweet_like")
      .setLabel("❤️ 0")
      .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder().addComponents(button);
    const sent = await message.channel.send({
      files: [new AttachmentBuilder(buf, { name: "tweet.png" })],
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

    const buf = await createSpotifyCard(member, activity);
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "spotify-1632.png" })]
    });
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

    const buf = await createGeneralCard({
      badge: "💍 1632 TEKLİF",
      title: "Evlilik Teklifi!",
      lines: [
        `${message.author.username} -> ${target.user.username}`,
        "Teklifi kabul ediyor musun? 💗"
      ],
      accentColor: "#ff69b4",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 280
    });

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
      files: [new AttachmentBuilder(buf, { name: "marry-proposal.png" })],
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

    const partnerUser = await client.users.fetch(proposer);
    const buf = await createGeneralCard({
      badge: "💍 1632 EVLENDİ",
      title: `${message.author.username}  ♡  ${partnerUser.username}`,
      lines: ["Tebrikler! Artık evlisiniz! 💗"],
      accentColor: "#ff69b4",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: partnerUser.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 270
    });

    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "married.png" })]
    });
  }

  // REJECT
  if (command === "reject") {
    if (!pending.has(message.author.id)) {
      return message.reply("❌ Bekleyen bir teklifin yok!");
    }

    pending.delete(message.author.id);
    const buf = await createGeneralCard({
      badge: "💔 1632 RED",
      title: "Teklif Reddedildi",
      lines: [`${message.author.username} evlilik teklifini reddetti.`],
      accentColor: "#ef4444",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 260
    });

    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "reject.png" })]
    });
  }

  // MARRIAGE
  if (command === "marriage") {
    const data = marriages.get(message.author.id);
    if (!data) return message.reply("💔 Henüz evli değilsin!");

    const partner = await client.users.fetch(data.partner);
    const buf = await createGeneralCard({
      badge: "💗 1632 EVLİLİK",
      title: `${message.author.username}  ♡  ${partner.username}`,
      lines: [`Evlilik Tarihi: ${new Date(data.date).toLocaleDateString("tr-TR")}`],
      accentColor: "#ff69b4",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: partner.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Kartı",
      height: 270
    });

    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "marriage.png" })]
    });
  }

  // DIVORCE
  if (command === "divorce") {
    const data = marriages.get(message.author.id);
    if (!data) return message.reply("💔 Zaten evli değilsin!");

    const partner = await client.users.fetch(data.partner);
    marriages.delete(message.author.id);
    marriages.delete(data.partner);

    const buf = await createGeneralCard({
      badge: "💔 1632 BOŞANMA",
      title: `${message.author.username}  ✕  ${partner.username}`,
      lines: ["Boşandınız. İkiniz için de en iyisi olsun."],
      accentColor: "#94a3b8",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: partner.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 270
    });

    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "divorce.png" })]
    });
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
        files: [],
        components: []
      });
    }

    const date = Date.now();
    marriages.set(proposer, { partner: target, date });
    marriages.set(target, { partner: proposer, date });
    pending.delete(target);

    const proposerUser = await client.users.fetch(proposer);
    const targetUser = await client.users.fetch(target);
    const buf = await createGeneralCard({
      badge: "💍 1632 EVLENDİ",
      title: `${proposerUser.username}  ♡  ${targetUser.username}`,
      lines: ["Teklif kabul edildi! Artık evlisiniz! 💗"],
      accentColor: "#ff69b4",
      leftAvatar: proposerUser.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: targetUser.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 270
    });

    return interaction.update({
      files: [new AttachmentBuilder(buf, { name: "accepted.png" })],
      components: []
    });
  }

  if (action === "reject") {
    pending.delete(target);
    const targetUser = await client.users.fetch(target);
    const buf = await createGeneralCard({
      badge: "💔 1632 RED",
      title: "Evlilik Teklifi Reddedildi",
      lines: [`${targetUser.username} teklifi reddetti.`],
      accentColor: "#ef4444",
      leftAvatar: targetUser.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 260
    });

    return interaction.update({
      files: [new AttachmentBuilder(buf, { name: "rejected.png" })],
      components: []
    });
  }
});

// BOT TOKEN
client.login(process.env.DISCORD_TOKEN);
