const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  PermissionsBitField,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
} = require('discord.js');

// Only ONE privileged intent is needed: Message Content (for the "." prefix).
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers, // needed for .members (Server Members Intent)
  ],
});

const PREFIX = '.';
const BOT_NAME = 'Skeles Modding Bot';
const TICKET_NAME = 'Skeles Modding Ticket';
const COLOR = 0x8a2be2;
const VERIFY_ROLE_ID = '1586102807986176010';
const CODE_MAKER_ROLE_ID = '1586113981469171722'; // can run .makebuyercode
const SUPPORTER_ROLE_ID = '1586230887119323176'; // given by .redeemcode

// ─── Buyer code storage (saved to codes.json so restarts don't wipe codes) ───
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const CODES_FILE = path.join(__dirname, 'codes.json');

function loadCodes() {
  try {
    return JSON.parse(fs.readFileSync(CODES_FILE, 'utf8'));
  } catch {
    return {}; // { "1234567891": { createdBy, createdAt } }
  }
}

function saveCodes(codes) {
  fs.writeFileSync(CODES_FILE, JSON.stringify(codes, null, 2));
}

function generateCode(existing) {
  let code;
  do {
    code = String(crypto.randomInt(0, 10_000_000_000)).padStart(10, '0');
  } while (existing[code]);
  return code;
}

const RULES = [
  '**No spamming.** Do not flood channels with repeated messages, emojis, caps, or pings.',
  '**No raiding.** Organizing, joining or promoting raids on this or any other server is an instant ban.',
  '**No doxxing.** Never share anyone\'s personal info (real name, address, phone, school, IP, photos) without their permission.',
  '**No bullying or harassment.** Do not target, mock, threaten or pile on anyone.',
  '**Swearing is allowed, but not to harass.** Cursing in general is fine. Using it to attack, insult or demean a person is not.',
  '**No hate speech.** No racism, sexism, homophobia, transphobia, or discrimination of any kind.',
  '**Respect everyone**, including staff. Disagree politely and drop it if a mod tells you to.',
  '**No NSFW content.** No sexual, gore, or otherwise disturbing images, videos, links or text.',
  '**No scams, phishing or malicious links.** This includes fake giveaways, token grabbers and IP loggers.',
  '**No advertising.** Do not promote other servers, channels or products without staff approval.',
  '**No impersonation.** Do not pretend to be staff, other members, or any public figure or brand.',
  '**Keep chats on topic.** Use the right channel for the right thing.',
  '**No ban evasion or alt abuse.** Do not rejoin to dodge a punishment.',
  '**Follow Discord\'s Terms of Service and Community Guidelines** at all times.',
  '**Staff decisions are final.** Appeal calmly in a ticket. Do not argue in public chats. Rules can change at any time.',
];

const warnings = {};
let ticketCount = 0;

const PAGE_SIZE = 15;

async function buildMembersPage(guild, page, ownerId) {
  const all = await guild.members.fetch();
  const list = [...all.values()].sort((a, b) =>
    a.displayName.toLowerCase().localeCompare(b.displayName.toLowerCase())
  );
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  page = Math.min(Math.max(page, 0), totalPages - 1);

  const slice = list.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const lines = slice.map(
    (m, i) => `**${page * PAGE_SIZE + i + 1}.** ${m.user.tag}${m.user.bot ? ' 🤖' : ''}`
  );

  const embed = new EmbedBuilder()
    .setAuthor({ name: BOT_NAME })
    .setTitle(`💀 Members (${list.length})`)
    .setDescription(lines.join('\n') || 'No members found.')
    .setFooter({ text: `Page ${page + 1}/${totalPages}` })
    .setColor(COLOR);

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`mem_${page - 1}_${ownerId}`)
      .setLabel('◀ Prev')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page === 0),
    new ButtonBuilder()
      .setCustomId(`mem_${page + 1}_${ownerId}`)
      .setLabel('Next ▶')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page >= totalPages - 1)
  );

  return { embeds: [embed], components: [row] };
}

client.once('ready', () => {
  console.log(`💀 ${BOT_NAME} is online as ${client.user.tag}`);
});

