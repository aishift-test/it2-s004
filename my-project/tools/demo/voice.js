/* ============================================================
   voice.js — put the voice on the recording.

   tour.js has already run. It left marks.json, which says, for
   every line, the exact moment the line appeared on screen. This
   script lays the spoken clips on a silent track at those moments,
   then joins that track to the video.

   Run:  node /tmp/tour/voice.js
   Out:  /tmp/tour/out/tradedesk-tour.mp4
   ============================================================ */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const OUT = process.env.OUT || '/tmp/tour/out';
const DEST = process.env.DEST || '/workspaces/it2-s004/my-project/demo';
const PACE = Number(process.env.VOICE_LEAD || 120);   /* ms early, so the voice leads the picture a little */
const LEVEL = process.env.VOICE_LEVEL || '-2.5dB';

const info = JSON.parse(fs.readFileSync(path.join(OUT, 'marks.json'), 'utf8'));

function probe(file, what) {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', what,
    '-of', 'csv=p=0', file]);
  return String(out).trim();
}

const videoDur = parseFloat(probe(info.video, 'format=duration'));

/* The video starts when the browser page is made; the marks were
   timed from just after that. Work out the small gap between the
   two clocks by lining up the end of the recording with the end of
   the file. */
let offset = videoDur - info.tClose / 1000;
if (!isFinite(offset) || Math.abs(offset) > 3) offset = 0;
console.log('video ' + videoDur.toFixed(2) + 's · clock ' + (info.tClose / 1000).toFixed(2) +
            's · offset ' + offset.toFixed(3) + 's');

const used = info.marks.filter((m) => {
  const wav = path.join(OUT, 'clips', m.key + '.wav');
  return fs.existsSync(wav);
});
if (used.length !== info.marks.length) {
  console.log('note: ' + (info.marks.length - used.length) + ' marks have no clip');
}

/* ---------- lay the clips on a silent track ---------- */

const args = ['-y', '-f', 'lavfi', '-t', videoDur.toFixed(3),
              '-i', 'anullsrc=r=22050:cl=mono'];
const parts = [];
used.forEach((m, i) => {
  args.push('-i', path.join(OUT, 'clips', m.key + '.wav'));
  const at = Math.max(0, m.at / 1000 + offset - PACE / 1000);
  parts.push('[' + (i + 1) + ':a]adelay=' + Math.round(at * 1000) + ':all=1[a' + (i + 1) + ']');
});
const mixIn = ['[0:a]'].concat(used.map((m, i) => '[a' + (i + 1) + ']')).join('');
const filter =
  parts.join(';') + ';' + mixIn + 'amix=inputs=' + (used.length + 1) +
  ':normalize=0:duration=first[m];' +
  '[m]volume=' + LEVEL + ',aresample=44100[out]';

args.push('-filter_complex', filter, '-map', '[out]',
          '-c:a', 'aac', '-b:a', '112k', path.join(OUT, 'voice.m4a'));
console.log('building the voice track from ' + used.length + ' clips ...');
execFileSync('ffmpeg', args, { stdio: ['ignore', 'ignore', 'inherit'] });

/* ---------- the picture, with the voice on it ---------- */

const final = path.join(OUT, 'tradedesk-tour.mp4');
execFileSync('ffmpeg', [
  '-y', '-i', info.video, '-i', path.join(OUT, 'voice.m4a'),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '112k', '-shortest',
  final
], { stdio: ['ignore', 'ignore', 'inherit'] });

/* ---------- a poster frame, and the numbers for the docs ---------- */

execFileSync('ffmpeg', ['-y', '-ss', '4', '-i', final, '-frames:v', '1', '-update', '1',
                        '-q:v', '4', path.join(OUT, 'poster.jpg')],
             { stdio: ['ignore', 'ignore', 'inherit'] });

const len = parseFloat(probe(final, 'format=duration'));
const mmss = (s) => {
  const t = Math.max(0, Math.round(s));
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
};
const size = fs.statSync(final).size;

console.log('written ' + final);
console.log('length  ' + mmss(len) + ' (' + len.toFixed(1) + 's) · ' +
            (size / 1048576).toFixed(1) + ' MB');
console.log('');
console.log('scenes, and where each one starts:');
const starts = info.script.map((s) => ({ n: s.n, name: s.name, at: s.start }));
/* The scene marks are wall-clock in the same run, so they move with the offset too. */
starts.forEach((s) => {
  const secs = (function (t) {
    const p = t.split(':');
    return Number(p[0]) * 60 + Number(p[1]);
  })(s.at) + offset;
  console.log('  ' + String(s.n).padStart(2) + '. ' + mmss(secs) + '  ' + s.name);
});

if (DEST) {
  fs.mkdirSync(DEST, { recursive: true });
  fs.copyFileSync(final, path.join(DEST, 'tradedesk-tour.mp4'));
  fs.copyFileSync(path.join(OUT, 'poster.jpg'), path.join(DEST, 'poster.jpg'));
  console.log('copied into ' + DEST);
}
