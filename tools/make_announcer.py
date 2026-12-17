# Builds the stadium announcer: every phrase the game says, spoken by Kokoro (free, open-source TTS),
# packed into one audio file plus a map of where each phrase starts.
import json, re, sys, numpy as np, soundfile as sf, subprocess
from kokoro_onnx import Kokoro
VOICE = sys.argv[1] if len(sys.argv) > 1 else 'am_michael'
k = Kokoro('kokoro.onnx', 'voices.bin')
TEAMS = {'ALA':'Alabama','ARK':'Arkansas','AUB':'Auburn','FLA':'Florida','UGA':'Georgia','UK':'Kentucky','LSU':'LSU','MSST':'Mississippi State','MIZ':'Missouri','OU':'Oklahoma','MISS':'Ole Miss','SCAR':'South Carolina','TENN':'Tennessee','TEX':'Texas','TAMU':'Texas A&M','VAN':'Vanderbilt','ILL':'Illinois','IU':'Indiana','IOWA':'Iowa','MD':'Maryland','MICH':'Michigan','MSU':'Michigan State','MINN':'Minnesota','NEB':'Nebraska','NU':'Northwestern','OSU':'Ohio State','ORE':'Oregon','PSU':'Penn State','PUR':'Purdue','RUT':'Rutgers','UCLA':'UCLA','USC':'USC','UW':'Washington','WIS':'Wisconsin'}
SPOKEN = {'LSU':'L S U','UCLA':'U C L A','USC':'U S C','Texas A&M':'Texas A and M'}
ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split()
def words(n):
    if n < 20: return ONES[n]
    if n == 100: return 'one hundred'
    t, o = divmod(n, 10); return TENS[t] + ('' if o == 0 else ' ' + ONES[o])
def norm(s):
    s = s.lower().replace('&', ' and ').replace('-', ' ')
    s = re.sub(r'\d+', lambda m: ' ' + words(int(m.group())) + ' ', s)
    s = re.sub(r"[^a-z ]", '', s); return ' '.join(s.split())
E = []  # (match, say)
for i, n in TEAMS.items():
    sp = SPOKEN.get(n, n); E += [(norm(n), sp), (norm('touchdown ' + n), f'Touchdown, {sp}!')]
for n in range(0, 101): E.append((words(n), words(n).replace(' ', '-')))
P = ["Run for", "Complete,", "yards.", "yard.", "First down!", "Sacked!", "Loss of", "Stopped at the line!", "Incomplete.", "Intercepted!",
 ("The kick is up, and it is good!", "The kick is up... and it is good!"), "The kick is no good.", "Blocked kick!", "Two point try is good!", "Extra point is good.", "No good.", "Punt away.",
 "Flag on the play.", "False start,", "Delay of game,", "Holding, offense,", "Intentional grounding,", "Pass interference, offense,", "Illegal block in the back,", "Offside, defense,",
 "Too many men on the field,", "Holding, defense,", "Pass interference, defense,", "Roughing the passer,", "Facemask,", "Unnecessary roughness,",
 "number", "yard penalty.", "Half the distance to the goal.", "Turnover on downs.", "Automatic first down.", "Loss of down.", "Second down.", "Third down,", "Fourth down,",
 "Repeat first down.", "Repeat second down.", "Repeat third down.", "Repeat fourth down.", "Offsetting penalties.", "Replay the down.", "on the defense.", "The offense declines.",
 "Ten yards from the end of the return.", "Kick it again.", "Here's the kick.", "Touchback.", "Returned to the", "yard line", "in their territory.",
 "Welcome to", "football,", "under the lights.", "versus", "Heads is the call.", "Tails is the call.", "It is heads.", "It is tails.", "wins the toss and will receive.", "wins the toss and defers.", "will receive.",
 "That's halftime.", "That's the ball game!", "wins,", "to", "They pick up", "Pass broken up!", "field goal is good.", "Touchdown!", "Announcer is on.", "goal to go.", "to go.",
 "the national championship.", "is the visitor and calls", "heads.", "tails.", "First down.", "Third down.", "Fourth down."]
for p in P:
    say = p[1] if isinstance(p, tuple) else p; m = norm(p[0] if isinstance(p, tuple) else p)
    if m not in [x[0] for x in E]: E.append((m, say))
keys, audio, sr, pos, gap = {}, [], 24000, 0.0, 0.18
def trim(x, th=0.012):
    idx = np.where(np.abs(x) > th)[0]
    return x if len(idx) == 0 else x[max(0, idx[0] - 240): idx[-1] + 480]
for i, (m, say) in enumerate(E):
    s, r = k.create(say, voice=VOICE, speed=1.08, lang='en-us'); s = trim(np.asarray(s, dtype=np.float32))
    keys[m] = [round(pos, 3), round(len(s) / sr, 3)]; audio += [s, np.zeros(int(gap * sr), np.float32)]; pos += len(s) / sr + gap
    if i % 40 == 0: print(i, len(E), m, flush=True)
a = np.concatenate(audio); a = a / max(1e-6, np.abs(a).max()) * 0.95
sf.write('/tmp/announcer.wav', a, sr)
subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', '/tmp/announcer.wav', '-ac', '1', '-ar', '24000', '-b:a', '64k', '/home/claude/math-bowl-league/public/audio/announcer.mp3'], check=True)
json.dump({'voice': VOICE, 'clips': keys}, open('/home/claude/math-bowl-league/public/audio/announcer.json', 'w'), separators=(',', ':'))
print('done', len(keys), 'phrases', round(pos, 1), 's')