client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/ +/);
  const command = args.shift().toLowerCase();

  try {
    // .warn @user reason
    if (command === 'warn') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers))
        return message.reply('❌ You do not have permission to warn members.');
      const target = message.mentions.members.first();
      if (!target) return message.reply('❌ Mention a user to warn.');
      const reason = args.slice(1).join(' ') || 'No reason provided';

      warnings[target.id] = (warnings[target.id] || 0) + 1;

      const embed = new EmbedBuilder()
        .setAuthor({ name: BOT_NAME })
        .setTitle('User Warned')
        .setDescription(`**${target.user.tag}** has been warned and timed out for 1 hour.`)
        .addFields(
          { name: 'Moderator', value: `<@${message.author.id}>` },
          { name: 'Reason', value: reason },
          { name: 'Active Warns', value: `${warnings[target.id]}/3` }
        )
        .setColor(0xffa500)
        .setThumbnail(client.user.displayAvatarURL())
        .setTimestamp();

      await target.timeout(60 * 60 * 1000, reason);
      return message.channel.send({ embeds: [embed] });
    }

    // .kick @user reason
    if (command === 'kick') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.KickMembers))
        return message.reply('❌ You do not have permission to kick members.');
      const target = message.mentions.members.first();
      if (!target) return message.reply('❌ Mention a user to kick.');
      const reason = args.slice(1).join(' ') || 'No reason provided';

      const embed = new EmbedBuilder()
        .setAuthor({ name: BOT_NAME })
        .setTitle('User Kicked')
        .setDescription(`**${target.user.tag}** has been kicked.`)
        .addFields(
          { name: 'Moderator', value: `<@${message.author.id}>` },
          { name: 'Reason', value: reason }
        )
        .setColor(0xff0000)
        .setThumbnail(client.user.displayAvatarURL())
        .setTimestamp();

      await target.kick(reason);
      return message.channel.send({ embeds: [embed] });
    }

    // .ban @user reason
    if (command === 'ban') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers))
        return message.reply('❌ You do not have permission to ban members.');
      const target = message.mentions.members.first();
      if (!target) return message.reply('❌ Mention a user to ban.');
      const reason = args.slice(1).join(' ') || 'No reason provided';

      const embed = new EmbedBuilder()
        .setAuthor({ name: BOT_NAME })
        .setTitle('User Banned')
        .setDescription(`**${target.user.tag}** has been permanently banned.`)
        .addFields(
          { name: 'Moderator', value: `<@${message.author.id}>` },
          { name: 'Reason', value: reason }
        )
        .setColor(0x8b0000)
        .setThumbnail(client.user.displayAvatarURL())
        .setTimestamp();

      await target.ban({ reason });
      return message.channel.send({ embeds: [embed] });
    }

    // .timeout @user <minutes> reason
    if (command === 'timeout') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers))
        return message.reply('❌ You do not have permission to timeout members.');
      const target = message.mentions.members.first();
      if (!target) return message.reply('❌ Mention a user to timeout.');
      const minutes = parseInt(args[1]) || 10;
      const reason = args.slice(2).join(' ') || 'No reason provided';

      const embed = new EmbedBuilder()
        .setAuthor({ name: BOT_NAME })
        .setTitle('User Timed Out')
        .setDescription(`**${target.user.tag}** has been timed out for ${minutes} minutes.`)
        .addFields(
          { name: 'Moderator', value: `<@${message.author.id}>` },
          { name: 'Duration', value: `${minutes} minutes` },
          { name: 'Reason', value: reason }
        )
        .setColor(0xffa500)
        .setThumbnail(client.user.displayAvatarURL())
        .setTimestamp();

      await target.timeout(minutes * 60 * 1000, reason);
      return message.channel.send({ embeds: [embed] });
    }

    // .close (inside a ticket channel)
    if (command === 'close') {
      if (!message.channel.name.startsWith('ticket-'))
        return message.reply('❌ This only works inside a ticket channel.');
      if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels))
        return message.reply('❌ Only staff can close tickets.');

      const embed = new EmbedBuilder()
        .setAuthor({ name: TICKET_NAME })
        .setTitle('💀 Ticket Closed')
        .setDescription('This ticket will be deleted in 5 seconds.')
        .setColor(0xff0000)
        .setTimestamp();

      await message.channel.send({ embeds: [embed] });
      return setTimeout(() => message.channel.delete().catch(() => {}), 5000);
    }

    // .verify (admin posts the verify panel)
    if (command === 'verify') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator))
        return message.reply('❌ Only admins can set up the verify panel.');

      const embed = new EmbedBuilder()
        .setAuthor({ name: BOT_NAME })
        .setTitle('💀 Verification')
        .setDescription('Press the button below to verify yourself and get access to the server.')
        .setColor(0x2ecc71);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('verify_member')
          .setLabel('✅ Verify')
          .setStyle(ButtonStyle.Success)
      );

      await message.delete().catch(() => {});
      return message.channel.send({ embeds: [embed], components: [row] });
    }

    // .unban <userID> reason
    if (command === 'unban') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers))
        return message.reply('❌ You do not have permission to unban members.');
      const id = (args[0] || '').replace(/\D/g, '');
      if (!id) return message.reply('❌ Usage: `.unban <user ID> reason`');
      const reason = args.slice(1).join(' ') || 'No reason provided';

      let user;
      try {
        user = await message.guild.bans.remove(id, reason);
      } catch {
        return message.reply('❌ That user is not banned (or the ID is wrong).');
      }

      const embed = new EmbedBuilder()
        .setAuthor({ name: BOT_NAME })
        .setTitle('User Unbanned')
        .setDescription(`**${user.tag || id}** has been unbanned.`)
        .addFields(
          { name: 'Moderator', value: `<@${message.author.id}>` },
          { name: 'Reason', value: reason }
        )
        .setColor(0x2ecc71)
        .setTimestamp();
      return message.channel.send({ embeds: [embed] });
    }

    // .untimeout @user
    if (command === 'untimeout') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers))
        return message.reply('❌ You do not have permission to remove timeouts.');
      const target = message.mentions.members.first();
      if (!target) return message.reply('❌ Mention a user to untimeout.');

      await target.timeout(null);
      const embed = new EmbedBuilder()
        .setAuthor({ name: BOT_NAME })
        .setTitle('Timeout Removed')
        .setDescription(`**${target.user.tag}**'s timeout has been removed.`)
        .addFields({ name: 'Moderator', value: `<@${message.author.id}>` })
        .setColor(0x2ecc71)
        .setTimestamp();
      return message.channel.send({ embeds: [embed] });
    }

    // Dummy (fake) moderation: shows the SAME embed as the real command but does NOTHING.
    // .dummyban / .dummykick / .dummywarn / .dummytimeout  (also works as .fakeban etc.)
    const dummyName = command.replace(/^fake/, 'dummy');
    if (['dummyban', 'dummykick', 'dummywarn', 'dummytimeout'].includes(dummyName)) {
      const kind = dummyName.replace('dummy', '');
      const needs = {
        ban: PermissionsBitField.Flags.BanMembers,
        kick: PermissionsBitField.Flags.KickMembers,
        warn: PermissionsBitField.Flags.ModerateMembers,
        timeout: PermissionsBitField.Flags.ModerateMembers,
      }[kind];
      if (!message.member.permissions.has(needs))
        return message.reply(`❌ You do not have permission to use ${PREFIX}${dummyName}.`);

      const target = message.mentions.members.first();
      if (!target) return message.reply(`❌ Mention a user. Example: \`${PREFIX}${dummyName} @user reason\``);

      const mod = { name: 'Moderator', value: `<@${message.author.id}>` };
      let embed;

      if (kind === 'ban') {
        const reason = args.slice(1).join(' ') || 'No reason provided';
        embed = new EmbedBuilder()
          .setAuthor({ name: BOT_NAME })
          .setTitle('User Banned')
          .setDescription(`**${target.user.tag}** has been permanently banned.`)
          .addFields(mod, { name: 'Reason', value: reason })
          .setColor(0x8b0000);
      } else if (kind === 'kick') {
        const reason = args.slice(1).join(' ') || 'No reason provided';
        embed = new EmbedBuilder()
          .setAuthor({ name: BOT_NAME })
          .setTitle('User Kicked')
          .setDescription(`**${target.user.tag}** has been kicked.`)
          .addFields(mod, { name: 'Reason', value: reason })
          .setColor(0xff0000);
      } else if (kind === 'warn') {
        const reason = args.slice(1).join(' ') || 'No reason provided';
        embed = new EmbedBuilder()
          .setAuthor({ name: BOT_NAME })
          .setTitle('User Warned')
          .setDescription(`**${target.user.tag}** has been warned and timed out for 1 hour.`)
          .addFields(mod, { name: 'Reason', value: reason }, { name: 'Active Warns', value: '1/3' })
          .setColor(0xffa500);
      } else {
        const minutes = parseInt(args[1]) || 10;
        const reason = args.slice(2).join(' ') || 'No reason provided';
        embed = new EmbedBuilder()
          .setAuthor({ name: BOT_NAME })
          .setTitle('User Timed Out')
          .setDescription(`**${target.user.tag}** has been timed out for ${minutes} minutes.`)
          .addFields(mod, { name: 'Duration', value: `${minutes} minutes` }, { name: 'Reason', value: reason })
          .setColor(0xffa500);
      }

      embed.setThumbnail(client.user.displayAvatarURL()).setTimestamp();
      return message.channel.send({ embeds: [embed] });
    }

    // .makebuyercode (only the code-maker role; code is DM'd, never posted in chat)
    if (command === 'makebuyercode') {
      if (!message.member.roles.cache.has(CODE_MAKER_ROLE_ID))
        return message.reply('❌ You do not have permission to make buyer codes.');

      await message.delete().catch(() => {});

      const codes = loadCodes();
      const code = generateCode(codes);
      codes[code] = { createdBy: message.author.id, createdAt: Date.now() };
      saveCodes(codes);

      const embed = new EmbedBuilder()
        .setAuthor({ name: BOT_NAME })
        .setTitle('💀 Buyer Code Created')
        .setDescription(
          `Your code: **${code}**\n\nGive it to the buyer. They redeem it with \`.redeemcode ${code}\`.\nEach code works **once**.`
        )
        .setColor(COLOR)
        .setTimestamp();

      try {
        await message.author.send({ embeds: [embed] });
        const note = await message.channel.send(`✅ <@${message.author.id}> check your DMs for the code.`);
        return setTimeout(() => note.delete().catch(() => {}), 5000);
      } catch {
        // DMs closed: undo the code so it is not lost or exposed
        delete codes[code];
        saveCodes(codes);
        const note = await message.channel.send(
          `❌ <@${message.author.id}> I could not DM you. Turn on DMs from server members and try again.`
        );
        return setTimeout(() => note.delete().catch(() => {}), 8000);
      }
    }

    // .redeemcode <code>
    if (command === 'redeemcode') {
      await message.delete().catch(() => {}); // hide the code from the chat

      if (message.member.roles.cache.has(SUPPORTER_ROLE_ID)) {
        const note = await message.channel.send(`<@${message.author.id}> you already have the supporter role!`);
        return setTimeout(() => note.delete().catch(() => {}), 6000);
      }

      const input = (args[0] || '').trim();
      const codes = loadCodes();

      if (!/^\d{10}$/.test(input) || !codes[input]) {
        const note = await message.channel.send(
          `❌ <@${message.author.id}> that code is invalid or already used. Usage: \`.redeemcode 1234567890\``
        );
        return setTimeout(() => note.delete().catch(() => {}), 6000);
      }

      await message.member.roles.add(SUPPORTER_ROLE_ID);
      delete codes[input];
      saveCodes(codes);

      const embed = new EmbedBuilder()
        .setAuthor({ name: BOT_NAME })
        .setTitle('💀 Code Redeemed')
        .setDescription(`<@${message.author.id}> thank you for supporting us! You now have the supporter role.`)
        .setColor(0x2ecc71)
        .setTimestamp();
      return message.channel.send({ embeds: [embed] });
    }

    // .rules (admin posts the rules)
    if (command === 'rules') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator))
        return message.reply('❌ Only admins can post the rules.');

      const embed = new EmbedBuilder()
        .setAuthor({ name: BOT_NAME })
        .setTitle('💀 Server Rules')
        .setDescription(RULES.map((r, i) => `**${i + 1}.** ${r}`).join('\n\n'))
        .setFooter({ text: 'Breaking the rules can lead to a warn, timeout, kick or ban.' })
        .setColor(COLOR);

      await message.delete().catch(() => {});
      return message.channel.send({ embeds: [embed] });
    }

    // .membercount
    if (command === 'membercount') {
      const embed = new EmbedBuilder()
        .setAuthor({ name: BOT_NAME })
        .setTitle('💀 Member Count')
        .setDescription(`**${message.guild.name}** has **${message.guild.memberCount}** members.`)
        .setColor(COLOR)
        .setTimestamp();
      return message.channel.send({ embeds: [embed] });
    }

    // .members (scrollable list with Prev/Next buttons)
    if (command === 'members') {
      return message.channel.send(await buildMembersPage(message.guild, 0, message.author.id));
    }

    // .ticket (admin posts the panel)
    if (command === 'ticket') {
      if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator))
        return message.reply('❌ Only admins can set up the ticket panel.');

      const embed = new EmbedBuilder()
        .setAuthor({ name: TICKET_NAME })
        .setTitle('💀 Support Tickets')
        .setDescription(
          'Need assistance? Open a ticket and our team will help you as soon as possible.\n\n' +
            '**How to open a ticket:**\nTap **Create Ticket** below. A private channel will be created just for you.\n\n' +
            '**How to behave in a ticket:**\nBe respectful and patient. Give all the info upfront. Do not ping staff repeatedly. Stay on topic.\n\n' +
            `*made by ${BOT_NAME}*`
        )
        .setColor(COLOR);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('create_ticket')
          .setLabel('Create Ticket')
          .setStyle(ButtonStyle.Primary)
      );

      return message.channel.send({ embeds: [embed], components: [row] });
    }
  } catch (err) {
    console.error(err);
    message
      .reply('❌ Something went wrong. Make sure my role is ABOVE the target\'s role and I have the right permissions.')
      .catch(() => {});
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isButton()) return;

  try {
    if (interaction.customId === 'verify_member') {
      const doneRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('verified_done')
          .setLabel('✅ Verified')
          .setStyle(ButtonStyle.Success)
          .setDisabled(true) // disabled green = faded/lighter green
      );

      if (interaction.member.roles.cache.has(VERIFY_ROLE_ID))
        return interaction.reply({
          content: 'You are already verified!',
          components: [doneRow],
          ephemeral: true,
        });

      try {
        await interaction.member.roles.add(VERIFY_ROLE_ID);
      } catch (err) {
        console.error(err);
        return interaction.reply({
          content: '❌ I could not give you the role. Ask an admin to move my role ABOVE the verify role.',
          ephemeral: true,
        });
      }

      return interaction.reply({
        content: 'You have been verified!',
        components: [doneRow],
        ephemeral: true,
      });
    }

    if (interaction.customId.startsWith('mem_')) {
      const [, pageStr, ownerId] = interaction.customId.split('_');
      if (interaction.user.id !== ownerId)
        return interaction.reply({ content: '❌ Run `.members` yourself to scroll.', ephemeral: true });
      return interaction.update(await buildMembersPage(interaction.guild, parseInt(pageStr), ownerId));
    }

    if (interaction.customId === 'create_ticket') {
      ticketCount++;
      const num = String(ticketCount).padStart(4, '0');
      const { guild, user } = interaction;

      const channel = await guild.channels.create({
        name: `ticket-${num}`,
        type: ChannelType.GuildText,
        topic: `Ticket #${num} | ${user.tag} | ${user.id}`,
        permissionOverwrites: [
          { id: guild.roles.everyone, deny: [PermissionsBitField.Flags.ViewChannel] },
          {
            id: user.id,
            allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages],
          },
          {
            id: client.user.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ManageChannels,
            ],
          },
        ],
      });

      const embed = new EmbedBuilder()
        .setAuthor({ name: TICKET_NAME })
        .setTitle(`💀 Ticket #${num}`)
        .setDescription(
          `Hello <@${user.id}>, welcome to your support ticket.\n\n` +
            'Describe your issue below and our team will be with you shortly.\n\n' +
            '**Rules:** Be respectful and patient. Do not ping staff repeatedly. Stay on topic.'
        )
        .setFooter({ text: `Ticket ID: ${num} | Opened by ${user.tag}` })
        .setColor(COLOR)
        .setThumbnail(user.displayAvatarURL());

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('close_ticket')
          .setLabel('Close Ticket')
          .setStyle(ButtonStyle.Danger)
      );

      await channel.send({ content: `<@${user.id}>`, embeds: [embed], components: [row] });
      return interaction.reply({ content: `✅ Your ticket: <#${channel.id}>`, ephemeral: true });
    }

    if (interaction.customId === 'close_ticket') {
      const embed = new EmbedBuilder()
        .setAuthor({ name: TICKET_NAME })
        .setTitle('💀 Ticket Closed')
        .setDescription('This ticket will be deleted in 5 seconds.')
        .setColor(0xff0000)
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
      return setTimeout(() => interaction.channel.delete().catch(() => {}), 5000);
    }
  } catch (err) {
    console.error(err);
  }
});

client.login(process.env.TOKEN);
