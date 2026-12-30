import { request } from 'node:http';
import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';

// Keep the runtime-control settlement guard in sync with the launch receipt,
// not with the lifetime of the short tool call that initiated the child.
export function delegationTools(socket, send) {
  const active = new Set();
  globalThis[Symbol.for('pi-subagents/running-children-count')] = () => active.size;
  function call(tool, args) {
    return new Promise((resolve, reject) => {
      const failed = () => reject(Error('Sandbox delegation unavailable. Do not retry automatically.'));
      const req = request({ socketPath: socket, method: 'POST', agent: false }, async res => {
        let id, received = false;
        try {
          for await (const line of createInterface({ input: res })) {
            const message = JSON.parse(line);
            if (!received) {
              received = true;
              if (message.details?.status === 'started') {
                id = message.details.id;
                active.add(id);
              }
              resolve(message);
            } else {
              if (message.customType === 'subagent_result') {
                active.delete(id);
                id = undefined;
              }
              send(message);
            }
          }
        } catch { failed(); }
        finally {
          if (id && active.delete(id)) send({ customType: 'subagent_result', content: 'Sandbox child channel lost. Outcome unknown.' });
          if (!received) failed();
        }
      });
      req.on('error', failed);
      req.end(JSON.stringify({ tool, args }));
    });
  }
  function tool(name, description, required, optional = []) {
    const properties = Object.fromEntries([...required, ...optional, 'host', 'workspace'].map(key => [key, { type: 'string' }]));
    return { name, description, label: name, parameters: { type: 'object', properties, required, additionalProperties: false },
      execute: (_id, args) => call(name, args) };
  }
  return [
    tool('subagents_list', 'List visible permitted roles. Host and workspace cannot change.', [], ['profileFrom']),
    tool('subagent', 'Start a permitted Pi role in this same guest and workspace. Results arrive automatically. Omit host and workspace.',
      ['agent', 'task'], ['name', 'cwd', 'model', 'profileFrom']),
    tool('subagent_message', 'Steer, answer or resume your own named child in this guest. Omit host and workspace.', ['name', 'message']),
  ];
}

// Only retain bytes actually returned by an approved tool. A path in its
// prose or details is never an instruction to open a host file.
export function resultPages() {
  const cache = new Map();
  const size = 24000;
  const chunk = (id, offset) => {
    const text = cache.get(id);
    if (!text || !Number.isSafeInteger(offset) || offset < 0 || offset >= text.length) throw Error('Unknown or expired result page');
    const next = offset + size;
    return { type: 'text', text: text.slice(offset, next) +
      (next < text.length ? `\n[More: integration_result id=${id} offset=${next}]` : '') };
  };
  return {
    tool: { name: 'integration_result', label: 'Integration result', description: 'Read a page of a large integration reply by its returned id and offset.',
      parameters: { type: 'object', properties: { id: { type: 'string' }, offset: { type: 'integer', minimum: 0 } }, required: ['id', 'offset'] },
      execute: async (_call, args) => ({ content: [chunk(args.id, args.offset)] }) },
    capture(event) {
      if (!event.content?.some(item => item.type === 'text' && item.text.length > size)) return;
      return { content: event.content.map(item => {
        if (item.type !== 'text' || item.text.length <= size) return item;
        if (cache.size >= 8) cache.delete(cache.keys().next().value);
        const id = randomUUID();
        cache.set(id, item.text);
        return chunk(id, 0);
      }) };
    },
  };
}
