const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  AttachmentBuilder,
  PermissionsBitField
} = require("discord.js");
const {
  joinVoiceChannel,
  getVoiceConnection,
  VoiceConnectionStatus,
  entersState
} = require("@discordjs/voice");
const { createCanvas, loadImage } = require("@napi-rs/canvas");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates
  ]
});

const PREFIX = ".";
const TWEET_CHANNEL_ID = "1580240655001587923";
const CONFESSION_CHANNEL_ID = "1580971790145032223";
const TARGET_VOICE_CHANNEL_ID = "1577673252040478851";

const PAT_BG_URL =
  "https://image.pollinations.ai/prompt/cute%20minimal%20pixel%20art%20white%20cat%20with%20small%20pink%20heart%20on%20pure%20white%20background%20clean%202d?width=760&height=300&nologo=true";
const RIBBON_BG_URL =
  "https://image.pollinations.ai/prompt/soft%20pastel%20pink%20background%20with%20four%20cute%20pixel%20art%20pink%20ribbons%20in%20each%20corner%20clean%202d?width=760&height=310&nologo=true";

const marriages = new Map();
const pending = new Map();
const tweetStore = new Map();
const confessionStore = new Map();
let confessionCounter = 0;
const desiredVoiceChannels = new Map();
const reconnectTimers = new Map();

function parseDurationToMs(input) {
  if (!input) return null;
  const match = String(input).trim().match(/^(\d+)\s*(s|sn|m|d|h|sa|g|w)$/i);
  if (!match) return null;
  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  if (value <= 0) return null;

  if (unit === "s" || unit === "sn") return value * 1000;
  if (unit === "m") return value * 60 * 1000;
  if (unit === "h" || unit === "sa") return value * 60 * 60 * 1000;
  if (unit === "d" || unit === "g") return value * 24 * 60 * 60 * 1000;
  if (unit === "w") return value * 7 * 24 * 60 * 60 * 1000;
  return null;
}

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

