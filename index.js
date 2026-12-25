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
