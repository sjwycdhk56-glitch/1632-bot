const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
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
const TWEET_CHANNEL_ID = "1580240655001587923";

const marriages = new Map();
const pending = new Map();
const tweetStore = new Map();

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

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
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

function drawBow(ctx, cx, cy, scale = 1, color = "#d86b97") {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-14, 0, 14, 9, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(14, 0, 14, 9, 0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-3, 5);
  ctx.lineTo(-11, 18);
  ctx.lineTo(-4, 16);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(3, 5);
  ctx.lineTo(11, 18);
  ctx.lineTo(4, 16);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffeaf3";
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPinkFrame(ctx, width, height, accentColor = "#d96b98") {
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#f7c6d9");
  bgGrad.addColorStop(0.5, "#f2b3cc");
  bgGrad.addColorStop(1, "#ecc0d4");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 1;
  const step = 22;
  for (let x = 0; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  roundRect(ctx, 14, 14, width - 28, height - 28, 24);
  ctx.fillStyle = "rgba(255, 246, 250, 0.88)";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = accentColor;
  ctx.stroke();

  roundRect(ctx, 22, 22, width - 44, height - 44, 20);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(217, 107, 152, 0.45)";
  ctx.stroke();

  drawBow(ctx, width - 44, 26, 0.9, accentColor);
}

async function drawCircularImage(ctx, url, x, y, size, borderColor = null) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  try {
    const img = await loadImage(url);
    ctx.drawImage(img, x, y, size, size);
  } catch {
    ctx.fillStyle = "#fce7f3";
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();

  if (borderColor) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = borderColor;
    ctx.stroke();
    ctx.restore();
  }
}

function getShipScore(id1, id2) {
  const pair = [String(id1), String(id2)].sort().join(":");
  let hash = 0;
  for (let i = 0; i < pair.length; i++) {
    hash = (hash * 31 + pair.charCodeAt(i)) % 100000;
  }
  return hash % 101;
}

function getShipComment(score) {
  if (score >= 85) return "Ruh ikizi gibi duruyorlar! 🩷";
  if (score >= 60) return "Çok tatlı bir uyum yakalandı!";
  if (score >= 35) return "Fena değil, zamanla ısınırlar.";
  return "Biraz zorlama bir ship oldu gibi...";
}

async function createShipCard(user1, user2, score) {
  const width = 760;
  const height = 315;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  drawPinkFrame(ctx, width, height, "#d45d8c");

  roundRect(ctx, 38, 34, 210, 34, 17);
  ctx.fillStyle = "#fbd6e6";
  ctx.fill();
  ctx.fillStyle = "#8f2d56";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText("🩷 1632 SHIP", 52, 57);

  await drawCircularImage(
    ctx,
    user1.displayAvatarURL({ extension: "png", size: 256 }),
    66,
    92,
    104,
    "#d45d8c"
  );

  await drawCircularImage(
    ctx,
    user2.displayAvatarURL({ extension: "png", size: 256 }),
    width - 170,
    92,
    104,
    "#d45d8c"
  );

  ctx.fillStyle = "#4a1c30";
  ctx.font = "bold 21px sans-serif";
  ctx.fillText(user1.username.slice(0, 14), 56, 224);
  ctx.fillText(user2.username.slice(0, 14), width - 180, 224);

  const centerX = width / 2;
  ctx.fillStyle = "#c83e75";
  ctx.font = "bold 46px sans-serif";
  const pctText = `%${score}`;
  const pctW = ctx.measureText(pctText).width;
  ctx.fillText(pctText, centerX - pctW / 2, 134);

  const barW = 240;
  const barH = 14;
  const barX = centerX - barW / 2;
  const barY = 154;

  roundRect(ctx, barX, barY, barW, barH, 7);
  ctx.fillStyle = "#f9d6e5";
  ctx.fill();

  roundRect(ctx, barX, barY, Math.max(14, (barW * score) / 100), barH, 7);
  ctx.fillStyle = "#d95b8e";
  ctx.fill();

  ctx.fillStyle = "#7c2d4e";
  ctx.font = "19px sans-serif";
  const comment = getShipComment(score);
  const cmtW = ctx.measureText(comment).width;
  ctx.fillText(comment, centerX - cmtW / 2, 202);

  ctx.fillStyle = "#9b315d";
  ctx.font = "18px sans-serif";
  ctx.fillText("1632  •  Pink Ship", 40, height - 30);

  return canvas.toBuffer("image/png");
}

async function createProfileCard(member, guild) {
  const width = 760;
  const height = 330;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  drawPinkFrame(ctx, width, height, "#d45d8c");

  roundRect(ctx, 38, 34, 224, 34, 17);
  ctx.fillStyle = "#fbd6e6";
  ctx.fill();
  ctx.fillStyle = "#8f2d56";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText("🎀 1632 PROFİL", 52, 57);

  await drawCircularImage(
    ctx,
    member.user.displayAvatarURL({ extension: "png", size: 256 }),
    42,
    88,
    122,
    "#d45d8c"
  );

  const displayName = member.displayName || member.user.globalName || member.user.username;
  ctx.fillStyle = "#4a1c30";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(displayName.slice(0, 24), 186, 116);

  ctx.fillStyle = "#9b315d";
  ctx.font = "20px sans-serif";
  ctx.fillText(`@${member.user.username}`, 186, 146);

  const marriageData = marriages.get(member.user.id);
  let marriageText = "Evlilik: Bekar 🎀";
  if (marriageData) {
    const partnerUser = await client.users.fetch(marriageData.partner).catch(() => null);
    const partnerName = partnerUser ? partnerUser.username : "Bilinmiyor";
    marriageText = `Evlilik: ${partnerName} ile evli 💍`;
  }

  let userTweets = 0;
  let totalLikes = 0;
  for (const t of tweetStore.values()) {
    if (t.author.id === member.user.id) {
      userTweets++;
      totalLikes += t.likes.size;
    }
  }

  ctx.fillStyle = "#7c2d4e";
  ctx.font = "20px sans-serif";
  ctx.fillText(marriageText.slice(0, 42), 186, 184);
  ctx.fillText(`Tweet: ${userTweets}  •  Beğeni: ${totalLikes}`, 186, 216);

  const joinedDate = member.joinedAt
    ? member.joinedAt.toLocaleDateString("tr-TR")
    : "Bilinmiyor";
  ctx.fillStyle = "#8f2d56";
  ctx.font = "18px sans-serif";
  ctx.fillText(`Sunucuya Katılım: ${joinedDate}`, 186, 248);

  ctx.fillStyle = "#9b315d";
  ctx.font = "18px sans-serif";
  ctx.fillText(`1632  •  ${guild.name}`, 40, height - 30);

  return canvas.toBuffer("image/png");
}

async function createTweetPanelCard(guildName = "1632") {
  const width = 760;
  const height = 270;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#08090c";
  ctx.fillRect(0, 0, width, height);

  roundRect(ctx, 12, 12, width - 24, height - 24, 24);
  ctx.fillStyle = "#0d0f14";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#262c38";
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 25px sans-serif";
  ctx.fillText(`${guildName.toUpperCase()}  |  Tweet Atma Rehberi`, 36, 56);

  ctx.fillStyle = "#e7e9ea";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText("Tweet İçeriği", 36, 98);

  ctx.fillStyle = "#b8c0cc";
  ctx.font = "19px sans-serif";
  ctx.fillText("Maksimum 280 karakter içermelidir.", 36, 130);
  ctx.fillText("Emoji ve Hashtag kullanabilirsiniz.", 36, 160);

  ctx.strokeStyle = "#1d222b";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(36, 196);
  ctx.lineTo(width - 36, 196);
  ctx.stroke();

  ctx.fillStyle = "#71767b";
  ctx.font = "17px sans-serif";
  ctx.fillText("Aşağıdaki butona basarak tweet paylaşabilirsin.", 36, 228);

  ctx.fillStyle = "#1d9bf0";
  ctx.font = "bold 46px sans-serif";
  ctx.fillText("🕊", width - 108, 86);

  return canvas.toBuffer("image/png");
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

async function createTweetCard(author, content, likesCount = 0, commentsCount = 0) {
  const width = 820;
  const height = 270;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#060607";
  ctx.fillRect(0, 0, width, height);

  const avatarSize = 54;
  const avatarX = 48;
  const avatarY = 38;
  const contentX = 122;

  await drawCircularImage(
    ctx,
    author.displayAvatarURL({ extension: "png", size: 256 }),
    avatarX,
    avatarY,
    avatarSize,
    null
  );

  ctx.fillStyle = "#f3f4f6";
  ctx.font = "bold 23px sans-serif";
  ctx.fillText(author.globalName || author.username, contentX, 58);

  ctx.fillStyle = "#71767b";
  ctx.font = "19px sans-serif";
  ctx.fillText(`@${author.username}`, contentX, 85);

  ctx.fillStyle = "#4b5058";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("•••", width - 62, 52);

  ctx.fillStyle = "#e7e9ea";
  ctx.font = "bold 22px sans-serif";
  wrapText(ctx, content, contentX, 134, width - contentX - 48, 30, 2);

  const statsY = 228;

  ctx.strokeStyle = "#71767b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(contentX + 10, statsY - 7, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#71767b";
  ctx.font = "19px sans-serif";
  ctx.fillText(`${commentsCount}`, contentX + 30, statsY);

  const rtX = contentX + 215;
  ctx.strokeStyle = "#71767b";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rtX - 8, statsY - 11);
  ctx.lineTo(rtX + 8, statsY - 11);
  ctx.lineTo(rtX + 4, statsY - 15);
  ctx.moveTo(rtX + 8, statsY - 11);
  ctx.lineTo(rtX + 4, statsY - 7);
  ctx.moveTo(rtX + 8, statsY - 3);
  ctx.lineTo(rtX - 8, statsY - 3);
  ctx.lineTo(rtX - 4, statsY + 1);
  ctx.moveTo(rtX - 8, statsY - 3);
  ctx.lineTo(rtX - 4, statsY - 7);
  ctx.stroke();
  ctx.fillText("0", rtX + 18, statsY);

  const likeX = width - 92;
  ctx.strokeStyle = likesCount > 0 ? "#f91880" : "#71767b";
  ctx.fillStyle = likesCount > 0 ? "#f91880" : "transparent";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(likeX, statsY - 2);
  ctx.bezierCurveTo(likeX - 10, statsY - 14, likeX - 18, statsY - 3, likeX, statsY + 9);
  ctx.bezierCurveTo(likeX + 18, statsY - 3, likeX + 10, statsY - 14, likeX, statsY - 2);
  if (likesCount > 0) ctx.fill();
  ctx.stroke();

  ctx.fillStyle = likesCount > 0 ? "#f91880" : "#71767b";
  ctx.font = "19px sans-serif";
  ctx.fillText(`${likesCount}`, likeX + 18, statsY);

  return canvas.toBuffer("image/png");
}

function buildTweetButtons(tweetId, likesCount, commentsCount) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`tweet_like_${tweetId}`)
      .setLabel(`Beğen (${likesCount})`)
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`tweet_comment_${tweetId}`)
      .setLabel(`Yorum (${commentsCount})`)
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`tweet_view_${tweetId}`)
      .setLabel("Yorum Gör")
      .setStyle(ButtonStyle.Primary)
  );
}

