// Online play: joins the network session, the match, the lobby panel and the online dialogs.
import { STEP } from '../config/constants.js';
import { advanceOnlineTick, createOnlineClock, hashMatch } from '../match/online-tick.js';
import { OnlineInput, captureFrame } from '../net/online-input.js';
import { normalizeRoomCode } from '../net/protocol.js';
import { OnlineSession } from '../net/session.js';
import { setPauseOnline, setPauseVisible } from '../ui/menus.js';
import { bindOnlinePanel, endMessage, showOnlineView } from '../ui/online-panel.js';
import {
  bindOnlineStatus,
  showOnlineNotice,
  showPing,
  showPlayerTag,
  showWaiting,
} from '../ui/online-status.js';
import { showRematchState } from '../ui/result-screen.js';

const WAITING_NOTICE_SECONDS = 0.5;
const MAX_LAG_SECONDS = 0.133;

export class OnlinePlay {
  constructor(game) {
    this.game = game;
    this.session = null;
    // Stays true after a lost connection, until the player goes back to the title.
    this.playing = false;
    this.menuOpen = false;
    const withClick = (action) => (value) => {
      game.audio.unlock();
      game.audio.ui();
      action(value);
    };
    bindOnlinePanel({
      create: withClick(() => this.open('host')),
      join: withClick((text) => this.join(text)),
      cancel: withClick(() => this.closeRoom()),
    });
    bindOnlineStatus({ leave: withClick(() => game.toTitle()) });
    window.addEventListener('pagehide', () => this.session?.leave());
  }

  get localId() {
    return this.playing ? this.game.match.localPlayer : null;
  }

  join(text) {
    const code = normalizeRoomCode(text);
    if (code) this.open('guest', code);
    else showOnlineView({ name: 'idle', error: endMessage('bad-code').text });
  }

  open(role, code) {
    showOnlineView(role === 'host' ? { name: 'opening' } : { name: 'joining', code });
    this.session = new OnlineSession({
      role,
      code,
      // A hidden tab runs no frames, so the opponent would only wait.
      canStart: () => !document.hidden,
      events: {
        onRoom: (roomCode) => showOnlineView({ name: 'hosting', code: roomCode }),
        onConnected: () => showOnlineView({ name: 'connected' }),
        onStart: () => this.startMatch(),
        onRematchWanted: () => this.onRematchWanted(),
        onEnded: (reason) => this.onEnded(reason),
      },
    });
  }

  closeRoom() {
    this.session?.leave();
    this.session = null;
    showOnlineView({ name: 'idle' });
  }

  startMatch() {
    const { match, input } = this.game;
    this.playing = true;
    this.accumulator = 0;
    this.stalledSeconds = 0;
    this.rematchWanted = false;
    this.clock = createOnlineClock();
    this.setMenuOpen(false);
    input.clearBuffers();
    match.input = new OnlineInput();
    match.localPlayer = this.session.localId;
    setPauseOnline(true);
    showRematchState('ready');
    showPlayerTag(match.localPlayer);
    showPing(this.session.rtt);
    match.startMatch();
  }

  // Runs the ticks that are due. A tick needs the input of both players.
  advance(dt) {
    const { match } = this.game;
    if (match.screen === 'result') {
      match.time += dt;
      return;
    }
    if (!this.session) return;
    this.accumulator = Math.min(this.accumulator + dt, MAX_LAG_SECONDS);
    this.stalledSeconds += dt;
    while (this.session && match.screen === 'fight' && this.accumulator >= STEP) {
      if (!this.session.canTick()) {
        // Dropping the backlog lets the faster side fall back to the pace of the slower one.
        this.accumulator = STEP;
        // Keys pressed now must grow old, or they would all act when the fight goes on.
        this.game.input.update(dt);
        break;
      }
      this.accumulator -= STEP;
      this.stalledSeconds = 0;
      this.tick();
    }
    showWaiting(this.session !== null && this.stalledSeconds > WAITING_NOTICE_SECONDS);
  }

  tick() {
    const { match, input } = this.game;
    const captured = captureFrame(input);
    const frames = this.session.tick(this.menuOpen ? { held: 0, actions: [] } : captured);
    match.input.applyFrames(frames);
    advanceOnlineTick(match, this.clock);
    if (match.screen === 'result') this.onResult();
    this.session?.reportState(hashMatch(match), match.screen === 'result');
    if (this.session) showPing(this.session.rtt);
  }

  onResult() {
    this.setMenuOpen(false);
    showRematchState(this.rematchWanted ? 'wanted' : 'ready');
  }

  requestRematch() {
    if (!this.session || this.game.match.screen !== 'result') return;
    showRematchState('requested');
    this.session.requestRematch();
  }

  onRematchWanted() {
    this.rematchWanted = true;
    if (this.game.match.screen === 'result') showRematchState('wanted');
  }

  onEnded(reason) {
    this.session = null;
    const message = endMessage(reason);
    if (!this.playing) {
      showOnlineView({ name: 'idle', error: message.text });
      return;
    }
    showWaiting(false);
    if (this.game.match.screen === 'result') {
      showRematchState('gone', message.text);
      return;
    }
    this.setMenuOpen(false);
    showOnlineNotice(message);
  }

  // The fight goes on behind the menu, only the local fighter stands still.
  setMenuOpen(open) {
    this.menuOpen = open;
    setPauseVisible(open);
  }

  // Gives the match back to local play. The caller shows the title.
  leaveMatch() {
    this.closeRoom();
    if (!this.playing) return;
    const { match, input } = this.game;
    this.setMenuOpen(false);
    this.playing = false;
    match.input = input;
    match.localPlayer = 0;
    setPauseOnline(false);
    showRematchState('ready');
    showPlayerTag(null);
    showPing(null);
    showWaiting(false);
    showOnlineNotice(null);
  }
}