function wrapCenteredLines(ctx, text, maxWidth, maxLines = 4) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    } else {
      current = test;
    }
  }

  if (lines.length < maxLines && current) {
    lines.push(current);
  }

  if (lines.length === maxLines && words.length > 0) {
    const joined = lines.join(" ");
    if (joined.length < text.trim().length) {
      lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, lines[maxLines - 1].length - 3))}...`;
    }
  }

  return lines;
}

async function drawCircularImage(ctx, url, x, y, size, borderColor = null, borderWidth = 2.5) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  try {
    const img = await loadImage(url);
    ctx.drawImage(img, x, y, size, size);
  } catch {
    ctx.fillStyle = "#1c1f24";
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();

  if (borderColor) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
    ctx.lineWidth = borderWidth;
    ctx.strokeStyle = borderColor;
    ctx.stroke();
    ctx.restore();
  }
}

async function drawRoundedImage(ctx, url, x, y, w, h, radius, borderColor = null, borderWidth = 2) {
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();
  try {
    const img = await loadImage(url);
    ctx.drawImage(img, x, y, w, h);
  } catch {
    ctx.fillStyle = "#1b1622";
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  if (borderColor) {
    ctx.save();
    roundRect(ctx, x, y, w, h, radius);
    ctx.lineWidth = borderWidth;
    ctx.strokeStyle = borderColor;
    ctx.stroke();
    ctx.restore();
  }
}

async function drawRibbonBackground(ctx, width, height, overlayAlpha = 0.72) {
  try {
    const bgImg = await loadImage(RIBBON_BG_URL);
    ctx.drawImage(bgImg, 0, 0, width, height);
  } catch {
    ctx.fillStyle = "#f9d8e5";
    ctx.fillRect(0, 0, width, height);
  }

  roundRect(ctx, 22, 22, width - 44, height - 44, 22);
  ctx.fillStyle = `rgba(255, 245, 250, ${overlayAlpha})`;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(214, 93, 140, 0.55)";
  ctx.stroke();
}

async function drawPatBackground(ctx, width, height) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  try {
    const patImg = await loadImage(PAT_BG_URL);
    ctx.drawImage(patImg, 0, 0, width, height);
  } catch {
    ctx.fillStyle = "#f8b4cb";
    ctx.beginPath();
    ctx.arc(width * 0.52, 68, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  roundRect(ctx, 16, 16, width - 32, height - 32, 22);
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(244, 143, 177, 0.45)";
  ctx.stroke();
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
  if (score >= 85) return "Ruh ikizi gibi duruyorlar!";
  if (score >= 60) return "Tatlı bir uyum yakalandı!";
  if (score >= 35) return "Fena değil, zamanla ısınırlar.";
  return "Biraz zorlama bir ship oldu gibi...";
}

async function createPatCard(author, targetUser) {
  const width = 760;
  const height = 300;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  await drawPatBackground(ctx, width, height);

  await drawCircularImage(
    ctx,
    author.displayAvatarURL({ extension: "png", size: 256 }),
    44,
    46,
    96,
    "#f48fb1",
    3
  );

  if (targetUser) {
    await drawCircularImage(
      ctx,
      targetUser.displayAvatarURL({ extension: "png", size: 256 }),
      width - 140,
      46,
      96,
      "#f48fb1",
      3
    );
  }

  ctx.fillStyle = "#3a1c2a";
  ctx.font = "bold 27px sans-serif";
  const label = targetUser
    ? `${author.username}  •  ${targetUser.username}`
    : `${author.username}`;
  ctx.fillText(label.slice(0, 32), 162, 82);

  ctx.fillStyle = "#7a2c4d";
  ctx.font = "bold 22px sans-serif";
  const actionLine = targetUser
    ? `${author.username}, ${targetUser.username} patladı!`
    : `${author.username} patladı!`;
  ctx.fillText(actionLine.slice(0, 44), 162, 118);

  ctx.fillStyle = "#8c4a66";
  ctx.font = "16px sans-serif";
  ctx.fillText("1632", 34, height - 24);

  return canvas.toBuffer("image/png");
}

async function createShipCard(user1, user2, score) {
  const width = 760;
  const height = 310;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  await drawRibbonBackground(ctx, width, height, 0.78);

  await drawCircularImage(
    ctx,
    user1.displayAvatarURL({ extension: "png", size: 256 }),
    56,
    78,
    102,
    "#d45d8c",
    3
  );

  await drawCircularImage(
    ctx,
    user2.displayAvatarURL({ extension: "png", size: 256 }),
    width - 158,
    78,
    102,
    "#d45d8c",
    3
  );

  ctx.fillStyle = "#4a1c30";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText(user1.username.slice(0, 14), 48, 208);
  ctx.fillText(user2.username.slice(0, 14), width - 172, 208);

  const centerX = width / 2;
  ctx.fillStyle = "#c83e75";
  ctx.font = "bold 46px sans-serif";
  const pctText = `%${score}`;
  const pctW = ctx.measureText(pctText).width;
  ctx.fillText(pctText, centerX - pctW / 2, 124);

  const barW = 240;
  const barH = 14;
  const barX = centerX - barW / 2;
  const barY = 144;

  roundRect(ctx, barX, barY, barW, barH, 7);
  ctx.fillStyle = "rgba(212, 93, 140, 0.22)";
  ctx.fill();

  roundRect(ctx, barX, barY, Math.max(14, (barW * score) / 100), barH, 7);
  ctx.fillStyle = "#d95b8e";
  ctx.fill();

  ctx.fillStyle = "#7c2d4e";
  ctx.font = "19px sans-serif";
  const comment = getShipComment(score);
  const cmtW = ctx.measureText(comment).width;
  ctx.fillText(comment, centerX - cmtW / 2, 190);

  ctx.fillStyle = "#9b315d";
  ctx.font = "17px sans-serif";
  ctx.fillText("1632", 38, height - 32);

  return canvas.toBuffer("image/png");
}

async function createProfileCard(member, guild) {
  const width = 760;
  const height = 310;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  await drawRibbonBackground(ctx, width, height, 0.82);

  await drawCircularImage(
    ctx,
    member.user.displayAvatarURL({ extension: "png", size: 256 }),
    44,
    72,
    118,
    "#d45d8c",
    3
  );

  const displayName = member.displayName || member.user.globalName || member.user.username;
  ctx.fillStyle = "#4a1c30";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(displayName.slice(0, 24), 184, 102);

  ctx.fillStyle = "#9b315d";
  ctx.font = "20px sans-serif";
  ctx.fillText(`@${member.user.username}`, 184, 132);

  const marriageData = marriages.get(member.user.id);
  let marriageText = "Evlilik: Bekar";
  if (marriageData) {
    const partnerUser = await client.users.fetch(marriageData.partner).catch(() => null);
    const partnerName = partnerUser ? partnerUser.username : "Bilinmiyor";
    marriageText = `Evlilik: ${partnerName} ile evli`;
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
  ctx.fillText(marriageText.slice(0, 42), 184, 170);
  ctx.fillText(`Tweet: ${userTweets}  •  Beğeni: ${totalLikes}`, 184, 202);

  const joinedDate = member.joinedAt
    ? member.joinedAt.toLocaleDateString("tr-TR")
    : "Bilinmiyor";
  ctx.fillStyle = "#8f2d56";
  ctx.font = "18px sans-serif";
  ctx.fillText(`Katılım: ${joinedDate}`, 184, 234);

  ctx.fillStyle = "#9b315d";
  ctx.font = "17px sans-serif";
  ctx.fillText(`1632  •  ${guild.name}`, 38, height - 32);

  return canvas.toBuffer("image/png");
}

async function createGeneralCard({
  title,
  lines = [],
  leftAvatar = null,
  rightAvatar = null,
  footer = "1632",
  height = 310
}) {
  const width = 760;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  await drawRibbonBackground(ctx, width, height, 0.8);

  const hasAvatars = Boolean(leftAvatar || rightAvatar);
  const textMaxWidth = hasAvatars ? 420 : 655;

  ctx.fillStyle = "#4a1c30";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(title.slice(0, 32), 42, 92);

  ctx.fillStyle = "#7c2d4e";
  ctx.font = "22px sans-serif";
  let currentY = 136;
  for (const line of lines) {
    wrapText(ctx, line, 42, currentY, textMaxWidth, 30, 2);
    currentY += 36;
  }

  if (leftAvatar && rightAvatar) {
    await drawCircularImage(ctx, leftAvatar, width - 224, 76, 102, "#d45d8c", 2.5);
    await drawCircularImage(ctx, rightAvatar, width - 134, 76, 102, "#d45d8c", 2.5);
  } else if (leftAvatar) {
    await drawCircularImage(ctx, leftAvatar, width - 156, 76, 108, "#d45d8c", 2.5);
  }

  ctx.fillStyle = "#9b315d";
  ctx.font = "17px sans-serif";
  ctx.fillText(footer, 38, height - 32);

  return canvas.toBuffer("image/png");
}

async function createSpotifyCard(member, activity) {
  const width = 920;
  const height = 400;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const RED = "#ef4444";
  const RED_SOFT = "rgba(239, 68, 68, 0.24)";

  roundRect(ctx, 10, 10, width - 20, height - 20, 28);
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#14161a");
  bgGrad.addColorStop(0.55, "#0d0f12");
  bgGrad.addColorStop(1, "#08090b");
  ctx.fillStyle = bgGrad;
  ctx.fill();

  roundRect(ctx, 10, 10, width - 20, height - 20, 28);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(224, 242, 254, 0.45)";
  ctx.stroke();

  roundRect(ctx, 15, 15, width - 30, height - 30, 24);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
  ctx.stroke();

  ctx.save();
  ctx.strokeStyle = "rgba(219, 238, 255, 0.35)";
  ctx.lineWidth = 1.2;
  for (let i = 40; i < width - 40; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 10);
    ctx.lineTo(i - 6, 17);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, height - 10);
    ctx.lineTo(i + 6, height - 17);
    ctx.stroke();
  }
  ctx.restore();

  const coverUrl =
    activity.assets?.largeImageURL({ extension: "png", size: 512 }) ||
    member.user.displayAvatarURL({ extension: "png", size: 512 });

  const coverX = 24;
  const coverY = 24;
  const coverSize = height - 48;

  ctx.save();
  roundRect(ctx, coverX, coverY, coverSize, coverSize, 22);
  ctx.clip();
  try {
    const cImg = await loadImage(coverUrl);
    ctx.drawImage(cImg, coverX, coverY, coverSize, coverSize);
  } catch {
    ctx.fillStyle = "#1f232b";
    ctx.fillRect(coverX, coverY, coverSize, coverSize);
  }
  ctx.restore();

  const discCx = coverX + coverSize + 36;
  const discCy = height / 2 + 6;
  const discR = 68;

  ctx.save();
  ctx.beginPath();
  ctx.arc(discCx, discCy, discR, 0, Math.PI * 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = RED;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(discCx, discCy, discR - 5, 0, Math.PI * 2);
  ctx.fillStyle = "#0e1013";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(discCx, discCy, 44, 0, Math.PI * 2);
  ctx.clip();
  try {
    const dImg = await loadImage(coverUrl);
    ctx.drawImage(dImg, discCx - 44, discCy - 44, 88, 88);
  } catch {
    ctx.fillStyle = "#262930";
    ctx.fillRect(discCx - 44, discCy - 44, 88, 88);
  }
  ctx.restore();

  const infoX = discCx + 84;
  const infoRight = width - 44;

  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(infoX + 9, 54, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#e5e7eb";
  ctx.font = "bold 19px sans-serif";
  ctx.fillText("ŞU AN ÇALIYOR", infoX + 28, 61);

  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(infoRight - 48 + i * 15, 54, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = RED;
  ctx.font = "bold 21px sans-serif";
  ctx.fillText(`${member.user.username} dinliyor`, infoX, 108);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 40px sans-serif";
  ctx.fillText((activity.details || "Bilinmiyor").slice(0, 22), infoX, 156);

  ctx.fillStyle = "#b5bcc7";
  ctx.font = "25px sans-serif";
  ctx.fillText((activity.state || "Bilinmiyor").slice(0, 26), infoX, 194);

  const start = activity.timestamps?.start ? new Date(activity.timestamps.start).getTime() : Date.now();
  const end = activity.timestamps?.end ? new Date(activity.timestamps.end).getTime() : start + 180000;
  const now = Date.now();
  const duration = Math.max(1000, end - start);
  const elapsed = Math.min(Math.max(0, now - start), duration);
  const progress = elapsed / duration;

  const barX = infoX;
  const barY = 252;
  const barW = infoRight - infoX;
  const barH = 5;

  roundRect(ctx, barX, barY, barW, barH, 2.5);
  ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
  ctx.fill();

  const knobX = barX + Math.max(5, Math.min(barW, barW * progress));
  roundRect(ctx, barX, barY, Math.max(5, knobX - barX), barH, 2.5);
  ctx.fillStyle = RED;
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(knobX, barY + barH / 2, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#c7cdd6";
  ctx.font = "17px sans-serif";
  ctx.fillText(formatTime(elapsed), barX, 282);
  ctx.fillText(formatTime(duration), infoRight - 38, 282);

  const ctrlY = 326;
  const ctrlCenter = barX + barW / 2;

  ctx.strokeStyle = "#b5bcc7";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ctrlCenter - 114, ctrlY - 6);
  ctx.lineTo(ctrlCenter - 104, ctrlY - 6);
  ctx.lineTo(ctrlCenter - 91, ctrlY + 6);
  ctx.lineTo(ctrlCenter - 82, ctrlY + 6);
  ctx.moveTo(ctrlCenter - 114, ctrlY + 6);
  ctx.lineTo(ctrlCenter - 104, ctrlY + 6);
  ctx.lineTo(ctrlCenter - 91, ctrlY - 6);
  ctx.lineTo(ctrlCenter - 82, ctrlY - 6);
  ctx.stroke();

  ctx.fillStyle = "#e5e7eb";
  ctx.beginPath();
  ctx.moveTo(ctrlCenter - 44, ctrlY);
  ctx.lineTo(ctrlCenter - 31, ctrlY - 8);
  ctx.lineTo(ctrlCenter - 31, ctrlY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(ctrlCenter - 49, ctrlY - 8, 2.5, 16);

  ctx.fillStyle = RED_SOFT;
  ctx.beginPath();
  ctx.arc(ctrlCenter + 6, ctrlY, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(ctrlCenter + 6, ctrlY, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(ctrlCenter + 1, ctrlY - 9);
  ctx.lineTo(ctrlCenter + 15, ctrlY);
  ctx.lineTo(ctrlCenter + 1, ctrlY + 9);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#e5e7eb";
  ctx.beginPath();
  ctx.moveTo(ctrlCenter + 55, ctrlY);
  ctx.lineTo(ctrlCenter + 42, ctrlY - 8);
  ctx.lineTo(ctrlCenter + 42, ctrlY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(ctrlCenter + 58, ctrlY - 8, 2.5, 16);

  roundRect(ctx, ctrlCenter + 90, ctrlY - 7, 26, 14, 7);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2;
  ctx.stroke();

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

async function createConfessionPanelCard() {
  const width = 820;
  const height = 390;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#08080a";
  ctx.fillRect(0, 0, width, height);

  roundRect(ctx, 18, 18, width - 36, height - 36, 26);
  ctx.fillStyle = "#111215";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#2b2d33";
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 36px sans-serif";
  ctx.fillText("♡ İtiraf Et!", 52, 86);

  ctx.fillStyle = "#e6e8ed";
  ctx.font = "bold 25px sans-serif";
  ctx.fillText("› İtirafını paylaşmak için aşağıdaki butonları", 52, 146);
  ctx.fillText("kullanabilirsin!", 82, 180);

  ctx.fillStyle = "#d4d7de";
  ctx.font = "22px sans-serif";
  ctx.fillText("• Açık itiraf'ta gönderdiğin itirafın herkes tarafından", 64, 246);
  ctx.fillText("senin tarafından yazıldığını görebilir, Anonim itiraf'ta", 88, 280);
  ctx.fillText("ise yazdığın itiraf tamamen gizli kalır.", 88, 314);

  return canvas.toBuffer("image/png");
}

async function createConfessionCard(author, content, isAnonymous, confessionNo) {
  const width = 820;
  const height = 430;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#050507";
  ctx.fillRect(0, 0, width, height);

  const cardX = 24;
  const cardY = 24;
  const cardW = width - 48;
  const cardH = height - 48;

  const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  cardGrad.addColorStop(0, "#140f1c");
  cardGrad.addColorStop(0.5, "#191322");
  cardGrad.addColorStop(1, "#0d0a12");

  roundRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#312442";
  ctx.stroke();

  const headerY = cardY + 26;
  const avSize = 62;
  const leftAvX = cardX + 34;

  if (isAnonymous) {
    ctx.save();
    roundRect(ctx, leftAvX, headerY, avSize, avSize, 14);
    ctx.fillStyle = "#221930";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#563f75";
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#f3e8ff";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("?", leftAvX + 22, headerY + 41);

    ctx.fillStyle = "#f5f3ff";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(`ANONİM #${confessionNo}`, leftAvX + avSize + 18, headerY + 39);
  } else {
    await drawRoundedImage(
      ctx,
      author.displayAvatarURL({ extension: "png", size: 256 }),
      leftAvX,
      headerY,
      avSize,
      avSize,
      14,
      "#6b4e8c",
      2
    );

    const nameText = (author.globalName || author.username || "ÜYE").toUpperCase();
    ctx.fillStyle = "#f5f3ff";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(nameText.slice(0, 22), leftAvX + avSize + 18, headerY + 39);
  }

  const badgeText = isAnonymous ? "ANONİM" : "AÇIK İTİRAF";
  ctx.fillStyle = "#e9e5f2";
  ctx.font = "bold 24px sans-serif";
  const badgeW = ctx.measureText(badgeText).width;
  const rightAvX = cardX + cardW - 34 - avSize;
  ctx.fillText(badgeText, rightAvX - badgeW - 18, headerY + 40);

  await drawRoundedImage(
    ctx,
    client.user.displayAvatarURL({ extension: "png", size: 256 }),
    rightAvX,
    headerY,
    avSize,
    avSize,
    14,
    "#4b3763",
    2
  );

  const boxX = cardX + 34;
  const boxY = headerY + avSize + 24;
  const boxW = cardW - 68;
  const boxH = cardY + cardH - boxY - 28;

  roundRect(ctx, boxX, boxY, boxW, boxH, 18);
  ctx.fillStyle = "#0e0d12";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#262230";
  ctx.stroke();

  ctx.fillStyle = "#f4f4f6";
  ctx.font = "bold 27px sans-serif";
  ctx.textAlign = "center";
  const lines = wrapCenteredLines(ctx, content, boxW - 56, 4);
  const lineHeight = 36;
  const totalTextH = lines.length * lineHeight;
  let textY = boxY + boxH / 2 - totalTextH / 2 + 24;

  for (const line of lines) {
    ctx.fillText(line, boxX + boxW / 2, textY);
    textY += lineHeight;
  }
  ctx.textAlign = "start";

  return canvas.toBuffer("image/png");
}

