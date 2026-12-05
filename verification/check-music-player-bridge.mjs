import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// Match the upstream classic script: Audio and playback state are global lexical bindings.
const context = vm.createContext({console, document:{body:{classList:{contains:()=>true}}}});
vm.runInContext(`
  window = globalThis;
  const audio = {paused:false};
  const state = {song:null,ctx:[]};
  const likedIds = new Set();
  let playlistDetail = {id:'mine',name:'我的歌单',owner:'user'};
  let plDetailSongs = [{songId:'101'},{songId:'102'}];
  let playMode = 'order', prefetchedNext = {songId:'cached'};
  let previousCalls = 0, nextCalls = 0;
  const writes = [];
  function songSnapshot() { return state.song; }
  function playSong(song,rest) {state.song=song;state.ctx=rest || [];}
  function playPrev(){previousCalls++;}
  function playNext(){nextCalls++;}
  function setPlayMode(mode){playMode=mode;}
  async function likeSong(song){
    writes.push(song.songId);
    if(likedIds.has(song.songId))likedIds.delete(song.songId);
    else likedIds.add(song.songId);
  }
`, context);
vm.runInContext(fs.readFileSync('js/music-player-bridge.js','utf8'), context);
const bridge=context.WanWanMusicBridge;
assert.equal(bridge.read().canLike,false);
vm.runInContext(`playSong({songId:'101',name:'第一首'}, [{songId:'102'}]);`,context);
assert.equal(bridge.read().media,vm.runInContext('audio',context));
assert.equal(bridge.read().playlist.id,'mine');
await bridge.toggleLike();
assert.equal(bridge.read().liked,true);
await bridge.toggleLike();assert.equal(bridge.read().liked,false);
for(const mode of ['one','shuffle','order']){bridge.setMode(mode);assert.equal(bridge.read().mode,mode);}
assert.equal(vm.runInContext('prefetchedNext',context),null);
assert.throws(()=>bridge.setMode('invalid'),/未知/);
// Advancing to the final track keeps the original playlist context even after its queue empties.
vm.runInContext(`state.song={songId:'102'};state.ctx=[];`,context);
assert.equal(bridge.read().playlist.id,'mine');
bridge.next();bridge.previous();
assert.equal(vm.runInContext('nextCalls',context),1);
assert.equal(vm.runInContext('previousCalls',context),1);
// An independent request and an AI-owned playlist each remove the list option.
vm.runInContext(`playSong({songId:'999'});`,context);
assert.equal(bridge.read().playlist,null);
assert.throws(()=>bridge.setMode('order'),/自己的歌单/);
vm.runInContext(`playlistDetail={id:'ai',owner:'fog'};playSong({songId:'101'},[]);`,context);
assert.equal(bridge.read().playlist,null);
vm.runInContext(`likedIds.add(NaN);playSong({songId:'unliked-custom-id'});`,context);
assert.equal(bridge.read().liked,false);
console.log('PASS 音乐独立 Audio、真实收藏回调、三种模式、末曲歌单归属与独立点播隔离');
