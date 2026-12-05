/* Same-origin adapter for Music-Mcp-Netease's detached Audio and native controls. */
(function () {
  'use strict';
  if (window.WanWanMusicBridge || typeof songSnapshot !== 'function' ||
      typeof playSong !== 'function' || typeof setPlayMode !== 'function' || typeof audio === 'undefined') return;

  let playlistContext = null;
  const songId = song => String(song?.songId ?? '');

  function rememberPlaylist(song, rest) {
    playlistContext = null;
    if (!Array.isArray(rest)) return;
    const detail = typeof playlistDetail !== 'undefined' ? playlistDetail : null;
    if (detail && detail.owner !== 'fog' && document.body.classList.contains('pl-open')) {
      const songs = typeof plDetailSongs !== 'undefined' ? plDetailSongs : [song, ...rest];
      playlistContext = {id:String(detail.id),name:detail.name || '我的歌单',songs:new Set(songs.map(songId))};
    }
  }

  const nativePlaySong = window.playSong;
  window.playSong = function (song, rest) {
    rememberPlaylist(song, rest);
    return nativePlaySong.apply(this, arguments);
  };
  if (typeof state !== 'undefined' && state.song && Array.isArray(state.ctx)) rememberPlaylist(state.song, state.ctx);

  function read() {
    const song = songSnapshot();
    const liked = song && typeof likedIds !== 'undefined' &&
      (likedIds.has(song.songId) || likedIds.has(String(song.songId)) ||
        (/^\d+$/.test(String(song.songId)) && likedIds.has(Number(song.songId))));
    const playlist = song && playlistContext?.songs.has(songId(song)) ? playlistContext : null;
    return {
      song,
      media:audio,
      liked:Boolean(liked),
      mode:typeof playMode !== 'undefined' ? playMode : 'order',
      playlist:playlist ? {id:playlist.id,name:playlist.name} : null,
      canLike:typeof likeSong === 'function' && Boolean(song?.songId)
    };
  }

  window.WanWanMusicBridge = {
    read,
    previous:() => playPrev(),
    next:() => playNext(),
    async toggleLike() {
      const song = typeof state !== 'undefined' ? state.song : songSnapshot();
      if (!song?.songId || typeof likeSong !== 'function') throw new Error('请先选择歌曲');
      await likeSong(song);
      return read();
    },
    setMode(mode) {
      if (!['one','shuffle','order'].includes(mode)) throw new Error('未知的播放模式');
      if (mode === 'order' && !read().playlist) throw new Error('请先从自己的歌单选择歌曲');
      if (typeof prefetchedNext !== 'undefined') prefetchedNext = null;
      setPlayMode(mode);
      return read();
    }
  };
})();