function buildConfessionButtons(confessionId, likesCount) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`confession_like_${confessionId}`)
      .setLabel(`Beğen (${likesCount})`)
      .setStyle(ButtonStyle.Secondary)
  );
}

async function publishConfession(channel, author, content, isAnonymous) {
  confessionCounter += 1;
  const number = confessionCounter;
  const buf = await createConfessionCard(author, content, isAnonymous, number);
  const sent = await channel.send({
    files: [new AttachmentBuilder(buf, { name: "confession.png" })]
  });

  confessionStore.set(sent.id, {
    author,
    content,
    isAnonymous,
    number,
    likes: new Set()
  });

  await sent.edit({
    components: [buildConfessionButtons(sent.id, 0)]
  });
}

async function resolveVoiceChannel(guildId, fallbackChannel = null) {
  if (fallbackChannel && fallbackChannel.isVoiceBased?.()) {
    return fallbackChannel;
  }

  const saved = desiredVoiceChannels.get(guildId);
  if (saved?.channelId) {
    const ch = await client.channels.fetch(saved.channelId).catch(() => null);
    if (ch && ch.isVoiceBased()) return ch;
  }

  if (TARGET_VOICE_CHANNEL_ID) {
    const ch = await client.channels.fetch(TARGET_VOICE_CHANNEL_ID).catch(() => null);
    if (ch && ch.isVoiceBased() && ch.guild.id === guildId) {
      return ch;
    }
  }

  return null;
}

