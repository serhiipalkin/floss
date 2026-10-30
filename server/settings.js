// The CLI's slash commands, kept for the composer's autocomplete.
import { CMD_FILE } from './config.js';
import { emit } from './http/sse.js';
import { writeAtomic } from './store/persist.js';
import { prefs } from './store/state.js';

export function setCommands(cmds) {
  const next = cmds.filter((c) => !c.name.startsWith('_')).map(({ name, description, argumentHint }) => ({ name, description, argumentHint }));
  if (JSON.stringify(next) !== JSON.stringify(prefs.commands)) { prefs.commands = next; writeAtomic(CMD_FILE, prefs.commands); emit({ t: 'commands', commands: prefs.commands }); }
}
