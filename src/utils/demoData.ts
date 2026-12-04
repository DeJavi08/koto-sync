import type { SyncSegment, TrackRecord } from '../types';
import { parseLrc } from './parseLrc';

const COVER_ROCKS_URL = '/src/assets/images/cover_rocks_op1_1796021305142.jpg';
const COVER_TOTSUGEKI_URL = '/src/assets/images/cover_totsugeki_op11_1796021305097.jpg';

export const ROCKS_LRC = `[ti:ROCKS]
[ar:Hound Dog]
[by:Custom LRC]

[x-romanized:19450:Come on]
[x-romanized:20080:Ooh]
[x-romanized:22990:Ooh]
[x-romanized:26790:Ooh]
[x-romanized:29890:Ooh]
[x-romanized:34540:Owareru you ni]
[x-romanized:37940:Isoide iru]
[x-romanized:41640:Kawaita mune ga]
[x-romanized:45540:Karitateru no sa]
[x-romanized:49640:Hitokiwa tsuyoku]
[x-romanized:53640:Kagayaku hoshi wa]
[x-romanized:58240:Ima mo tooku ni aru]
[x-romanized:64840:Ushinatte yuku]
[x-romanized:68640:Motome nagara]
[x-romanized:72340:Ubawarete yuku]
[x-romanized:76140:Atae nagara]
[x-romanized:80340:Dare no tame de naku]
[x-romanized:84440:Dare no mono de naku]
[x-romanized:88740:Oretachi no ima ga]
[x-romanized:95840:Omoi kasane yume o kasane hibi o kasane]
[x-romanized:103540:Ase ni mamire namida korae chi o tagirase]
[x-romanized:111440:Tatakau koto mo]
[x-romanized:115340:Aishiau koto mo]
[x-romanized:119340:Haruka hikari no]
[x-romanized:122240:On the way]
[x-romanized:138540:Ooh]
[x-romanized:141040:Ooh]
[x-romanized:144540:Ooh]
[x-romanized:147540:Ooh]
[x-romanized:152740:Uragitte kita]
[x-romanized:156040:Shinji nagara]
[x-romanized:159740:Kizutsukete kita]
[x-romanized:163840:Inori nagara]
[x-romanized:167940:Dare no koto de naku]
[x-romanized:171940:Dare no sei de naku]
[x-romanized:176240:Oretachi no ima o]
[x-romanized:183740:Itami hodoki kokoro hodoki kage o hodoki]
[x-romanized:190940:Iki o tsumete hashirinukero yami o saite]
[x-romanized:198940:Kanashimu koto mo]
[x-romanized:202740:Yume o miru koto mo]
[x-romanized:206740:Owari wa shinai]
[x-romanized:209740:On the way]
[x-romanized:227640:Omoi kasane yume o kasane hibi o kasane]
[x-romanized:234340:Ase ni mamire namida korae chi o tagirase]
[x-romanized:242440:I wanna ROCKS]
[x-romanized:245940:Mune ni ROCKS]
[x-romanized:249940:I wanna ROCKS]
[x-romanized:253440:Mune ni ROCKS]
[x-romanized:257440:I wanna ROCKS]
[x-romanized:261040:I wanna ROCKS]
[x-romanized:264640:I wanna ROCKS]
[x-romanized:268240:I wanna ROCKS]
[x-romanized:272740:Mune ni ROCKS]
[x-romanized:276440:I wanna ROCKS]
[x-romanized:280440:I wanna ROCKS]
[x-romanized:284040:I wanna ROCKS]

[x-translated:19450:Ayo]
[x-translated:20080:Ooh]
[x-translated:22990:Ooh]
[x-translated:26790:Ooh]
[x-translated:29890:Ooh]
[x-translated:34540:Bagaikan terus dikejar]
[x-translated:37940:Aku bergegas maju]
[x-translated:41640:Dada yang kering ini]
[x-translated:45540:Terus memacuku]
[x-translated:49640:Bintang yang bersinar]
[x-translated:53640:Jauh lebih terang dari yang lain]
[x-translated:58240:Kini pun masih berada di kejauhan]
[x-translated:64840:Terus kehilangan]
[x-translated:68640:Sambil terus mencari]
[x-translated:72340:Terus dirampas]
[x-translated:76140:Sambil terus memberi]
[x-translated:80340:Bukan demi siapa pun]
[x-translated:84440:Bukan milik siapa pun]
[x-translated:88740:Masa kini milik kita]
[x-translated:95840:Menumpuk pikiran, menumpuk mimpi, menumpuk hari]
[x-translated:103540:Bersimbah peluh, menahan air mata, mendidihkan darah]
[x-translated:111440:Baik dalam bertarung]
[x-translated:115340:Maupun dalam saling mencintai]
[x-translated:119340:Menuju cahaya di kejauhan]
[x-translated:122240:Dalam perjalanan (On the way)]
[x-translated:138540:Ooh]
[x-translated:141040:Ooh]
[x-translated:144540:Ooh]
[x-translated:147540:Ooh]
[x-translated:152740:Pernah mengkhianati]
[x-translated:156040:Sambil tetap percaya]
[x-translated:159740:Pernah melukai]
[x-translated:163840:Sambil tetap berdoa]
[x-translated:167940:Bukan urusan siapa pun]
[x-translated:171940:Bukan salah siapa pun]
[x-translated:176240:Masa kini milik kita]
[x-translated:183740:Melepaskan rasa sakit, melepaskan hati, melepaskan bayangan]
[x-translated:190940:Menahan napas, berlari menerjang membelah kegelapan]
[x-translated:198940:Baik dalam bersedih]
[x-translated:202740:Maupun dalam bermimpi]
[x-translated:206740:Takkan pernah berakhir]
[x-translated:209740:Dalam perjalanan (On the way)]
[x-translated:227640:Menumpuk pikiran, menumpuk mimpi, menumpuk hari]
[x-translated:234340:Bersimbah peluh, menahan air mata, mendidihkan darah]
[x-translated:242440:Aku ingin mengguncang (I wanna ROCKS)]
[x-translated:245940:Guncangan di dalam dada]
[x-translated:249940:Aku ingin mengguncang (I wanna ROCKS)]
[x-translated:253440:Guncangan di dalam dada]
[x-translated:257440:Aku ingin mengguncang (I wanna ROCKS)]
[x-translated:261040:Aku ingin mengguncang (I wanna ROCKS)]
[x-translated:264640:Aku ingin mengguncang (I wanna ROCKS)]
[x-translated:268240:Aku ingin mengguncang (I wanna ROCKS)]
[x-translated:272740:Guncangan di dalam dada]
[x-translated:276440:Aku ingin mengguncang (I wanna ROCKS)]
[x-translated:280440:Aku ingin mengguncang (I wanna ROCKS)]
[x-translated:284040:Aku ingin mengguncang (I wanna ROCKS)]

[00:19.45]Come on
[00:20.08]Ooh
[00:22.99]Ooh
[00:26.79]Ooh
[00:29.89]Ooh
[00:34.54]追われるように
[00:37.94]急いでいる
[00:41.64]乾いた胸が
[00:45.54]かりたてるのさ
[00:49.64]ひときわ強く
[00:53.64]輝く星は
[00:58.24]いまも遠くにある
[01:04.84]失ってゆく
[01:08.64]求めながら
[01:12.34]奪われてゆく
[01:16.14]与えながら
[01:20.34]誰のためでなく
[01:24.44]誰のものでなく
[01:28.74]俺たちのいまが
[01:35.84]思いかさね 夢をかさね 日々をかさね
[01:43.54]汗にまみれ 涙こらえ 血をたぎらせ
[01:51.44]闘うことも
[01:55.34]愛しあうことも
[01:59.34]遙か光の
[02:02.24]On the way
[02:18.54]Ooh
[02:21.04]Ooh
[02:24.54]Ooh
[02:27.54]Ooh
[02:32.74]裏切ってきた
[02:36.04]信じながら
[02:39.74]傷つけてきた
[02:43.84]祈りながら
[02:47.94]誰のことでなく
[02:51.94]誰のせいでなく
[02:56.24]俺たちのいまを
[03:03.74]痛みほどき 心ほどき 影をほどき
[03:10.94]息をつめて 走りぬけろ 闇を裂いて
[03:18.94]悲しむことも
[03:22.74]夢をみることも
[03:26.74]終わりはしない
[03:29.74]On the way
[03:47.64]思いかさね 夢をかさね 日々をかさね
[03:54.34]汗にまみれ 涙こらえ 血をたぎらせ
[04:02.44]I wanna ROCKS
[04:05.94]胸に ROCKS
[04:09.94]I wanna ROCKS
[04:13.44]胸に ROCKS
[04:17.44]I wanna ROCKS
[04:21.04]I wanna ROCKS
[04:24.64]I wanna ROCKS
[04:28.24]I wanna ROCKS
[04:32.74]胸に ROCKS
[04:36.44]I wanna ROCKS
[04:40.44]I wanna ROCKS
[04:44.04]I wanna ROCKS`;