function scheduleReconnect(guildId, fallbackChannel = null) {
  if (!desiredVoiceChannels.has(guildId)) return;
  if (reconnectTimers.has(guildId)) return;

  const timer = setTimeout(async () => {
    reconnectTimers.delete(guildId);
    const targetChannel = await resolveVoiceChannel(guildId, fallbackChannel);
    if (!targetChannel) return;
    try {
      await connectToVoiceChannel(targetChannel);
    } catch {
      scheduleReconnect(guildId, targetChannel);
    }
  }, 3_000);

  reconnectTimers.set(guildId, timer);
}

async function connectToVoiceChannel(voiceChannel) {
  if (!voiceChannel || !voiceChannel.guild) return null;

  const guildId = voiceChannel.guild.id;
  desiredVoiceChannels.set(guildId, { channelId: voiceChannel.id, channel: voiceChannel });

  if (reconnectTimers.has(guildId)) {
    clearTimeout(reconnectTimers.get(guildId));
    reconnectTimers.delete(guildId);
  }

  const existing = getVoiceConnection(guildId);
  if (existing && existing.joinConfig.channelId === voiceChannel.id) {
    if (existing.state.status === VoiceConnectionStatus.Ready) {
      return existing;
    }
    try {
      existing.destroy();
    } catch {}
  } else if (existing) {
    try {
      existing.destroy();
    } catch {}
  }

  const connection = joinVoiceChannel({
    channelId: voiceChannel.id,
    guildId,
    adapterCreator: voiceChannel.guild.voiceAdapterCreator,
    selfDeaf: true,
    selfMute: false
  });

  connection.on(VoiceConnectionStatus.Disconnected, async () => {
    try {
      await Promise.race([
        entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
        entersState(connection, VoiceConnectionStatus.Connecting, 5_000)
      ]);
    } catch {
      try {
        connection.destroy();
      } catch {}
      scheduleReconnect(guildId, voiceChannel);
    }
  });

  connection.on(VoiceConnectionStatus.Destroyed, () => {
    scheduleReconnect(guildId, voiceChannel);
  });

  await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
  return connection;
}

