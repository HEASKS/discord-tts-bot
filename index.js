require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');
const { joinVoiceChannel, createAudioPlayer, createAudioResource, AudioPlayerStatus } = require('@discordjs/voice');
const discordTTS = require('discord-tts');
const fs = require('fs');
const path = require('path');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates]
});

const cooldown = new Set();

client.once('ready', () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
});

client.on('voiceStateUpdate', (oldState, newState) => {
  if (!oldState.channel && newState.channel) {
    const channel = newState.channel;
    const member = newState.member;

    if (member.user.bot) return;
    if (cooldown.has(member.id)) return;

    cooldown.add(member.id);
    setTimeout(() => cooldown.delete(member.id), 10000);

    // Generate TTS MP3
    const filename = path.join(__dirname, `${member.id}.mp3`);
    fs.writeFileSync(filename, discordTTS.getVoice(`${member.displayName} joined the channel`));

    // Join voice channel
    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfDeaf: false,
      selfMute: false
    });

    const player = createAudioPlayer();
    const resource = createAudioResource(filename);

    player.play(resource);
    connection.subscribe(player);

    // Disconnect after speaking
    player.on(AudioPlayerStatus.Idle, () => {
      setTimeout(() => {
        connection.destroy();
        if (fs.existsSync(filename)) fs.unlinkSync(filename);
      }, 500);
    });

    player.on('error', error => {
      console.error(error);
      connection.destroy();
      if (fs.existsSync(filename)) fs.unlinkSync(filename);
    });
  }
});

client.login(process.env.TOKEN);