export const TOTSUGEKI_LRC = `[ti:Totsugeki Rock]
[ar:The Cro-Magnons]
[by:Custom LRC]

[x-romanized:2320:Eien desu]
[x-romanized:4420:Eien desu]
[x-romanized:6620:Eien desu]
[x-romanized:9320:Totsugeki rokku]
[x-romanized:14720:Zutto nemutteta]
[x-romanized:19520:Zutto damatteta]
[x-romanized:24320:Ooi yonde iru]
[x-romanized:26620:Ooi itte miyo]
[x-romanized:29220:Tooku ni nanika ga mieru]
[x-romanized:34220:Benkyou yori mo ima]
[x-romanized:38720:Taisetsu na mono]
[x-romanized:43720:Ooi yonde iru]
[x-romanized:46020:Ooi itte miyo]
[x-romanized:48420:Mitsukarisou nan da]
[x-romanized:52420:Eien desu]
[x-romanized:54620:Eien desu]
[x-romanized:56820:Eien desu]
[x-romanized:59520:Totsugeki rokku]
[x-romanized:63520:Mirai wa hora]
[x-romanized:67720:Oinuite]
[x-romanized:72620:Hontou wa sora]
[x-romanized:77220:Toberu fune]
[x-romanized:84320:Sotto iku no ka]
[x-romanized:88820:Patto yaru no sa]
[x-romanized:94020:Ooi yonde iru]
[x-romanized:96320:Ooi itte miyo]
[x-romanized:98720:Ima yaresou nan da]
[x-romanized:102520:Eien desu]
[x-romanized:104720:Eien desu]
[x-romanized:106920:Eien desu]
[x-romanized:109620:Totsugeki rokku]
[x-romanized:112320:Eien desu]
[x-romanized:114420:Eien desu]
[x-romanized:116620:Eien desu]
[x-romanized:118820:Eien desu]
[x-romanized:121020:Eien desu]
[x-romanized:123220:Eien desu]
[x-romanized:125420:Eien desu]
[x-romanized:127620:Eien desu]
[x-romanized:128820:Totsugeki rokku]
[x-romanized:139420:Hai]

[x-translated:2320:Ini abadi]
[x-translated:4420:Ini abadi]
[x-translated:6620:Ini abadi]
[x-translated:9320:Charge rock (Serangan rock)]
[x-translated:14720:Aku telah tertidur begitu lama]
[x-translated:19520:Aku telah terdiam begitu lama]
[x-translated:24320:Hei, ada sesuatu yang memanggil]
[x-translated:26620:Hei, ayo pergi lihat]
[x-translated:29220:Aku bisa melihat sesuatu di kejauhan]
[x-translated:34220:Yang lebih penting sekarang]
[x-translated:38720:Daripada belajar]
[x-translated:43720:Hei, ada sesuatu yang memanggil]
[x-translated:46020:Hei, ayo pergi lihat]
[x-translated:48420:Rasanya seperti aku akan segera menemukannya]
[x-translated:52420:Ini abadi]
[x-translated:54620:Ini abadi]
[x-translated:56820:Ini abadi]
[x-translated:59520:Charge rock (Serangan rock)]
[x-translated:63520:Lihat, masa depan]
[x-translated:67720:Menyalip kita]
[x-translated:72620:Sebenarnya, itu adalah]
[x-translated:77220:Kapal yang bisa terbang di langit]
[x-translated:84320:Apakah kamu akan pergi dengan diam-diam?]
[x-translated:88820:Atau akan melakukannya dengan tiba-tiba?]
[x-translated:94020:Hei, ada sesuatu yang memanggil]
[x-translated:96320:Hei, ayo pergi lihat]
[x-translated:98720:Rasanya aku bisa melakukannya sekarang]
[x-translated:102520:Ini abadi]
[x-translated:104720:Ini abadi]
[x-translated:106920:Ini abadi]
[x-translated:109620:Charge rock (Serangan rock)]
[x-translated:112320:Ini abadi]
[x-translated:114420:Ini abadi]
[x-translated:116620:Ini abadi]
[x-translated:118820:Ini abadi]
[x-translated:121020:Ini abadi]
[x-translated:123220:Ini abadi]
[x-translated:125420:Ini abadi]
[x-translated:127620:Ini abadi]
[x-translated:128820:Charge rock (Serangan rock)]
[x-translated:139420:Ya]

[00:02.32]永遠です
[00:04.42]永遠です
[00:06.62]永遠です
[00:09.32]突撃ロック
[00:14.72]ずっと眠ってた
[00:19.52]ずっと黙ってた
[00:24.32]おおい 呼んでいる
[00:26.62]おおい 行ってみよ
[00:29.22]遠くに 何かが 見える
[00:34.22]勉強よりも いま
[00:38.72]大切なもの
[00:43.72]おおい 呼んでいる
[00:46.02]おおい 行ってみよ
[00:48.42]見つかりそうなんだ
[00:52.42]永遠です
[00:54.62]永遠です
[00:56.82]永遠です
[00:59.52]突撃ロック
[01:03.52]未来は ほら
[01:07.72]追い抜いて
[01:12.62]本当は そら
[01:17.22]飛べるふね
[01:24.32]そっと行くのか
[01:28.82]ぱっとやるのさ
[01:34.02]おおい 呼んでいる
[01:36.32]おおい 行ってみよ
[01:38.72]いま やれそうなんだ
[01:42.52]永遠です
[01:44.72]永遠です
[01:46.92]永遠です
[01:49.62]突撃ロック
[01:52.32]永遠です
[01:54.42]永遠です
[01:56.62]永遠です
[01:58.82]永遠です
[02:01.02]永遠です
[02:03.22]永遠です
[02:05.42]永遠です
[02:07.62]永遠です
[02:08.82]突撃ロック
[02:19.42]はい`;