client.once("ready", async () => {
  console.log(`${client.user.tag} aktif!`);
  client.user.setActivity(".help");

  if (TARGET_VOICE_CHANNEL_ID) {
    const channel = await client.channels.fetch(TARGET_VOICE_CHANNEL_ID).catch(() => null);
    if (channel && channel.isVoiceBased()) {
      desiredVoiceChannels.set(channel.guild.id, { channelId: channel.id, channel });
      connectToVoiceChannel(channel).catch(() => {
        scheduleReconnect(channel.guild.id, channel);
      });
    }
  }
});

client.on("voiceStateUpdate", (oldState, newState) => {
  const guildId = newState.guild?.id || oldState.guild?.id;
  if (!guildId || !client.user) return;
  if (oldState.member?.id !== client.user.id && newState.member?.id !== client.user.id) return;

  const target = desiredVoiceChannels.get(guildId);
  if (!target) return;

  if (!newState.channelId || newState.channelId !== target.channelId) {
    scheduleReconnect(guildId, target.channel);
  }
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

  // NUKE: .nuke
  if (command === "nuke") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
      return message.reply("Bu komutu kullanmak için **Mesajları Yönet** yetkin yok.");
    }

    try {
      let deletedCount = 0;
      let hasOlderMessages = false;

      while (true) {
        const fetched = await message.channel.messages.fetch({ limit: 100 });
        if (!fetched.size) break;

        const twoWeeksAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
        const bulkable = fetched.filter(m => m.createdTimestamp > twoWeeksAgo);
        const older = fetched.filter(m => m.createdTimestamp <= twoWeeksAgo);

        if (bulkable.size > 0) {
          const deleted = await message.channel.bulkDelete(bulkable, true);
          deletedCount += deleted.size;
        }

        if (older.size > 0) {
          for (const [, oldMsg] of older) {
            const ok = await oldMsg.delete().then(() => true).catch(() => false);
            if (ok) {
              deletedCount++;
            } else {
              hasOlderMessages = true;
            }
          }
        }

        if (bulkable.size < 2 && hasOlderMessages) break;
        if (fetched.size < 100) break;
      }

      if (hasOlderMessages && message.channel.clone) {
        const cloned = await message.channel.clone({
          reason: `Nuke komutu (${message.author.tag})`
        });
        await message.channel.delete().catch(() => {});
        const infoMsg = await cloned.send(`Sohbet tamamen temizlendi. (${message.author.username})`);
        setTimeout(() => infoMsg.delete().catch(() => {}), 5000);
        return;
      }

      const doneMsg = await message.channel.send(
        `Sohbet temizlendi. (**${deletedCount}** mesaj silindi)`
      );
      setTimeout(() => doneMsg.delete().catch(() => {}), 5000);
      return;
    } catch (err) {
      console.error("Nuke error:", err);
      return message.reply("Sohbet temizlenirken bir hata oluştu.");
    }
  }

  // İTİRAF PANELİ: .itirafpanel
  if (command === "itirafpanel") {
    const targetChannel = CONFESSION_CHANNEL_ID
      ? await client.channels.fetch(CONFESSION_CHANNEL_ID).catch(() => message.channel)
      : message.channel;

    const panelBuf = await createConfessionPanelCard();
    const panelRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("open_public_confession_modal")
        .setLabel("Açık İtiraf")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("open_anon_confession_modal")
        .setLabel("Anonim İtiraf")
        .setStyle(ButtonStyle.Secondary)
    );

    return targetChannel.send({
      files: [new AttachmentBuilder(panelBuf, { name: "itiraf-panel.png" })],
      components: [panelRow]
    });
  }

  // BAN: .ban @kullanıcı [sebep]
  if (command === "ban") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
      return message.reply("Bu komutu kullanmak için **Üyeleri Yasakla** yetkin yok.");
    }
    if (!target) {
      return message.reply("Yasaklamak istediğin kişiyi etiketle. Örnek: `.ban @kişi sebep`");
    }
    if (target.id === message.author.id) {
      return message.reply("Kendini yasaklayamazsın.");
    }
    if (target.id === client.user.id) {
      return message.reply("Kendimi yasaklayamam.");
    }
    if (!target.bannable) {
      return message.reply("Bu kullanıcıyı yasaklayamıyorum. Rol sırasını veya yetkilerimi kontrol et.");
    }

    const reason = args.slice(1).join(" ") || "Sebep belirtilmedi";
    try {
      await target.ban({ reason });
      const buf = await createGeneralCard({
        title: "Kullanıcı Yasaklandı",
        lines: [`${target.user.username} yasaklandı.`, `Sebep: ${reason}`],
        leftAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
        footer: `Yetkili: ${message.author.username} • 1632`,
        height: 290
      });
      return message.reply({
        files: [new AttachmentBuilder(buf, { name: "ban.png" })]
      });
    } catch (err) {
      console.error("Ban error:", err);
      return message.reply("Yasaklama işlemi sırasında bir hata oluştu.");
    }
  }

  // KICK: .kick @kullanıcı [sebep]
  if (command === "kick") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.KickMembers)) {
      return message.reply("Bu komutu kullanmak için **Üyeleri At** yetkin yok.");
    }
    if (!target) {
      return message.reply("Atmak istediğin kişiyi etiketle. Örnek: `.kick @kişi sebep`");
    }
    if (target.id === message.author.id) {
      return message.reply("Kendini sunucudan atamazsın.");
    }
    if (target.id === client.user.id) {
      return message.reply("Kendimi sunucudan atamam.");
    }
    if (!target.kickable) {
      return message.reply("Bu kullanıcıyı atamıyorum. Rol sırasını veya yetkilerimi kontrol et.");
    }

    const reason = args.slice(1).join(" ") || "Sebep belirtilmedi";
    try {
      await target.kick(reason);
      const buf = await createGeneralCard({
        title: "Kullanıcı Atıldı",
        lines: [`${target.user.username} sunucudan atıldı.`, `Sebep: ${reason}`],
        leftAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
        footer: `Yetkili: ${message.author.username} • 1632`,
        height: 290
      });
      return message.reply({
        files: [new AttachmentBuilder(buf, { name: "kick.png" })]
      });
    } catch (err) {
      console.error("Kick error:", err);
      return message.reply("Atma işlemi sırasında bir hata oluştu.");
    }
  }

  // MUTE (Timeout): .mute @kullanıcı [süre: 10m, 1h, 1d] [sebep]
  if (command === "mute") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
      return message.reply("Bu komutu kullanmak için **Üyelere Zaman Aşımı Uygula** yetkin yok.");
    }
    if (!target) {
      return message.reply("Susturmak istediğin kişiyi etiketle. Örnek: `.mute @kişi 10m sebep`");
    }
    if (target.id === message.author.id) {
      return message.reply("Kendini susturamazsın.");
    }
    if (target.id === client.user.id) {
      return message.reply("Kendimi susturamam.");
    }
    if (!target.moderatable) {
      return message.reply("Bu kullanıcıyı susturamıyorum. Rol sırasını veya yetkilerimi kontrol et.");
    }

    const durationArg = args[1];
    const durationMs = parseDurationToMs(durationArg) || 10 * 60 * 1000;
    const reasonStartIndex = parseDurationToMs(durationArg) ? 2 : 1;
    const reason = args.slice(reasonStartIndex).join(" ") || "Sebep belirtilmedi";
    const durationLabel = parseDurationToMs(durationArg) ? durationArg : "10m";

    try {
      await target.timeout(durationMs, reason);
      const buf = await createGeneralCard({
        title: "Kullanıcı Susturuldu",
        lines: [`${target.user.username} (${durationLabel}) susturuldu.`, `Sebep: ${reason}`],
        leftAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
        footer: `Yetkili: ${message.author.username} • 1632`,
        height: 290
      });
      return message.reply({
        files: [new AttachmentBuilder(buf, { name: "mute.png" })]
      });
    } catch (err) {
      console.error("Mute error:", err);
      return message.reply("Susturma işlemi sırasında bir hata oluştu.");
    }
  }

  // JOIN
  if (command === "join") {
    const voiceChannel = message.member?.voice?.channel;
    if (!voiceChannel) {
      return message.reply("Önce bir ses kanalına girmelisin!");
    }

    try {
      await connectToVoiceChannel(voiceChannel);
      return message.reply(`**${voiceChannel.name}** kanalına bağlandım ve otomatik takip açıldı.`);
    } catch (err) {
      console.error("Voice join error:", err);
      return message.reply("Ses kanalına bağlanırken bir hata oluştu.");
    }
  }

  // LEAVE
  if (command === "leave") {
    desiredVoiceChannels.delete(message.guild.id);
    if (reconnectTimers.has(message.guild.id)) {
      clearTimeout(reconnectTimers.get(message.guild.id));
      reconnectTimers.delete(message.guild.id);
    }
    const connection = getVoiceConnection(message.guild.id);
    if (!connection) {
      return message.reply("Şu anda bir ses kanalında değilim.");
    }
    connection.destroy();
    return message.reply("Ses kanalından ayrıldım.");
  }

  // MİYAVLA
  if (command === "miyavla") {
    const targetUser = mentions[0] || null;
    const buf = await createGeneralCard({
      title: targetUser
        ? `${message.author.username}  •  ${targetUser.username}`
        : `${message.author.username}`,
      lines: [
        targetUser
          ? `${targetUser.username}'ya miyavladı!`
          : `${message.author.username} miyavladı!`
      ],
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: targetUser
        ? targetUser.displayAvatarURL({ extension: "png", size: 256 })
        : null,
      footer: "1632",
      height: 290
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "miyavla.png" })]
    });
  }

  // PAT
  if (command === "pat") {
    const buf = await createPatCard(message.author, target?.user || null);
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "pat.png" })]
    });
  }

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
      await message.guild.members.fetch().catch(() => {});
      const candidates = message.guild.members.cache.filter(
        m => !m.user.bot && m.id !== user1.id
      );
      if (!candidates.size) {
        return message.reply("Sunucuda ship'lenecek başka üye bulunamadı.");
      }
      const arr = [...candidates.values()];
      user2 = arr[Math.floor(Math.random() * arr.length)].user;
    }

    const score = getShipScore(user1.id, user2.id);
    const buf = await createShipCard(user1, user2, score);
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "ship-1632.png" })]
    });
  }

  // SLAP
  if (command === "slap") {
    if (!target) return message.reply("Kime şaplak atmak istiyorsun? Etiketle!");
    const buf = await createGeneralCard({
      title: `${message.author.username}  •  ${target.user.username}`,
      lines: ["Sert bir şaplak indi!"],
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632",
      height: 290
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "slap.png" })]
    });
  }

  // CUDDLE
  if (command === "cuddle") {
    if (!target) return message.reply("Kiminle sokulmak istiyorsun? Etiketle!");
    const buf = await createGeneralCard({
      title: `${message.author.username}  •  ${target.user.username}`,
      lines: ["Yanına sokuldu."],
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632",
      height: 290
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
      title: "1632 Menü",
      lines: [
        ".kiss • .hug • .sex • .slap • .pat • .cuddle • .miyavla • .join • .leave",
        ".ban • .kick • .mute • .nuke • .ship • .profile • .itirafpanel • .spo"
      ],
      leftAvatar: client.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632",
      height: 300
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "help.png" })]
    });
  }

  if (command === "kiss") {
    if (!target) return message.reply("Kimi öpmek istiyorsun? Etiketle!");
    const buf = await createGeneralCard({
      title: `${message.author.username}  •  ${target.user.username}`,
      lines: ["Öpücük gönderildi."],
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632",
      height: 290
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "kiss.png" })]
    });
  }

  if (command === "hug") {
    if (!target) return message.reply("Kime sarılmak istiyorsun? Etiketle!");
    const buf = await createGeneralCard({
      title: `${message.author.username}  •  ${target.user.username}`,
      lines: ["Sıkıca sarıldı."],
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632",
      height: 290
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "hug.png" })]
    });
  }

  if (command === "sex") {
    if (!target) return message.reply("Kimi etiketlemek istiyorsun? Birini etiketle!");
    if (target.id === message.author.id) {
      return message.reply("Kendini etiketleyemezsin!");
    }
    const buf = await createGeneralCard({
      title: `${message.author.username}  •  ${target.user.username}`,
      lines: ["Serdar Yavaş!"],
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632",
      height: 290
    });
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "sex.png" })]
    });
  }

  if (command === "tweet") {
    const content = args.join(" ").slice(0, 280);
    if (!content) return message.reply("Tweet mesajını yazmalısın!");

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
      return message.reply("Bu kullanıcının Spotify durumu görünmüyor!");
    }

    const buf = await createSpotifyCard(member, activity);
    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "spotify-1632.png" })]
    });
  }

  if (command === "marry") {
    if (!target) return message.reply("Evlenmek istediğin kişiyi etiketle!");
    if (target.id === message.author.id) {
      return message.reply("Kendinle evlenemezsin!");
    }
    if (target.user.bot) return message.reply("Botlarla evlenemezsin!");
    if (marriages.has(message.author.id) || marriages.has(target.id)) {
      return message.reply("Bu kullanıcılardan biri zaten evli!");
    }
    if (pending.has(target.id)) {
      return message.reply("Bu kullanıcının zaten bekleyen bir teklifi var!");
    }

    pending.set(target.id, message.author.id);

    const buf = await createGeneralCard({
      title: "Evlilik Teklifi",
      lines: [
        `${message.author.username} -> ${target.user.username}`,
        "Teklifi kabul ediyor musun?"
      ],
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: target.user.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 300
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
    if (!proposer) return message.reply("Bekleyen bir teklifin yok!");

    if (marriages.has(proposer) || marriages.has(message.author.id)) {
      pending.delete(message.author.id);
      return message.reply("Bu kullanıcılardan biri zaten evli!");
    }

    const date = Date.now();
    marriages.set(proposer, { partner: message.author.id, date });
    marriages.set(message.author.id, { partner: proposer, date });
    pending.delete(message.author.id);

    const partnerUser = await client.users.fetch(proposer);
    const buf = await createGeneralCard({
      title: `${message.author.username}  •  ${partnerUser.username}`,
      lines: ["Tebrikler, artık evlisiniz."],
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: partnerUser.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 290
    });

    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "married.png" })]
    });
  }

  if (command === "reject") {
    if (!pending.has(message.author.id)) {
      return message.reply("Bekleyen bir teklifin yok!");
    }

    pending.delete(message.author.id);
    const buf = await createGeneralCard({
      title: "Teklif Reddedildi",
      lines: [`${message.author.username} evlilik teklifini reddetti.`],
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 280
    });

    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "reject.png" })]
    });
  }

  if (command === "marriage") {
    const data = marriages.get(message.author.id);
    if (!data) return message.reply("Henüz evli değilsin!");

    const partner = await client.users.fetch(data.partner);
    const buf = await createGeneralCard({
      title: `${message.author.username}  •  ${partner.username}`,
      lines: [`Evlilik Tarihi: ${new Date(data.date).toLocaleDateString("tr-TR")}`],
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: partner.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Kartı",
      height: 290
    });

    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "marriage.png" })]
    });
  }

  if (command === "divorce") {
    const data = marriages.get(message.author.id);
    if (!data) return message.reply("Zaten evli değilsin!");

    const partner = await client.users.fetch(data.partner);
    marriages.delete(message.author.id);
    marriages.delete(data.partner);

    const buf = await createGeneralCard({
      title: `${message.author.username}  •  ${partner.username}`,
      lines: ["Yollar ayrıldı."],
      leftAvatar: message.author.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: partner.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 290
    });

    return message.reply({
      files: [new AttachmentBuilder(buf, { name: "divorce.png" })]
    });
  }
});