async function publishTweet(channel, author, content) {
  const buf = await createTweetCard(author, content, 0, 0);
  const sent = await channel.send({
    files: [new AttachmentBuilder(buf, { name: "tweet.png" })]
  });

  tweetStore.set(sent.id, {
    author,
    content,
    likes: new Set(),
    comments: []
  });

  await sent.edit({
    components: [buildTweetButtons(sent.id, 0, 0)]
  });
}

async function createGeneralCard({
  badge,
  title,
  lines = [],
  accentColor = "#d45d8c",
  leftAvatar = null,
  rightAvatar = null,
  footer = "1632  •  Pink Kart",
  height = 310
}) {
  const width = 760;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  drawPinkFrame(ctx, width, height, accentColor);

  roundRect(ctx, 38, 34, 224, 34, 17);
  ctx.fillStyle = "#fbd6e6";
  ctx.fill();
  ctx.fillStyle = "#8f2d56";
  ctx.font = "bold 17px sans-serif";
  ctx.fillText(badge, 50, 57);

  const hasAvatars = Boolean(leftAvatar || rightAvatar);
  const textMaxWidth = hasAvatars ? 430 : 675;

  ctx.fillStyle = "#4a1c30";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(title.slice(0, 34), 40, 106);

  ctx.fillStyle = "#7c2d4e";
  ctx.font = "21px sans-serif";
  let currentY = 146;
  for (const line of lines) {
    wrapText(ctx, line, 40, currentY, textMaxWidth, 28, 2);
    currentY += 34;
  }

  if (leftAvatar && rightAvatar) {
    await drawCircularImage(ctx, leftAvatar, width - 226, 84, 108, accentColor);
    await drawCircularImage(ctx, rightAvatar, width - 132, 84, 108, "#e88ab0");
  } else if (leftAvatar) {
    await drawCircularImage(ctx, leftAvatar, width - 160, 84, 114, accentColor);
  }

  ctx.fillStyle = "#9b315d";
  ctx.font = "18px sans-serif";
  ctx.fillText(footer, 40, height - 32);

  return canvas.toBuffer("image/png");
}