export function createDemoTracks(syncOverrides: Record<string, SyncSegment[]> = {}): TrackRecord[] {
  const rocksOriginalSync: SyncSegment[] = [
    { audio_start: 19.45, audio_end: 109.45, video_start: 0.0 },
  ];
  const totsugekiOriginalSync: SyncSegment[] = [
    { audio_start: 2.32, audio_end: 92.32, video_start: 0.0 },
  ];

  return [
    {
      id: 'naruto-op-01',
      source: 'demo',
      folderName: 'OP01_ROCKS',
      anime: 'Naruto',
      sequence: 'Opening 1',
      title: 'ROCKS',
      artist: 'Hound Dog',
      album: 'Naruto Best Hit Collection',
      duration: 292,
      format: 'FLAC · Demo',
      sampleInfo: '44.1 kHz · 16-bit',
      coverUrl: COVER_ROCKS_URL,
      coverIsObjectUrl: false,
      sync: syncOverrides['naruto-op-01'] ?? rocksOriginalSync,
      originalSync: rocksOriginalSync,
      hasCustomSync: Boolean(syncOverrides['naruto-op-01']),
      hasVideo: true,
      demoVideoAspect: 4 / 3,
      demoAudioProfile: 'rocks',
      lyricsSource: 'embedded',
      parsedLrc: parseLrc(ROCKS_LRC, 'ROCKS'),
      rawConfig: {
        id: 'naruto-op-01',
        anime: 'Naruto',
        sequence: 'Opening 1',
        media: {
          audio: '01. ROCKS.flac',
          video: 'naruto_op1.mp4',
          lrc: 'lyrics.lrc',
        },
        sync: rocksOriginalSync,
      },
    },
    {
      id: 'shippuden-op-11',
      source: 'demo',
      folderName: 'OP11_Totsugeki_Rock',
      anime: 'Naruto Shippuden',
      sequence: 'Opening 11',
      title: 'Totsugeki Rock',
      artist: 'The Cro-Magnons',
      album: 'Totsugeki Rock — Single',
      duration: 146,
      format: 'FLAC · Demo',
      sampleInfo: '48 kHz · 24-bit',
      coverUrl: COVER_TOTSUGEKI_URL,
      coverIsObjectUrl: false,
      sync: syncOverrides['shippuden-op-11'] ?? totsugekiOriginalSync,
      originalSync: totsugekiOriginalSync,
      hasCustomSync: Boolean(syncOverrides['shippuden-op-11']),
      hasVideo: true,
      demoVideoAspect: 16 / 9,
      demoAudioProfile: 'totsugeki',
      lyricsSource: 'lrc',
      parsedLrc: parseLrc(TOTSUGEKI_LRC, 'Totsugeki Rock'),
      rawConfig: {
        id: 'shippuden-op-11',
        anime: 'Naruto Shippuden',
        sequence: 'Opening 11',
        media: {
          audio: 'Totsugeki Rock.flac',
          video: 'shippuden_op11.mp4',
          lrc: 'lyrics.lrc',
        },
        sync: totsugekiOriginalSync,
      },
    },
  ];
}