client.on("interactionCreate", async (interaction) => {
  if (interaction.isModalSubmit()) {
    if (interaction.customId === "anon_confession_modal" || interaction.customId === "public_confession_modal") {
      const confessionText = interaction.fields.getTextInputValue("confession_input").trim();
      if (!confessionText) {
        return interaction.reply({ content: "Boş itiraf paylaşılamaz.", ephemeral: true });
      }

      const isAnonymous = interaction.customId === "anon_confession_modal";
      const targetChannel = CONFESSION_CHANNEL_ID
        ? await client.channels.fetch(CONFESSION_CHANNEL_ID).catch(() => interaction.channel)
        : interaction.channel;

      await publishConfession(targetChannel, interaction.user, confessionText, isAnonymous);
      return interaction.reply({
        content: isAnonymous ? "Anonim itirafın paylaşıldı." : "Açık itirafın paylaşıldı.",
        ephemeral: true
      });
    }

    if (interaction.customId === "new_tweet_modal") {
      const tweetText = interaction.fields.getTextInputValue("new_tweet_input").trim();
      if (!tweetText) {
        return interaction.reply({ content: "Boş tweet paylaşılamaz.", ephemeral: true });
      }

      const targetChannel =
        await client.channels.fetch(TWEET_CHANNEL_ID).catch(() => interaction.channel);

      await publishTweet(targetChannel, interaction.user, tweetText);
      return interaction.reply({
        content: "Tweetin paylaşıldı.",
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
        content: "Yorumun eklendi.",
        ephemeral: true
      });
    }
    return;
  }

  if (!interaction.isButton()) return;

  if (interaction.customId === "open_anon_confession_modal" || interaction.customId === "open_public_confession_modal") {
    const isAnon = interaction.customId === "open_anon_confession_modal";
    const modal = new ModalBuilder()
      .setCustomId(isAnon ? "anon_confession_modal" : "public_confession_modal")
      .setTitle(isAnon ? "Anonim İtiraf Yaz" : "Açık İtiraf Yaz");

    const input = new TextInputBuilder()
      .setCustomId("confession_input")
      .setLabel("İtirafın (Max 280 karakter)")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setMaxLength(280);

    modal.addComponents(new ActionRowBuilder().addComponents(input));
    return interaction.showModal(modal);
  }

  if (interaction.customId.startsWith("confession_like_")) {
    const confessionId = interaction.customId.replace("confession_like_", "");
    const conf = confessionStore.get(confessionId);

    if (!conf) {
      return interaction.reply({
        content: "Bu itirafın bilgisi bulunamadı.",
        ephemeral: true
      });
    }

    if (conf.likes.has(interaction.user.id)) {
      conf.likes.delete(interaction.user.id);
    } else {
      conf.likes.add(interaction.user.id);
    }

    return interaction.update({
      components: [buildConfessionButtons(confessionId, conf.likes.size)]
    });
  }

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
      content: `**Yorumlar (${tweet.comments.length}):**\n${list}`,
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
        content: "Bu kullanıcılardan biri zaten evli!",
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
      title: `${proposerUser.username}  •  ${targetUser.username}`,
      lines: ["Teklif kabul edildi, artık evlisiniz."],
      leftAvatar: proposerUser.displayAvatarURL({ extension: "png", size: 256 }),
      rightAvatar: targetUser.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 290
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
      title: "Teklif Reddedildi",
      lines: [`${targetUser.username} teklifi reddetti.`],
      leftAvatar: targetUser.displayAvatarURL({ extension: "png", size: 256 }),
      footer: "1632 • Evlilik Sistemi",
      height: 280
    });

    return interaction.update({
      files: [new AttachmentBuilder(buf, { name: "rejected.png" })],
      components: []
    });
  }
});

client.login(process.env.DISCORD_TOKEN);