client.once("ready", () => {
  console.log(`${client.user.tag} aktif!`);
  client.user.setActivity(".help");
});

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;

  if (
    message.channel.id === TWEET_CHANNEL_ID &&
    !message.content.startsWith(PREFIX) &&
    message.content.trim().length > 0
  ) {
    const text = message.content.trim().slice(0, 280);
    await message.delete().catch(() => {});
    return publishTweet(message.channel, message.author, text);
  }

  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(1).trim().split(/\s+/);
  const command = args.shift()?.toLowerCase();
  const mentions = [...message.mentions.users.values()];
  const target = message.mentions.members.first();

  // PROFILE
  if (command === "profile") {
    const member = target || message.member;
    const buf = await createProfileCard(member, message.guild);
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "profile-1632.png" })]
    });
  }

  // SHIP
  if (command === "ship") {
    let user1 = message.author;
    let user2 = mentions[0];

    if (mentions.length >= 2) {
      user1 = mentions[0];
      user2 = mentions[1];
    }

    if (!user2) {
      return message.reply("🩷 Kimi ship'lemek istiyorsun? En az birini etiketle!");
    }

    const score = getShipScore(user1.id, user2.id);
    const buf = await createShipCard(user1, user2, score);
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "ship-1632.png" })]
    });
  }

  // SLAP
  if (command === "slap") {
    if (!target) return message.reply("👋 Kime şaplak atmak istiyorsun? Etiketle!");
    const buf = await createGeneralCard({
      badge: "👋 1632 SLAP",
      title: `${message.author.username}  ⚡  ${target.user.username}`,
      lines: ["Sert bir şaplak indi!"],
      accentColor: "#d45d8c",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Pink Kart",
      height: 270
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "slap.png" })]
    });
  }

  // PAT
  if (command === "pat") {
    if (!target) return message.reply("🩷 Kimin başını okşamak istiyorsun? Etiketle!");
    const buf = await createGeneralCard({
      badge: "🩷 1632 PAT",
      title: `${message.author.username}  ✦  ${target.user.username}`,
      lines: ["Tatlıca başı okşandı!"],
      accentColor: "#d96b98",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Pink Kart",
      height: 270
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "pat.png" })]
    });
  }

  // CUDDLE
  if (command === "cuddle") {
    if (!target) return message.reply("🎀 Kiminle sokulmak istiyorsun? Etiketle!");
    const buf = await createGeneralCard({
      badge: "🎀 1632 CUDDLE",
      title: `${message.author.username}  ♡  ${target.user.username}`,
      lines: ["Sıcacık bir sokulma anı!"],
      accentColor: "#d45d8c",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Pink Kart",
      height: 270
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "cuddle.png" })]
    });
  }

  if (command === "tweetpanel") {
    const targetChannel =
      await client.channels.fetch(TWEET_CHANNEL_ID).catch(() => message.channel);
    const panelBuf = await createTweetPanelCard(message.guild.name);
    const panelRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("open_tweet_modal")
        .setLabel("Tweet At")
        .setStyle(ButtonStyle.Primary)
    );

    return targetChannel.send({
      files: [new AttachmentBuilder(panelBuf, { name: "tweet-panel.png" })],
      components: [panelRow]
    });
  }

  if (command === "help") {
    const buf = await createGeneralCard({
      badge: "🎀 1632 KOMUTLAR",
      title: "1632 Menü",
      lines: [
        ".kiss • .hug • .sex • .slap • .pat • .cuddle • .ship • .profile",
        ".tweet mesaj • .spo • .marry • .accept • .reject • .marriage • .divorce"
      ],
      accentColor: "#d45d8c",
      leftAvatar: client.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Pink 🎀",
      height: 290
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "help.png" })]
    });
  }

  if (command === "kiss") {
    if (!target) return message.reply("💋 Kimi öpmek istiyorsun? Etiketle!");
    const buf = await createGeneralCard({
      badge: "💋 1632 KISS",
      title: `${message.author.username}  ♥  ${target.user.username}`,
      lines: ["Tatlı bir öpücük gönderildi!"],
      accentColor: "#d45d8c",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Pink Kart",
      height: 270
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "kiss.png" })]
    });
  }

  if (command === "hug") {
    if (!target) return message.reply("🎀 Kime sarılmak istiyorsun? Etiketle!");
    const buf = await createGeneralCard({
      badge: "🎀 1632 HUG",
      title: `${message.author.username}  ✦  ${target.user.username}`,
      lines: ["Sıcacık bir sarılma!"],
      accentColor: "#d96b98",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Pink Kart",
      height: 270
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "hug.png" })]
    });
  }

  if (command === "sex") {
    if (!target) return message.reply("🩷 Kimi etiketlemek istiyorsun? Birini etiketle!");
    if (target.id === message.author.id) {
      return message.reply("😅 Kendini etiketleyemezsin!");
    }
    const buf = await createGeneralCard({
      badge: "🩷 1632 +18",
      title: `${message.author.username}  ♡  ${target.user.username}`,
      lines: ["Tatlı bir an yaşandı!"],
      accentColor: "#c84b7e",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Pink Kart",
      height: 270
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "sex.png" })]
    });
  }

  if (command === "tweet") {
    const content = args.join(" ").slice(0, 280);
    if (!content) return message.reply("❌ Tweet mesajını yazmalısın!");

    const targetChannel =
      await client.channels.fetch(TWEET_CHANNEL_ID).catch(() => message.channel);

    await publishTweet(targetChannel, message.author, content);
  }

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
        "Teklifi kabul ediyor musun? 🎀"
      ],
      accentColor: "#d45d8c",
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
      lines: ["Tebrikler! Artık evlisiniz! 🎀"],
      accentColor: "#d45d8c",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: partnerUser.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 270
    });

    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "married.png" })]
    });
  }

  if (command === "reject") {
    if (!pending.has(message.author.id)) {
      return message.reply("❌ Bekleyen bir teklifin yok!");
    }

    pending.delete(message.author.id);
    const buf = await createGeneralCard({
      badge: "🎀 1632 RED",
      title: "Teklif Reddedildi",
      lines: [`${message.author.username} evlilik teklifini reddetti.`],
      accentColor: "#d96b98",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 260
    });

    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "reject.png" })]
    });
  }

  if (command === "marriage") {
    const data = marriages.get(message.author.id);
    if (!data) return message.reply("🎀 Henüz evli değilsin!");

    const partner = await client.users.fetch(data.partner);
    const buf = await createGeneralCard({
      badge: "🎀 1632 EVLİLİK",
      title: `${message.author.username}  ♡  ${partner.username}`,
      lines: [`Evlilik Tarihi: ${new Date(data.date).toLocaleDateString("tr-TR")}`],
      accentColor: "#d45d8c",
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: partner.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Kartı",
      height: 270
    });

    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "marriage.png" })]
    });
  }

  if (command === "divorce") {
    const data = marriages.get(message.author.id);
    if (!data) return message.reply("🎀 Zaten evli değilsin!");

    const partner = await client.users.fetch(data.partner);
    marriages.delete(message.author.id);
    marriages.delete(data.partner);

    const buf = await createGeneralCard({
      badge: "🎀 1632 BOŞANMA",
      title: `${message.author.username}  ♡  ${partner.username}`,
      lines: ["Yollar ayrıldı, ikiniz için de en güzeli olsun."],
      accentColor: "#d96b98",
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

client.on("interactionCreate", async (interaction) => {
  if (interaction.isModalSubmit()) {
    if (interaction.customId === "new_tweet_modal") {
      const tweetText = interaction.fields.getTextInputValue("new_tweet_input").trim();
      if (!tweetText) {
        return interaction.reply({ content: "Boş tweet paylaşılamaz.", ephemeral: true });
      }

      const targetChannel =
        await client.channels.fetch(TWEET_CHANNEL_ID).catch(() => interaction.channel);

      await publishTweet(targetChannel, interaction.user, tweetText);
      return interaction.reply({
        content: "✅ Tweetin paylaşıldı!",
        ephemeral: true
      });
    }

    if (interaction.customId.startsWith("tweet_comment_modal_")) {
      const tweetId = interaction.customId.replace("tweet_comment_modal_", "");
      const tweet = tweetStore.get(tweetId);
      if (!tweet) {
        return interaction.reply({ content: "Bu tweet bulunamadı.", ephemeral: true });
      }

      const commentText = interaction.fields.getTextInputValue("comment_input").trim();
      if (!commentText) {
        return interaction.reply({ content: "Boş yorum gönderilemez.", ephemeral: true });
      }

      tweet.comments.push({
        user: interaction.user.username,
        text: commentText
      });

      const updatedBuf = await createTweetCard(
        tweet.author,
        tweet.content,
        tweet.likes.size,
        tweet.comments.length
      );

      await interaction.message.edit({
        files: [new AttachmentBuilder(updatedBuf, { name: "tweet.png" })],
        components: [buildTweetButtons(tweetId, tweet.likes.size, tweet.comments.length)]
      });

      return interaction.reply({
        content: "💬 Yorumun eklendi!",
        ephemeral: true
      });
    }
    return;
  }

  if (!interaction.isButton()) return;

  if (interaction.customId === "open_tweet_modal") {
    const modal = new ModalBuilder()
      .setCustomId("new_tweet_modal")
      .setTitle("Tweet Paylaş");

    const input = new TextInputBuilder()
      .setCustomId("new_tweet_input")
      .setLabel("Tweet İçeriği (Max 280 karakter)")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(280);

    modal.addComponents(new ActionRowBuilder().addComponents(input));
    return interaction.showModal(modal);
  }

  if (interaction.customId.startsWith("tweet_like_")) {
    const tweetId = interaction.customId.replace("tweet_like_", "");
    const tweet = tweetStore.get(tweetId);

    if (!tweet) {
      return interaction.reply({
        content: "Bu tweetin bilgisi bulunamadı.",
        ephemeral: true
      });
    }

    if (tweet.likes.has(interaction.user.id)) {
      tweet.likes.delete(interaction.user.id);
    } else {
      tweet.likes.add(interaction.user.id);
    }

    const updatedBuf = await createTweetCard(
      tweet.author,
      tweet.content,
      tweet.likes.size,
      tweet.comments.length
    );

    return interaction.update({
      files: [new AttachmentBuilder(updatedBuf, { name: "tweet.png" })],
      components: [buildTweetButtons(tweetId, tweet.likes.size, tweet.comments.length)]
    });
  }

  if (interaction.customId.startsWith("tweet_comment_")) {
    const tweetId = interaction.customId.replace("tweet_comment_", "");
    const tweet = tweetStore.get(tweetId);
    if (!tweet) {
      return interaction.reply({ content: "Bu tweet bulunamadı.", ephemeral: true });
    }

    const modal = new ModalBuilder()
      .setCustomId(`tweet_comment_modal_${tweetId}`)
      .setTitle("Yorum Yaz");

    const input = new TextInputBuilder()
      .setCustomId("comment_input")
      .setLabel("Yorumun")
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMaxLength(180);

    modal.addComponents(new ActionRowBuilder().addComponents(input));
    return interaction.showModal(modal);
  }

  if (interaction.customId.startsWith("tweet_view_")) {
    const tweetId = interaction.customId.replace("tweet_view_", "");
    const tweet = tweetStore.get(tweetId);
    if (!tweet) {
      return interaction.reply({ content: "Bu tweet bulunamadı.", ephemeral: true });
    }

    if (!tweet.comments.length) {
      return interaction.reply({
        content: "Henüz bu tweete yorum yapılmamış.",
        ephemeral: true
      });
    }

    const list = tweet.comments
      .slice(-10)
      .map((c, i) => `${i + 1}. **${c.user}**: ${c.text}`)
      .join("\n");

    return interaction.reply({
      content: `💬 **Yorumlar (${tweet.comments.length}):**\n${list}`,
      ephemeral: true
    });
  }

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
      lines: ["Teklif kabul edildi! Artık evlisiniz! 🎀"],
      accentColor: "#d45d8c",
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
      badge: "🎀 1632 RED",
      title: "Evlilik Teklifi Reddedildi",
      lines: [`${targetUser.username} teklifi reddetti.`],
      accentColor: "#d96b98",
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

client.login(process.env.DISCORD_TOKEN);