/**
 * Generates an in-memory PCM WAV Blob URL for Demo Mode tracks so the real <audio>
 * element acts as the authentic master clock (play/pause/seek/volume/revokeObjectURL).
 */
export function createDemoAudioObjectUrl(
  profile: 'rocks' | 'totsugeki',
  durationSec: number
): string {
  const sampleRate = 11025;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + totalSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  // Standard 16-bit mono PCM WAV header
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + totalSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, totalSamples * 2, true);

  // Rhythmic rock chord progression & melodic pulse (warm, non-fatiguing studio synth)
  const bpm = profile === 'rocks' ? 132 : 158;
  const beatDur = 60 / bpm;
  const chords =
    profile === 'rocks'
      ? [
          [110.0, 164.81, 220.0, 277.18], // A major rock
          [146.83, 220.0, 293.66, 369.99], // D major
          [164.81, 246.94, 329.63, 415.3], // E major
          [123.47, 185.0, 246.94, 329.63], // B minor / add
        ]
      : [
          [130.81, 196.0, 261.63, 329.63], // C major punk
          [174.61, 220.0, 261.63, 349.23], // F major
          [196.0, 246.94, 293.66, 392.0], // G major
          [110.0, 164.81, 220.0, 329.63], // A minor
        ];

  const melodyMultipliers = [1, 1.25, 1.5, 1.25, 2, 1.5, 1.25, 1.5];
  const twoPi = Math.PI * 2;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const beatIndex = Math.floor(t / beatDur);
    const beatPos = (t % beatDur) / beatDur;
    const chord = chords[Math.floor(beatIndex / 4) % chords.length];

    // Driving rock bass + fifth power chord
    const bassEnv = Math.exp(-beatPos * 3.8);
    const bass =
      (Math.sin(twoPi * chord[0] * t) * 0.6 + Math.sin(twoPi * chord[1] * t) * 0.35) * bassEnv;

    // Warm electric guitar pad
    const strumEnv = Math.exp(-((t % (beatDur * 0.5)) / (beatDur * 0.5)) * 4.2);
    const pad =
      (Math.sin(twoPi * chord[2] * t) * 0.25 +
        Math.sin(twoPi * chord[3] * t) * 0.18 +
        Math.sin(twoPi * chord[2] * 1.5 * t) * 0.08) *
      (0.45 + 0.55 * strumEnv);

    // Subtle lead arpeggio accent
    const noteFreq = chord[2] * melodyMultipliers[beatIndex % melodyMultipliers.length];
    const leadEnv = Math.exp(-beatPos * 6.0);
    const lead = Math.sin(twoPi * noteFreq * t) * 0.14 * leadEnv;

    // Kick drum thump on downbeats
    const kickEnv = beatIndex % 2 === 0 ? Math.exp(-beatPos * 18) : 0;
    const kick = Math.sin(twoPi * (55 + 65 * kickEnv) * t) * 0.28 * kickEnv;

    // Soft fade in/out at track ends
    const fadeIn = Math.min(1, t / 0.8);
    const fadeOut = Math.min(1, Math.max(0, (durationSec - t) / 1.5));

    const mixed = (bass * 0.34 + pad * 0.28 + lead + kick * 0.26) * 0.42 * fadeIn * fadeOut;
    const clamped = Math.max(-0.98, Math.min(0.98, mixed));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}
